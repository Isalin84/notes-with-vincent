// Ноты с Винсентом — вход: роутер по hash, главная, путь уроков, урок, тренажёр, спринт, трудные ноты.
// Режимы «Нотный дождь», «Карта октав», «Длительности», «Полка наград» — отдельные модули js/modes/*.js
// с контрактом mount(root, ctx) → cleanup.

import * as notes from "./engine/notes.js";
import { NAMES, CLEFS, OCTAVES, fullName, rangeFor, toPitch } from "./engine/notes.js";
import { staffSvg, grandStaffSvg, geometry, noteGroup, glyph, S, CLEF_AREA } from "./engine/staff.js";
import { playNote, playSequence, sfx, unlockAudio, preloadSfx, setSoundOn, isSoundOn } from "./engine/audio.js";
import * as state from "./engine/state.js";
import { getState, setName, update, lessonResult, addBones, totalStars, hardNotes, setBest, resetProgress } from "./engine/state.js";
import { vincentHtml, say, praiseLine, hintLine, wrongOpener, esc, fill } from "./engine/vincent.js";
import { keyboardHtml, markKey } from "./engine/keyboard.js";
import { mountQuiz } from "./engine/quiz.js";
import { topBar, refreshBones, toast, award, burst, burstFrom, starsHtml, artHtml, checkMetaAwards } from "./engine/ui.js";
import { LESSONS, TRACKS, lessonById, poolItems, isUnlocked } from "./data/lessons.js";
import { STICKERS } from "./data/rewards.js";

const app = document.querySelector("#app");
let cleanup = null;

// ——— Контекст для модулей режимов ———
export const ctx = {
  navigate: (hash) => (location.hash = hash),
  state,
  audio: { playNote, playSequence, sfx, unlockAudio },
  staff: { staffSvg, grandStaffSvg, geometry, noteGroup, glyph, S, CLEF_AREA },
  notes,
  keyboard: { keyboardHtml, markKey },
  vincent: { vincentHtml, say, praiseLine, hintLine, wrongOpener, esc, fill },
  ui: { topBar, refreshBones, toast, award, burst, burstFrom, starsHtml, artHtml, resultScreen, loadCss, clefIcon, clefCards },
};

// Стили режима: css/<name>.css подключается один раз.
function loadCss(name) {
  if (document.querySelector(`link[data-mode-css="${name}"]`)) return;
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = `css/${name}.css`;
  link.dataset.modeCss = name;
  document.head.append(link);
}

// ——— Иконки ———
const ICON = {
  sound: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="M16 8.5a5 5 0 010 7M18.5 6a8.5 8.5 0 010 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`,
  mute: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="M16.5 9.5l5 5m0-5l-5 5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`,
};

// Знак ключа для медальонов. viewBox подогнан под контур глифа, чтобы оба ключа выглядели одного веса.
function clefIcon(clef) {
  if (clef === "signs") return `<svg viewBox="-6 -34 54 66" aria-hidden="true"><g fill="#1e1a35">${glyph("accidentalSharp", 0, 0)}${glyph("accidentalFlat", 26, 4)}</g></svg>`;
  const [name, box] = clef === "treble" ? ["gClef", "-6 -94 66 154"] : ["fClef", "-6 -28 68 86"];
  return `<svg viewBox="${box}" aria-hidden="true"><g fill="#1e1a35">${glyph(name, 0, 0)}</g></svg>`;
}

function brandSvg() {
  // золотой квадрат со скрипичным ключом
  return `<svg viewBox="-6 -50 46 70" aria-hidden="true"><g fill="#2b1a02">${glyph("gClef", 4, 0, "", 0.9)}</g></svg>`;
}

// Карточки выбора ключа (спринт, нотный дождь): медальон с ключом, название, подпись.
// options: [{ value, label, meta }], selected — значение с aria-pressed="true" (или null, если выбор сразу запускает игру).
function clefCards(options, selected = null) {
  const mark = (v) => (v === "both" ? clefIcon("treble") + clefIcon("bass") : clefIcon(v));
  return `<div class="clef-cards" data-seg="clef">${options
    .map(
      (o) => `<button type="button" class="clef-card clef-card--${o.value}" data-value="${o.value}"${selected == null ? "" : ` aria-pressed="${o.value === selected}"`}>
      <span class="clef-card-mark" aria-hidden="true">${mark(o.value)}</span>
      <span class="clef-card-text"><b>${esc(o.label)}</b><span>${esc(o.meta || "")}</span></span>
    </button>`,
    )
    .join("")}</div>`;
}

