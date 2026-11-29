// Режим «Полка наград»: наклейки на полках из тёмного стекла и рекорды.

import { STICKERS } from "../data/rewards.js";

function plural(n, one, few, many) {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}

export function mount(root, ctx) {
  ctx.ui.loadCss("shelf");
  const { vincent, audio, ui, state } = ctx;
  const st = state.getState();
  const owned = new Set(Array.isArray(st.stickers) ? st.stickers : []);
  const total = STICKERS.length;
  const got = STICKERS.filter((s) => owned.has(s.id)).length;
  const esc = vincent.esc;

  const lessonStars = Object.values(st.lessons || {}).reduce((sum, l) => sum + (l?.stars || 0), 0);
  const best = st.best || {};
  const days = st.streak?.days || 0;
  const minutes = Math.round(st.minutes || 0);
  const bones = st.bones || 0;

  const intro =
    got === 0
      ? "{name}, полка пока пустая, но это ненадолго. Первая наклейка уже за первым уроком!"
      : got === total
        ? `Все ${total} наклеек на месте! {name}, это настоящая коллекция чемпиона.`
        : `У тебя ${got} ${plural(got, "наклейка", "наклейки", "наклеек")} из ${total}. Нажми на любую, расскажу, за что она.`;

  const slot = (s) => {
    const has = owned.has(s.id);
    return `<button class="sticker-slot ${has ? "is-owned" : "is-locked"}" type="button" data-id="${s.id}" aria-label="${esc(s.title)}${has ? "" : ", ещё не получена"}">
  <span class="sticker-art">${ui.artHtml(s.art, s.emoji)}${has ? "" : `<svg class="sticker-lock" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10V8a5 5 0 0110 0v2h1a1 1 0 011 1v8a1 1 0 01-1 1H6a1 1 0 01-1-1v-8a1 1 0 011-1h1zm2 0h6V8a3 3 0 00-6 0v2z" fill="currentColor"/></svg>`}</span>
  <span class="sticker-title">${esc(s.title)}</span>
  <span class="sticker-how">${esc(s.how)}</span>
</button>`;
  };

  function shelvesHtml(cols) {
    let out = "";
    for (let i = 0; i < STICKERS.length; i += cols) {
      out += `<div class="shelf-row" style="--cols:${cols}"><div class="shelf-items">${STICKERS.slice(i, i + cols).map(slot).join("")}</div><div class="shelf-plank" aria-hidden="true"></div></div>`;
    }
    return out;
  }

  const stat = (value, label) => `<div class="stat"><b>${value}</b><span>${label}</span></div>`;
  const rec = (key) => (best[key] ? best[key] : "—");

  root.innerHTML = `<section class="screen shelf">
  ${ui.topBar({ title: "Полка наград", back: "#/" })}
  <div class="shelf-layout">
    <aside class="shelf-side">
      ${vincent.vincentHtml({ pose: "trophy", text: intro, size: "dock" })}
      ${got === 0 ? `<a class="btn btn-gold" href="#/path">К урокам</a>` : ""}
    </aside>
    <div class="shelf-main">
      <div class="shelf-meter panel">
        <div class="shelf-meter-text"><b>${got}</b> из ${total}<span>наклеек собрано</span></div>
        <div class="shelf-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${got}"><i style="width:${Math.round((got / total) * 100)}%"></i></div>
      </div>
      <div class="shelf-case" data-shelves>${shelvesHtml(4)}</div>

      <section class="shelf-records panel" aria-labelledby="rec-title">
        <h2 id="rec-title" class="shelf-h">Рекорды</h2>
        <h3 class="shelf-sub">Спринт по ключам</h3>
        <div class="shelf-stats">
          ${stat(rec("sprint:treble"), "скрипичный")}
          ${stat(rec("sprint:bass"), "басовый")}
          ${stat(rec("sprint:both"), "оба ключа")}
        </div>
        <h3 class="shelf-sub">Нотный дождь</h3>
        <div class="shelf-stats">
          ${stat(rec("rain:treble"), "скрипичный")}
          ${stat(rec("rain:bass"), "басовый")}
          ${stat(rec("rain:both"), "оба ключа")}
        </div>
        <h3 class="shelf-sub">Всего</h3>
        <div class="shelf-stats shelf-stats--4">
          ${stat(bones, plural(bones, "косточка", "косточки", "косточек"))}
          ${stat(lessonStars, plural(lessonStars, "звезда", "звезды", "звёзд"))}
          ${stat(days, `${plural(days, "день", "дня", "дней")} подряд`)}
          ${stat(minutes, plural(minutes, "минута", "минуты", "минут"))}
        </div>
      </section>
    </div>
  </div>
</section>`;

  // Полок по 3 на телефоне и по 4 на широком экране.
  const shelves = root.querySelector("[data-shelves]");
  const mq = window.matchMedia("(max-width: 640px)");
  const layout = () => {
    shelves.innerHTML = shelvesHtml(mq.matches ? 3 : 4);
  };
  layout();
  mq.addEventListener("change", layout);

  const host = root.querySelector(".vincent");
  const timers = new Set();
  const later = (fn, ms) => {
    const id = setTimeout(() => {
      timers.delete(id);
      fn();
    }, ms);
    timers.add(id);
  };

  const onClick = (e) => {
    const btn = e.target.closest(".sticker-slot");
    if (!btn || !shelves.contains(btn)) return;
    const s = STICKERS.find((x) => x.id === btn.dataset.id);
    if (!s) return;
    audio.unlockAudio();
    if (owned.has(s.id)) {
      btn.classList.remove("is-pop");
      void btn.offsetWidth;
      btn.classList.add("is-pop");
      later(() => btn.classList.remove("is-pop"), 700);
      audio.sfx("sticker");
      ui.burstFrom(btn.querySelector(".sticker-art"), 8);
      vincent.say(host, "celebrate", `**${s.title}**. Получена так: ${s.how.charAt(0).toLowerCase()}${s.how.slice(1)}. Это твоё, {name}!`);
    } else {
      btn.classList.remove("is-nope");
      void btn.offsetWidth;
      btn.classList.add("is-nope");
      later(() => btn.classList.remove("is-nope"), 500);
      audio.sfx("click");
      vincent.say(host, "point", `**${s.title}** ждёт тебя. Как получить: ${s.how.charAt(0).toLowerCase()}${s.how.slice(1)}.`);
    }
  };
  root.addEventListener("click", onClick);

  return () => {
    root.removeEventListener("click", onClick);
    mq.removeEventListener("change", layout);
    timers.forEach(clearTimeout);
    timers.clear();
  };
}