// ——— Роутер ———
const ROUTES = [
  [/^#\/?$/, () => home()],
  [/^#\/path$/, () => path()],
  [/^#\/lesson\/(\w+)$/, (m) => lesson(m[1])],
  [/^#\/practice$/, () => practice()],
  [/^#\/sprint$/, () => sprint()],
  [/^#\/hard$/, () => hard()],
  [/^#\/(rain|map|durations|shelf)$/, (m) => lazyMode(m[1])],
];

function route() {
  if (typeof cleanup === "function") cleanup();
  cleanup = null;
  window.scrollTo(0, 0);
  if (!getState().name) return welcome();
  const hash = location.hash || "#/";
  for (const [re, fn] of ROUTES) {
    const m = hash.match(re);
    if (m) {
      fn(m);
      app.focus({ preventScroll: true });
      return;
    }
  }
  location.hash = "#/";
}

async function lazyMode(name) {
  app.innerHTML = `<section class="screen">${topBar({ title: "Загружаю…" })}</section>`;
  try {
    const mod = await import(`./modes/${name}.js`);
    const token = (route.token = Symbol());
    app.innerHTML = "";
    const c = mod.mount(app, ctx);
    if (route.token === token) cleanup = c;
  } catch (err) {
    console.error(err);
    app.innerHTML = `<section class="screen">${topBar({ title: "Ой" })}<div class="panel"><p>Этот режим ещё готовится. Загляни чуть позже.</p></div></section>`;
  }
}

// ——— Вход: имя ———
function welcome() {
  app.innerHTML = `<section class="screen welcome">
  <div class="welcome-card">
    ${vincentHtml({ pose: "wave", text: "Гав! Привет! Я Винсент, пудель-музыкант. А тебя как зовут?", size: "hero" })}
    <h1>Ноты с Винсентом</h1>
    <form class="name-form" autocomplete="off">
      <label class="visually-hidden" for="name-input">Твоё имя</label>
      <input id="name-input" name="name" maxlength="24" placeholder="Варя" required>
      <button class="btn btn-gold" type="submit">Начать</button>
    </form>
    <a class="bp-mini" href="https://bestpracticeai.ru" target="_blank" rel="noopener"><img src="public/assets/brand/bp-logo.webp" alt="" width="40" height="40"><span>Разработано в <b>Best Practice AI</b></span></a>
  </div>
</section>`;
  const form = app.querySelector("form");
  const input = form.querySelector("input");
  setTimeout(() => input.focus(), 300);
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    unlockAudio();
    const name = input.value.trim() || "Варя";
    setName(name);
    sfx("woof-double");
    location.hash = "#/";
    route();
  });
}

// ——— Главная ———
function nextLesson() {
  const ls = getState().lessons;
  return LESSONS.find((l) => !ls[l.id]?.done && isUnlocked(l, ls)) || null;
}

function greeting() {
  const h = new Date().getHours();
  const name = "{name}";
  const done = Object.values(getState().lessons).filter((l) => l.done).length;
  if (!done) return `Привет, ${name}! Начнём с домика ноты Соль? Это первый урок на моём пути.`;
  if (h < 11) return `Доброе утро, ${name}! Утром ноты запоминаются лучше всего. Проверено на мне.`;
  if (h >= 21) return `Вечер, ${name}. Давай пару нот перед сном, а потом я лягу на свою подушку.`;
  const lines = [
    `С возвращением, ${name}! Я уже настроил рояль.`,
    `${name}, я соскучился. Сыграем?`,
    `Гав! ${name}, ура, ты здесь! Давай играть.`,
    `Сегодня отличный день для басового ключа. Или скрипичного. Выбирай!`,
  ];
  return lines[Math.floor(Math.random() * lines.length)];
}

function home() {
  const st = getState();
  const doneCount = LESSONS.filter((l) => st.lessons[l.id]?.done).length;
  const next = nextLesson();
  const stars = totalStars();
  const bestSprint = Math.max(st.best["sprint:treble"] || 0, st.best["sprint:bass"] || 0, st.best["sprint:both"] || 0);
  const bestRain = Math.max(0, ...Object.entries(st.best).filter(([k]) => k.startsWith("rain")).map(([, v]) => v));
  const scale = ["C4", "D4", "E4", "F4", "G4", "A4", "B4", "C5"];

  // мини-полка: последние наклейки и пустые места под следующие
  const owned = STICKERS.filter((x) => st.stickers.includes(x.id)).slice(-3);
  const shelfMini = owned.map((x) => artHtml(x.art, x.emoji, "shelf-mini-art")).join("") + `<span class="shelf-mini-slot"></span>`.repeat(4 - owned.length);

  const pathDots = LESSONS.slice(0, 8)
    .map((l, i) => {
      const done = st.lessons[l.id]?.done;
      const isNext = next && next.id === l.id;
      return `<span class="path-dot${done ? " is-done" : ""}${isNext ? " is-next" : ""}">${i + 1}</span>`;
    })
    .join("");

  app.innerHTML = `<section class="screen home">
  <header class="home-top">
    <a class="brand" href="#/" aria-label="Ноты с Винсентом, главная">
      <span class="brand-mark">${brandSvg()}</span>
      <span class="brand-name">Ноты с Винсентом<small>скрипичный и басовый ключ</small></span>
    </a>
    <div class="home-chips">
      <span class="chip" title="Звёзды за уроки"><span aria-hidden="true">⭐</span><b>${stars}</b></span>
      <span class="chip chip-bones" title="Косточки"><span aria-hidden="true">🦴</span><b data-bones>${st.bones}</b></span>
    </div>
    <button class="icon-btn sound-btn" type="button" aria-pressed="${isSoundOn()}" aria-label="Звук">${isSoundOn() ? ICON.sound : ICON.mute}</button>
  </header>

  <div class="hero">
    <div class="hero-vincent">${vincentHtml({ pose: doneCount ? "teacher" : "wave", text: greeting(), size: "hero", id: "hero-vincent" })}</div>
    <div class="hero-copy">
      <h1>Учимся читать <span class="line2">ноты</span></h1>
      <p class="hero-lead">Скрипичный и басовый ключ, все октавы и настоящий концертный рояль. Я подскажу, где какая нота живёт.</p>
      <div class="sheet hero-sheet">
        ${staffSvg({ clef: "treble", notes: scale.map((id) => ({ id, state: "gem", duration: "quarter" })), width: 520, minPos: -4, maxPos: 13, title: "Гамма до мажор: нажми на ноты" })}
        <p class="tap-tip">Нажми на ноту и послушай её</p>
      </div>
      <div class="hero-actions">
        ${next ? `<a class="btn btn-gold" href="#/lesson/${next.id}">${doneCount ? "Продолжить" : "Начать первый урок"}: ${esc(next.title)}</a>` : `<a class="btn btn-gold" href="#/path">Путь пройден! Открыть уроки</a>`}
        <button class="btn btn-ghost play-scale" type="button">Сыграть гамму</button>
      </div>
    </div>
  </div>

  <div class="stats-row">
    <div class="stat"><b>${doneCount} из ${LESSONS.length}</b><span>уроков пройдено</span></div>
    <div class="stat"><b>${stars}</b><span>звёзд заработано</span></div>
    <div class="stat"><b>${st.streak.days || 0}</b><span>${plural(st.streak.days || 0, "день", "дня", "дней")} подряд</span></div>
    <div class="stat"><b>${bestSprint || "—"}</b><span>рекорд спринта</span></div>
    <div class="stat"><b>${Math.round(st.minutes || 0)}</b><span>минут с Винсентом</span></div>
  </div>

  <nav class="bento" aria-label="Режимы">
    <a class="mode mode--path" href="#/path">
      ${doneCount === 0 ? `<span class="mode-badge">Начни отсюда</span>` : ""}
      <span class="mode-icon">${artHtml("icon-path", "🗺️")}</span>
      <h2>Путь Винсента</h2>
      <p>${LESSONS.length} уроков: от домика ноты Соль до концерта в двух ключах. Объясняю, показываю, потом спрашиваю.</p>
      <div class="path-preview">${pathDots}</div>
      <div class="path-progress" style="--p:${(doneCount / LESSONS.length) * 100}%"><span></span></div>
      <p class="mode-meta">${next ? `Следующий: ${esc(next.title)}` : "Все уроки пройдены"}</p>
    </a>
    <a class="mode mode--practice" href="#/practice">
      <span class="mode-icon">${artHtml("icon-practice", "🎼")}</span>
      <h2>Тренажёр</h2>
      <p>Любой ключ и октавы, по порядку или вперемешку, с диезами и бемолями.</p>
    </a>
    <a class="mode mode--rain" href="#/rain">
      <span class="rain-deco" aria-hidden="true"><span style="left:62%;animation-delay:0s">♪</span><span style="left:78%;animation-delay:1.3s">♫</span><span style="left:88%;animation-delay:2.6s">♩</span></span>
      <span class="mode-icon">${artHtml("icon-rain", "🌧️")}</span>
      <h2>Нотный дождь</h2>
      <p>Ноты летят к ключу. Назови, пока не долетели.</p>
      ${bestRain ? `<p class="mode-meta">Рекорд: ${bestRain}</p>` : ""}
    </a>
    <a class="mode mode--sprint" href="#/sprint">
      <span class="mode-icon">${artHtml("icon-sprint", "⏱️")}</span>
      <h2>Спринт 60 секунд</h2>
      <p>Сколько нот успеешь назвать за минуту?</p>
      ${bestSprint ? `<p class="mode-meta">Рекорд: ${bestSprint}</p>` : ""}
    </a>
    <a class="mode mode--hard" href="#/hard">
      <span class="mode-icon">${artHtml("icon-hard", "🎯")}</span>
      <h2>Трудные ноты</h2>
      <p>Тренировка из нот, на которых ты чаще ошибаешься.</p>
    </a>
    <a class="mode mode--map" href="#/map">
      <span class="mode-icon">${artHtml("icon-map", "🎹")}</span>
      <h2>Карта октав</h2>
      <p>Весь рояль: нажимай клавиши и смотри, где нота живёт на стане.</p>
      <div class="mini-kbd">${keyboardHtml({ from: "C2", to: "B5", bands: true })}</div>
    </a>
    <a class="mode mode--durations" href="#/durations">
      <span class="mode-icon">${artHtml("icon-durations", "🥁")}</span>
      <h2>Длительности</h2>
      <p>Целая, половинная, четверть. Сколько считать каждую.</p>
      <div class="mode-deco sheet mini-sheet" aria-hidden="true">${staffSvg({ clef: "treble", showClef: false, width: 330, minPos: -2, maxPos: 10, notes: [["G4", "whole"], ["A4", "half"], ["B4", "quarter"], ["C5", "eighth"]].map(([id, duration]) => ({ id, duration, state: "gem" })) })}</div>
    </a>
    <a class="mode mode--shelf" href="#/shelf">
      <span class="mode-icon">${artHtml("icon-shelf", "🏆")}</span>
      <h2>Полка наград</h2>
      <p>${st.stickers.length ? `Наклеек: ${st.stickers.length} из ${STICKERS.length}. Собери все!` : "Наклейки за уроки и рекорды."}</p>
      <div class="mode-deco shelf-mini" aria-hidden="true">${shelfMini}</div>
    </a>
  </nav>

  <a class="bp-card" href="https://bestpracticeai.ru" target="_blank" rel="noopener">
    <img class="bp-logo" src="public/assets/brand/bp-logo.webp" alt="Best Practice AI" width="72" height="72">
    <span class="bp-text"><b>Разработано в Best Practice AI</b><span>Студия, которая делает обучающие приложения, сайты и видео с помощью нейросетей</span></span>
    <span class="bp-link">bestpracticeai.ru</span>
  </a>

  <footer class="home-foot">
    <span>Рояль Salamander Grand Piano (CC-BY), нотные знаки Bravura (OFL), звуки Pixabay.</span>
    <span class="home-foot-links"><button class="link-btn rename" type="button">Сменить имя</button><button class="link-btn reset" type="button">Начать заново</button></span>
  </footer>
</section>`;

  const sheet = app.querySelector(".hero-sheet");
  sheet.addEventListener("click", (e) => {
    const n = e.target.closest(".note");
    if (!n) return;
    unlockAudio();
    playNote(n.dataset.note, { duration: 1.4 });
    pulseNote(n);
    say(app.querySelector("#hero-vincent"), "conductor", `Это **${fullName(n.dataset.note)}**.`);
  });
  app.querySelector(".play-scale").addEventListener("click", () => {
    unlockAudio();
    playSequence(scale, { gap: 0.28, duration: 0.9 });
    const ns = [...sheet.querySelectorAll(".note")];
    ns.forEach((n, i) => setTimeout(() => pulseNote(n), i * 280));
    say(app.querySelector("#hero-vincent"), "conductor", "До, Ре, Ми, Фа, Соль, Ля, Си, До! Восемь ступенек вверх.", { woof: false });
  });
  app.querySelector(".sound-btn").addEventListener("click", (e) => {
    const on = !isSoundOn();
    setSoundOn(on);
    update((s) => (s.sound = on));
    e.currentTarget.innerHTML = on ? ICON.sound : ICON.mute;
    e.currentTarget.setAttribute("aria-pressed", on);
    if (on) {
      unlockAudio();
      sfx("woof");
    }
  });
  app.querySelector(".rename").addEventListener("click", () => {
    const name = prompt("Как тебя зовут?", getState().name);
    if (name && name.trim()) {
      setName(name);
      route();
    }
  });
  app.querySelector(".reset").addEventListener("click", () => {
    if (confirm("Стереть звёзды, косточки и наклейки и начать путь заново?")) {
      resetProgress();
      route();
    }
  });
  checkMetaAwards();
}

function pulseNote(n) {
  n.classList.remove("n-lit");
  void n.getBoundingClientRect();
  n.classList.add("n-lit");
  const body = n.querySelector(".note-body");
  body?.animate([{ transform: "scale(1)" }, { transform: "scale(1.35)" }, { transform: "scale(1)" }], { duration: 420, easing: "cubic-bezier(.34,1.56,.64,1)" });
  setTimeout(() => n.classList.remove("n-lit"), 900);
}

function plural(n, one, few, many) {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}

// ——— Путь ———
function path() {
  const st = getState();
  const next = nextLesson();
  const trackHtml = TRACKS.map((t) => {
    const list = LESSONS.filter((l) => l.track === t.id);
    const items = list
      .map((l) => {
        const ls = st.lessons[l.id];
        const unlocked = isUnlocked(l, st.lessons);
        const num = LESSONS.filter((x) => x.track === t.id).indexOf(l) + 1;
        const cls = ls?.done ? "is-done" : next?.id === l.id ? "is-next" : !unlocked ? "is-locked" : "";
        return `<li class="lesson-item ${cls}">
          <a class="lesson-link" href="#/lesson/${l.id}"${unlocked ? "" : ` aria-disabled="true" tabindex="-1"`}>
            <span class="lesson-num">${unlocked ? (t.id === "final" ? "★" : num) : "🔒"}</span>
            <span class="lesson-text"><b>${esc(l.title)}</b><span>${esc(l.subtitle)}</span></span>
            ${ls?.done ? starsHtml(ls.stars) : ""}
          </a>
        </li>`;
      })
      .join("");
    const icon = t.id === "final" ? `<span class="track-clef">${artHtml("icon-final", "🏆")}</span>` : `<span class="track-clef">${clefIcon(t.id)}</span>`;
    return `<section class="track track--${t.id}">
      <div class="track-head">${icon}<div><h2>${esc(t.title)}</h2><p>${esc(t.note)}</p></div></div>
      <ol class="lesson-list">${items}</ol>
    </section>`;
  }).join("");

  app.innerHTML = `<section class="screen">
  ${topBar({ title: "Путь Винсента", back: "#/" })}
  <div class="path-tracks">${trackHtml}</div>
</section>`;
}

// ——— Урок ———
function lesson(id) {
  const l = lessonById(id);
  if (!l || !isUnlocked(l, getState().lessons)) {
    location.hash = "#/path";
    return;
  }
  let slide = 0;
  let quiz = null;

  function slideNotes(s) {
    return (s.notes || []).map((n) => ({
      id: n.id,
      label: n.label !== undefined && n.label !== null ? n.label : s.labels ? notes.nameOf(n.id, { short: true }) : "",
      state: "idle",
    }));
  }

  // Вертикальный диапазон стана под ноты слайда: без пустот сверху и снизу.
  function slideRange(ns, clef) {
    const ps = ns.map((n) => notes.staffPos(n.id, clef));
    const lo = Math.min(-1, ...ps);
    const hi = Math.max(9, ...ps);
    return { minPos: lo - 4, maxPos: hi + 4 };
  }

  function renderSlide() {
    const s = l.slides[slide];
    const isLast = slide === l.slides.length - 1;
    const ns = slideNotes(s);
    app.innerHTML = `<section class="screen lesson">
      ${topBar({ title: l.title, back: "#/path" })}
      <div class="lesson-stage">
        ${vincentHtml({ pose: s.pose || l.pose, text: s.text, size: "dock" })}
        <div class="sheet">
          <div class="sheet-head"><span class="clef-tag">${CLEFS[l.clef].name}</span>${ns.length ? `<button class="icon-btn listen-btn" type="button" aria-label="Послушать все ноты">${ICON.sound}</button>` : ""}</div>
          <div class="sheet-staff">${staffSvg({ clef: l.clef, notes: ns.map((n) => ({ ...n, duration: "whole" })), width: 560, ...slideRange(ns, l.clef), labelsUnder: true })}</div>
          <p class="tap-tip">${ns.length ? "Нажимай на ноты, чтобы услышать их" : "&nbsp;"}</p>
        </div>
      </div>
      <div class="slide-nav">
        <button class="btn btn-ghost prev" type="button"${slide === 0 ? " disabled" : ""}>Назад</button>
        <div class="dots" aria-label="Шаг ${slide + 1} из ${l.slides.length}">${l.slides.map((_, i) => `<span class="${i === slide ? "is-on" : ""}"></span>`).join("")}</div>
        <button class="btn btn-gold next" type="button">${isLast ? "Проверим!" : "Дальше"}</button>
      </div>
    </section>`;
    const staffBox = app.querySelector(".sheet-staff");
    staffBox.addEventListener("click", (e) => {
      const n = e.target.closest(".note");
      if (!n) return;
      unlockAudio();
      playNote(n.dataset.note, { duration: 1.4 });
      pulseNote(n);
    });
    const playAll = () => {
      unlockAudio();
      const ids = ns.map((n) => n.id);
      playSequence(ids, { gap: 0.42, duration: 1 });
      [...staffBox.querySelectorAll(".note")].forEach((n, i) => setTimeout(() => pulseNote(n), i * 420));
    };
    app.querySelector(".listen-btn")?.addEventListener("click", playAll);
    if (s.play) setTimeout(playAll, 650);
    else if (ns.length === 1) setTimeout(() => playNote(ns[0].id, { duration: 1.4 }), 500);
    app.querySelector(".prev").addEventListener("click", () => {
      slide = Math.max(0, slide - 1);
      sfx("whoosh", { volume: 0.4 });
      renderSlide();
    });
    app.querySelector(".next").addEventListener("click", () => {
      unlockAudio();
      sfx("whoosh", { volume: 0.4 });
      if (isLast) return startQuiz();
      slide += 1;
      renderSlide();
    });
  }

  function startQuiz() {
    quiz = mountQuiz(app, {
      title: l.title,
      back: "#/path",
      items: poolItems(l),
      count: l.questions,
      focus: l.focus,
      answer: "names",
      bones: 2,
      pose: l.exam ? "conductor" : "teacher",
      intro: l.exam ? "Концерт начинается! Называй ноты, а я слушаю." : "Теперь ты. Как называется эта нота?",
      onFinish: (r) => finishLesson(r),
    });
    cleanup = () => quiz?.destroy();
  }

  function finishLesson(r) {
    quiz = null;
    const stars = r.wrong <= 1 ? 3 : r.wrong <= 3 ? 2 : 1;
    const bonus = stars * 5;
    addBones(bonus);
    const prev = getState().lessons[l.id];
    lessonResult(l.id, stars, r.correct);
    const idx = LESSONS.indexOf(l);
    const following = LESSONS.slice(idx + 1).find((x) => isUnlocked(x, getState().lessons) && x.track === l.track) || nextLesson();
    const unlockedNew = following && !prev?.done;

    // награды
    award("first-lesson");
    if (stars === 3) award("three-stars");
    if (l.id === "t8") award("treble-master");
    if (l.id === "b6") award("bass-master");
    if (l.id === "f1") award("grand-final");
    if (LESSONS.every((x) => (getState().lessons[x.id]?.stars || 0) === 3)) award("all-stars");
    checkMetaAwards();

    const texts = {
      3: ["Браво! Ни одной лишней ошибки. Я горжусь тобой, {name}!", "Три звезды! Я уже рассказал соседскому коту."],
      2: ["Хорошо получилось! Ещё капельку, и будет три звезды.", "Отлично! Пара ошибок не считается, мы учимся."],
      1: ["Урок пройден! Попробуем ещё раз? Во второй раз всегда легче.", "Урок пройден до конца, это главное. Ноты любят повторение."],
    };
    const text = texts[stars][Math.floor(Math.random() * 2)];
    sfx("lesson-done");
    resultScreen(app, {
      title: stars === 3 ? "Блестяще!" : stars === 2 ? "Здорово!" : "Урок пройден",
      pose: stars === 3 ? "trophy" : stars === 2 ? "celebrate" : "teacher",
      text,
      stars,
      stats: [
        { value: `${r.correct} из ${l.questions}`, label: "с первой попытки" },
        { value: r.wrong, label: plural(r.wrong, "ошибка", "ошибки", "ошибок") },
        { value: `+${r.correct * 2 + bonus}`, label: "косточек 🦴" },
      ],
      mistakes: r.mistakes,
      actions: [
        following ? { label: `Дальше: ${following.title}`, href: `#/lesson/${following.id}`, kind: "gold" } : { label: "На главную", href: "#/", kind: "gold" },
        { label: "Ещё раз", onClick: () => route(), kind: "ghost" },
        { label: "К пути", href: "#/path", kind: "ghost" },
      ],
    });
    if (unlockedNew && following) setTimeout(() => sfx("unlock"), 1600);
  }

  renderSlide();
  cleanup = () => quiz?.destroy();
}

// ——— Экран результата (общий) ———
// opts: { title, pose, text, stars?, stats: [{value,label}], mistakes: [{id, clef}], actions: [{label, href|onClick, kind}], back }
export function resultScreen(root, opts) {
  const { title, pose = "celebrate", text = "", stars = null, stats = [], mistakes = [], actions = [], back = "#/" } = opts;
  const uniq = [];
  for (const m of mistakes) if (!uniq.some((u) => u.id === m.id && u.clef === m.clef)) uniq.push(m);
  root.innerHTML = `<section class="screen">
  ${topBar({ title: "", back })}
  <div class="result">
    ${vincentHtml({ pose, text, size: "hero" })}
    <h2>${esc(title)}</h2>
    ${stars != null ? `<div class="result-stars">${[0, 1, 2].map((i) => `<span class="star${i < stars ? " is-on" : ""}">★</span>`).join("")}</div>` : ""}
    <div class="result-grid">${stats.map((s) => `<div class="stat"><b>${esc(s.value)}</b><span>${esc(s.label)}</span></div>`).join("")}</div>
    ${uniq.length ? `<p class="field-label">Повторим эти ноты (нажми, чтобы послушать):</p><div class="mistake-list">${uniq.map((m) => `<button type="button" data-note="${m.id}" data-clef="${m.clef}">${esc(fullName(m.id))}</button>`).join("")}</div><div class="sheet mistake-sheet" hidden><div class="sheet-staff"></div></div>` : ""}
    <div class="result-actions">${actions
      .map((a, i) => (a.href ? `<a class="btn btn-${a.kind || "ghost"}" href="${a.href}">${esc(a.label)}</a>` : `<button class="btn btn-${a.kind || "ghost"}" type="button" data-action="${i}">${esc(a.label)}</button>`))
      .join("")}</div>
  </div>
</section>`;
  root.querySelectorAll("[data-action]").forEach((b) => b.addEventListener("click", () => actions[Number(b.dataset.action)].onClick()));
  const ms = root.querySelector(".mistake-sheet");
  root.querySelector(".mistake-list")?.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    unlockAudio();
    playNote(b.dataset.note, { duration: 1.4 });
    ms.hidden = false;
    ms.querySelector(".sheet-staff").innerHTML = staffSvg({ clef: b.dataset.clef, notes: [{ id: b.dataset.note, state: "gem", label: fullName(b.dataset.note) }], width: 420, minPos: -7, maxPos: 14 });
  });
  if (stars) [0, 1, 2].slice(0, stars).forEach((i) => setTimeout(() => sfx("star"), 300 + i * 350));
  if (stars === 3) setTimeout(() => burst(window.innerWidth / 2, window.innerHeight / 3, 22), 1100);
}

// ——— Тренажёр ———
function practice() {
  const st = getState();
  const p = { ...st.practice };
  let quiz = null;

  function itemsFor() {
    const clefs = p.clef === "both" ? ["treble", "bass"] : [p.clef];
    const out = [];
    for (const c of clefs) {
      const ids = rangeFor(c).filter((id) => !p.octaves || p.octaves.includes(toPitch(id).octave));
      for (const id of ids) out.push({ id, clef: c });
      // Знаки: чёрные клавиши рядом с выбранными белыми (крайние могут чуть выйти за октаву — это нормально).
      if (p.signs === "on") for (const id of notes.withAccidentals(ids)) out.push({ id, clef: c });
    }
    return out;
  }

  function availableOctaves() {
    const clefs = p.clef === "both" ? ["treble", "bass"] : [p.clef];
    return [...new Set(clefs.flatMap((c) => rangeFor(c).map((id) => toPitch(id).octave)))].sort();
  }

  function seg(name, options, value) {
    return `<div class="seg" data-seg="${name}">${options.map(([v, label]) => `<button type="button" data-value="${v}" aria-pressed="${String(v) === String(value)}">${label}</button>`).join("")}</div>`;
  }

  function render() {
    const octs = availableOctaves();
    if (p.octaves) p.octaves = p.octaves.filter((o) => octs.includes(o));
    if (p.octaves && !p.octaves.length) p.octaves = null;
    app.innerHTML = `<section class="screen">
      ${topBar({ title: "Тренажёр", back: "#/" })}
      <div class="setup">
        ${vincentHtml({ pose: "conductor", text: "Настрой тренировку как хочешь. Я буду рядом и подскажу, если что.", size: "dock" })}
        <div class="panel">
          <div class="field"><span class="field-label">Ключ</span>${seg("clef", [["treble", "Скрипичный"], ["bass", "Басовый"], ["both", "Оба вперемешку"]], p.clef)}</div>
          <div class="field"><span class="field-label">Октавы</span>
            <div class="seg" data-seg="octaves">${octs.map((o) => `<button type="button" class="oct-chip oct-${o}" data-value="${o}" aria-pressed="${!p.octaves || p.octaves.includes(o)}">${OCTAVES[o].short}</button>`).join("")}</div>
          </div>
          <div class="field"><span class="field-label">Знаки</span>${seg("signs", [["off", "Только белые клавиши"], ["on", "С диезами ♯ и бемолями ♭"]], p.signs || "off")}<p class="field-hint">Со знаками появится ряд кнопок ♭ / без знака / ♯, а в режиме рояля — чёрные клавиши.</p></div>
          <div class="field"><span class="field-label">Как отвечать</span>${seg("answer", [["names", "Названием"], ["octave", "Название и октава"], ["piano", "Клавишей рояля"]], p.answer)}</div>
          <div class="field"><span class="field-label">Порядок нот</span>${seg("order", [["shuffle", "Перемешать"], ["up", "По повышению"], ["down", "По понижению"]], p.order)}</div>
          <div class="field"><label class="switch"><input type="checkbox" ${p.reveal ? "checked" : ""} data-reveal> Сразу показывать ответ</label><p class="field-hint">Режим карточек: нота, её название и звук. Удобно, чтобы просто запоминать.</p></div>
          <div class="field"><span class="field-label">Сколько нот</span>${seg("count", [["10", "10"], ["20", "20"], ["40", "40"]], p.count || 20)}</div>
          <button class="btn btn-gold btn-wide start" type="button">Начать</button>
        </div>
      </div>
    </section>`;

    app.querySelectorAll("[data-seg]").forEach((g) =>
      g.addEventListener("click", (e) => {
        const b = e.target.closest("button");
        if (!b) return;
        sfx("click", { volume: 0.5 });
        const key = g.dataset.seg;
        if (key === "octaves") {
          const o = Number(b.dataset.value);
          const all = availableOctaves();
          let cur = p.octaves ? p.octaves.slice() : all.slice();
          cur = cur.includes(o) ? cur.filter((x) => x !== o) : cur.concat(o);
          if (!cur.length) return toast("Оставь хотя бы одну октаву");
          p.octaves = cur.length === all.length ? null : cur;
        } else if (key === "count") {
          p.count = Number(b.dataset.value);
        } else {
          p[key] = b.dataset.value;
        }
        render();
      }),
    );
    app.querySelector("[data-reveal]").addEventListener("change", (e) => (p.reveal = e.target.checked));
    app.querySelector(".start").addEventListener("click", start);
  }

  function start() {
    unlockAudio();
    update((s) => (s.practice = { ...p }));
    const items = itemsFor();
    quiz = mountQuiz(app, {
      title: "Тренажёр",
      back: "#/practice",
      items,
      count: p.count || 20,
      order: p.order,
      answer: p.answer,
      reveal: p.reveal,
      bones: 1,
      pose: "teacher",
      intro: p.reveal ? "Смотри, слушай и запоминай. Жми «Следующая нота», когда захочешь дальше." : "Поехали! Как называется эта нота?",
      onFinish: (r) => {
        quiz = null;
        if (p.reveal) {
          sfx("stage-done");
          resultScreen(app, {
            title: "Карточки просмотрены",
            pose: "celebrate",
            text: "Отлично! Теперь попробуй без подсказок: выключи «Сразу показывать ответ».",
            stats: [{ value: r.total, label: "нот просмотрено" }],
            actions: [
              { label: "Ещё раз", onClick: start, kind: "gold" },
              { label: "Настройки", onClick: render, kind: "ghost" },
            ],
            back: "#/practice",
          });
          return;
        }
        const rate = r.total ? Math.round((r.correct / r.total) * 100) : 0;
        sfx("stage-done");
        resultScreen(app, {
          title: rate >= 90 ? "Превосходно!" : rate >= 70 ? "Хорошая работа!" : "Тренировка окончена",
          pose: rate >= 90 ? "trophy" : "celebrate",
          text: rate >= 90 ? "Почти без ошибок! Может, добавим октаву посложнее?" : "Каждая тренировка добавляет нот в твою копилку. Ещё разок?",
          stats: [
            { value: `${rate}%`, label: "точность" },
            { value: r.correct, label: "верно с первой попытки" },
            { value: r.streakMax, label: "лучшая серия" },
          ],
          mistakes: r.mistakes,
          actions: [
            { label: "Ещё раз", onClick: start, kind: "gold" },
            { label: "Настройки", onClick: render, kind: "ghost" },
          ],
          back: "#/practice",
        });
      },
    });
  }

  render();
  cleanup = () => quiz?.destroy();
}

// ——— Спринт 60 секунд ———
function sprint() {
  let quiz = null;
  let countdown = 0;
  function pick() {
    const st = getState();
    const best = (c) => st.best[`sprint:${c}`] || 0;
    app.innerHTML = `<section class="screen">
      ${topBar({ title: "Спринт 60 секунд", back: "#/" })}
      <div class="setup">
        ${vincentHtml({ pose: "sprint", text: "Одна минута. Называй ноты как можно быстрее. Ошибка? Не страшно, сразу следующая!", size: "dock" })}
        <div class="panel">
          <div class="field"><span class="field-label">Выбери ключ, и сразу старт</span>
            ${clefCards([
              { value: "treble", label: "Скрипичный", meta: best("treble") ? `Рекорд: ${best("treble")}` : "Правая рука" },
              { value: "bass", label: "Басовый", meta: best("bass") ? `Рекорд: ${best("bass")}` : "Левая рука" },
              { value: "both", label: "Оба ключа", meta: best("both") ? `Рекорд: ${best("both")}` : "Вперемешку" },
            ])}
          </div>
          <p class="field-hint">Ответ кнопками или клавишами 1–7 на клавиатуре компьютера.</p>
        </div>
      </div>
    </section>`;
    app.querySelector("[data-seg]").addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (b) run(b.dataset.value);
    });
  }

  function run(clef) {
    unlockAudio();
    const items = (clef === "both" ? ["treble", "bass"] : [clef]).flatMap((c) => rangeFor(c).map((id) => ({ id, clef: c })));
    // отсчёт 3-2-1
    let n = 3;
    app.innerHTML = `<section class="screen welcome"><div class="welcome-card countdown-card"><h1 class="countdown">3</h1><p class="hero-lead countdown-tip">Приготовься…</p></div></section>`;
    const el = app.querySelector(".countdown");
    sfx("tick");
    countdown = setInterval(() => {
      n -= 1;
      if (n > 0) {
        el.textContent = n;
        sfx("tick");
        el.animate([{ transform: "scale(1.4)", opacity: 0.4 }, { transform: "scale(1)", opacity: 1 }], { duration: 300 });
        return;
      }
      clearInterval(countdown);
      sfx("game-start");
      quiz = mountQuiz(app, {
        title: "Спринт",
        back: "#/sprint",
        items,
        count: null,
        timeLimit: 60,
        autoAdvance: true,
        answer: "names",
        bones: 1,
        pose: "sprint",
        intro: "Бежим! Как зовут эту ноту?",
        onFinish: (r) => {
          quiz = null;
          const isRecord = setBest(`sprint:${clef}`, r.correct);
          if (r.correct >= 20) award("sprint-20");
          sfx(isRecord && r.correct > 0 ? "stage-done" : "game-over");
          resultScreen(app, {
            title: isRecord && r.correct > 0 ? `Новый рекорд: ${r.correct}!` : `${r.correct} ${plural(r.correct, "нота", "ноты", "нот")} за минуту`,
            pose: isRecord ? "trophy" : "celebrate",
            text: isRecord ? "Это твой лучший результат! Запишу его на полку." : `Твой рекорд: ${getState().best[`sprint:${clef}`] || 0}. Догонишь?`,
            stats: [
              { value: r.correct, label: "верно" },
              { value: r.wrong, label: plural(r.wrong, "ошибка", "ошибки", "ошибок") },
              { value: r.streakMax, label: "лучшая серия" },
            ],
            mistakes: r.mistakes,
            actions: [
              { label: "Ещё раз", onClick: () => run(clef), kind: "gold" },
              { label: "Другой ключ", onClick: pick, kind: "ghost" },
            ],
            back: "#/sprint",
          });
        },
      });
    }, 800);
  }
  pick();
  cleanup = () => {
    clearInterval(countdown);
    quiz?.destroy();
  };
}

// ——— Трудные ноты ———
function hard() {
  let quiz = null;
  const t = hardNotes("treble", 6).map((id) => ({ id, clef: "treble" }));
  const b = hardNotes("bass", 6).map((id) => ({ id, clef: "bass" }));
  const items = t.concat(b);
  if (items.length < 3) {
    app.innerHTML = `<section class="screen">
      ${topBar({ title: "Трудные ноты", back: "#/" })}
      <div class="setup">
        ${vincentHtml({ pose: "sleep", text: "Пока трудных нот нет! Я запоминаю, где ты ошибаешься, и потом собираю тренировку. Поиграй в уроки или тренажёр.", size: "dock" })}
        <div class="panel">
          <p class="panel-lead">Нужно хотя бы три ноты, в которых были ошибки.</p>
          <div class="result-actions panel-actions"><a class="btn btn-gold" href="#/path">К урокам</a><a class="btn btn-ghost" href="#/practice">В тренажёр</a></div>
        </div>
      </div>
    </section>`;
    return;
  }
  const start = () => {
    quiz = mountQuiz(app, {
      title: "Трудные ноты",
      back: "#/",
      items,
      count: Math.max(8, items.length * 2),
      answer: "names",
      bones: 2,
      pose: "headphones",
      intro: "Это ноты, которые любят прятаться. Сейчас мы их поймаем!",
      onFinish: (r) => {
        quiz = null;
        if (r.wrong === 0) award("hard-fixed");
        sfx("stage-done");
        resultScreen(app, {
          title: r.wrong === 0 ? "Трудные ноты сдались!" : "Уже легче!",
          pose: r.wrong === 0 ? "trophy" : "celebrate",
          text: r.wrong === 0 ? "Ни одной ошибки! Эти ноты больше не трудные." : "С каждым разом они всё послушнее. Повторим завтра?",
          stats: [
            { value: r.correct, label: "верно" },
            { value: r.wrong, label: plural(r.wrong, "ошибка", "ошибки", "ошибок") },
            { value: items.length, label: "нот в тренировке" },
          ],
          mistakes: r.mistakes,
          actions: [{ label: "Ещё раз", onClick: start, kind: "gold" }, { label: "На главную", href: "#/", kind: "ghost" }],
        });
      },
    });
  };
  start();
  cleanup = () => quiz?.destroy();
}

// ——— Старт ———
setSoundOn(getState().sound !== false);
window.addEventListener("hashchange", route);
// Звук разблокируется в audio.js по touchend/click (так требует iOS); здесь только подгружаем эффекты.
const warmUp = () => {
  unlockAudio();
  preloadSfx();
  window.removeEventListener("touchend", warmUp);
  window.removeEventListener("click", warmUp);
};
window.addEventListener("touchend", warmUp);
window.addEventListener("click", warmUp);
route();
