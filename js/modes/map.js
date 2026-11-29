// Режим «Карта октав»: большая клавиатура C2…C7 с полосами октав, большой нотный стан,
// чипы-гаммы по октавам и мини-игра «Найди клавишу».

const OCTS = [2, 3, 4, 5, 6]; // октавы для награды «Путешественник»
const ROUNDS = 10;
const KEY_MIN = 32; // px, не уже на телефоне
const FROM = "C2";
const TO = "C7";

const INFO = {
  2: "самые низкие ноты на карте, басовый ключ, левая рука",
  3: "низкие ноты, обычно в басовом ключе, левая рука",
  4: "середина рояля, До первой октавы стоит в самом центре",
  5: "выше середины, обычно в скрипичном ключе, правая рука",
  6: "высокие звонкие ноты, над станом много добавочных линеек",
  7: "самая правая клавиша на этой карте, выше уже совсем писк",
};

const OCT_LINE = {
  2: "Большая октава: самые низкие ноты на карте. Слышишь, как гудит?",
  3: "Малая октава. Низкие ноты, их часто читают в басовом ключе.",
  4: "Первая октава, середина рояля. Её До лежит почти посередине клавиатуры.",
  5: "Вторая октава. Чем правее, тем звук выше.",
  6: "Третья октава, совсем высоко. Звенит как колокольчик.",
  7: "Четвёртая октава. Правее клавиш на этой карте уже нет.",
};

const CHATTER = ["Играй дальше, {name}, мне нравится!", "Попробуй спрыгнуть на октаву вниз, звук станет гуще.", "Найди До и послушай: оно в каждой октаве своё.", "Слышишь? Одинаковые ноты звучат выше или ниже."];

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export function mount(root, ctx) {
  ctx.ui.loadCss("map");
  const { notes: N, audio, keyboard, vincent, ui, staff, state } = ctx;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let alive = true;
  const timers = new Set();
  const later = (fn, ms) => {
    const t = setTimeout(() => {
      timers.delete(t);
      if (alive) fn();
    }, ms);
    timers.add(t);
    return t;
  };

  let history = []; // последние нажатые ноты
  let lastOct = null;
  let presses = 0;
  let scaleTimers = [];
  let game = null;
  let userScrolled = false;
  const litTimers = new Map();

  const clefOf = (id) => (N.diatonic(id) >= N.diatonic("C4") ? "treble" : "bass");
  const octOf = (id) => N.parse(id).octave;
  const explored = () => (Array.isArray(state.getState().explored) ? state.getState().explored : []);

  // ——— разметка ———
  function render() {
    clearAll();
    history = [];
    lastOct = null;
    game = null;
    userScrolled = false;
    const whites = N.range(FROM, TO).length;
    root.innerHTML = `<section class="screen map-screen">
  ${ui.topBar({ title: "Карта октав", back: "#/" })}
  <div class="lesson-stage map-stage">
    ${vincent.vincentHtml({ pose: "piano", text: "Октава: семь белых клавиш от До до Си. У каждой октавы своё имя, и чем правее, тем выше звук. Нажимай, {name}!", size: "dock" })}
    <div class="sheet map-sheet">
      <div class="sheet-head"><span class="clef-tag map-tag">Большой нотный стан</span><span class="map-round" hidden></span></div>
      <div class="sheet-staff map-staff"></div>
      <div class="map-name" aria-live="polite"></div>
      <p class="map-info"></p>
    </div>
  </div>
  <div class="map-kbd-scroll" tabindex="-1">
    <div class="map-kbd-inner" style="min-width:${whites * KEY_MIN + 20}px">
      ${keyboard.keyboardHtml({ from: FROM, to: TO, bands: true, labels: "c", playableBlack: true })}
    </div>
  </div>
  <p class="map-scroll-tip">Листай клавиатуру пальцем вправо и влево</p>
  <div class="map-controls">
    <div class="oct-row map-chips" role="group" aria-label="Сыграть гамму октавы">
      ${OCTS.map((o) => `<button type="button" class="oct-btn oct-${o} map-chip" data-oct="${o}"><i class="map-chip-dot" aria-hidden="true"></i>${cap(N.OCTAVES[o].short)}</button>`).join("")}
    </div>
    <p class="map-explore"></p>
    <button class="btn btn-gold map-game" type="button">Найди клавишу</button>
  </div>
</section>`;
    drawStaff();
    drawFree();
    refreshExplore();

    const scroller = root.querySelector(".map-kbd-scroll");
    scroller.addEventListener("click", onKbdClick);
    root.querySelector(".map-chips").addEventListener("click", (e) => {
      const b = e.target.closest(".map-chip");
      if (b) playScale(Number(b.dataset.oct));
    });
    root.querySelector(".map-game").addEventListener("click", () => {
      audio.unlockAudio();
      if (game) endGame(true);
      else startGame();
    });
    // первая октава должна быть видна сразу
    // стили режима подгружаются асинхронно, поэтому пробуем несколько раз, пока ребёнок не прокрутил сам
    [0, 150, 500].forEach((ms) => later(() => scroller.scrollLeft < 1 && !userScrolled && scrollToKey("C4", false), ms));
    scroller.addEventListener("touchstart", () => (userScrolled = true), { passive: true });
    scroller.addEventListener("wheel", () => (userScrolled = true), { passive: true });
  }

  const q = (sel) => root.querySelector(sel);
  const host = () => q(".vincent");
  const say = (pose, text, opts) => vincent.say(host(), pose, text, opts);

  // ——— клавиатура ———
  function scrollToKey(id, smooth = true, onlyIfHidden = false) {
    const sc = q(".map-kbd-scroll");
    const key = q(`.kw[data-note="${id}"]`);
    if (!sc || !key || sc.scrollWidth <= sc.clientWidth + 1) return;
    const sr = sc.getBoundingClientRect();
    const kr = key.getBoundingClientRect();
    if (onlyIfHidden && kr.left >= sr.left + 8 && kr.right <= sr.right - 8) return;
    const left = kr.left - sr.left + sc.scrollLeft - (onlyIfHidden ? sr.width / 2 - kr.width / 2 : 16);
    sc.scrollTo({ left: Math.max(0, left), behavior: smooth && !reduce ? "smooth" : "auto" });
  }

  function lit(id, ms = 800) {
    keyboard.markKey(root, id, "lit");
    clearTimeout(litTimers.get(id));
    litTimers.set(
      id,
      later(() => q(`.kw[data-note="${id}"]`)?.classList.remove("is-lit"), ms)
    );
  }

  function onKbdClick(e) {
    audio.unlockAudio();
    const kb = e.target.closest(".kb");
    if (kb) return onBlack(kb);
    const kw = e.target.closest(".kw");
    if (kw) onWhite(kw.dataset.note, kw);
  }

  function onBlack(kb) {
    cancelScale();
    audio.playNote(Number(kb.dataset.midi), { duration: 1.4 });
    kb.classList.remove("is-lit");
    void kb.offsetWidth;
    kb.classList.add("is-lit");
    later(() => kb.classList.remove("is-lit"), 700);
    if (game) {
      say("piano", "Чёрные клавиши пока не ищем. Нужна белая!", { instant: true });
      return;
    }
    // Чёрная клавиша: показываем её на стане с диезом и называем оба имени.
    const sharp = kb.dataset.sharp;
    const flat = kb.dataset.flat;
    showNote(sharp, flat);
    say("piano", `Это **${N.fullName(sharp)}**. У чёрной клавиши два имени: она же **${N.fullName(flat)}**.`);
  }

  function onWhite(id, kw) {
    if (game) return gamePress(id, kw);
    cancelScale();
    audio.playNote(id);
    lit(id);
    showNote(id);
    explore(octOf(id));
    presses += 1;
    const o = octOf(id);
    if (o !== lastOct) {
      lastOct = o;
      if (OCT_LINE[o]) say("piano", OCT_LINE[o]);
    } else if (presses % 6 === 0) {
      say("piano", CHATTER[Math.floor(Math.random() * CHATTER.length)]);
    }
  }

  // ——— стан и подписи ———
  function staffHtml(list) {
    // обрезаем пустое место: сверху по самой высокой ноте, снизу по самой низкой
    const S = staff.S;
    let top = 110;
    let bottom = 21.1 * S;
    for (const n of list) {
      const treble = clefOf(n.id) === "treble";
      top = Math.min(top, 7 * S + ((8 - N.staffPos(n.id, "treble")) * S) / 2 - 1.6 * S);
      if (!treble) bottom = Math.max(bottom, 15.5 * S + ((8 - N.staffPos(n.id, "bass")) * S) / 2 + (n.label ? 0 : 1.6 * S), n.label ? 15.5 * S + (13 * S) / 2 + 0.9 * S : 0);
    }
    top = Math.max(0, Math.round(top));
    return staff.grandStaffSvg({ notes: list, width: 600, title: "Большой нотный стан" }).replace(/viewBox="0 0 600 [\d.]+"/, `viewBox="0 ${top} 600 ${Math.round(bottom) - top}"`);
  }

  function drawStaff() {
    const el = q(".map-staff");
    if (!el) return;
    if (!history.length) return void (el.innerHTML = staffHtml([]));
    const cur = history[history.length - 1];
    const ghosts = history.slice(0, -1).slice(-3);
    const list = [
      ...ghosts.map((id) => ({ id, state: "ghost" })),
      { id: cur, state: "gem", label: N.nameOf(cur, { short: true }), extraClass: "n-enter" },
    ];
    el.innerHTML = staffHtml(list);
  }

  function showNote(id, alias = null) {
    if (history[history.length - 1] !== id) history.push(id);
    if (history.length > 4) history.shift();
    drawStaff();
    drawFree(id, alias);
  }

  function drawFree(id, alias = null) {
    const name = q(".map-name");
    const info = q(".map-info");
    const tag = q(".map-tag");
    if (!name) return;
    if (!id) {
      name.innerHTML = `<span class="map-name-text map-name-empty">Нажми любую клавишу</span>`;
      info.textContent = "Нажимай белые и чёрные клавиши и смотри, куда нота встанет на стане.";
      tag.textContent = "Большой нотный стан";
      tag.className = "clef-tag map-tag";
      return;
    }
    const o = octOf(id);
    const step = N.parse(id).step;
    name.innerHTML = `<span class="map-name-text"><b style="--gem:var(--gem-${step})">${N.nameOf(id)}</b> ${N.OCTAVES[o].of}</span>`;
    info.innerHTML = alias
      ? `<span class="map-dot oct-${o}" aria-hidden="true"></span>Чёрная клавиша. Второе имя: ${N.fullName(alias)}.`
      : `<span class="map-dot oct-${o}" aria-hidden="true"></span>${cap(N.OCTAVES[o].short)}: ${INFO[o] || ""}`;
    tag.textContent = clefOf(id) === "treble" ? "Скрипичный ключ" : "Басовый ключ";
    tag.className = `clef-tag map-tag oct-${o}`;
  }

  // ——— исследователь ———
  function explore(o) {
    if (!OCTS.includes(o) || explored().includes(o)) return;
    state.update((s) => {
      s.explored = [...(Array.isArray(s.explored) ? s.explored : []), o];
    });
    refreshExplore();
    if (OCTS.every((x) => explored().includes(x))) {
      later(() => say("celebrate", "Все октавы карты пройдены! Держи наклейку.", { woof: true }), 300);
      ui.award("explorer");
    }
  }

  function refreshExplore() {
    const done = explored();
    root.querySelectorAll(".map-chip").forEach((b) => b.classList.toggle("is-seen", done.includes(Number(b.dataset.oct))));
    const n = OCTS.filter((o) => done.includes(o)).length;
    const el = q(".map-explore");
    if (el) el.textContent = n >= OCTS.length ? "Все пять октав исследованы" : `Исследовано октав: ${n} из ${OCTS.length}`;
  }

  // ——— гаммы ———
  function cancelScale() {
    scaleTimers.forEach(clearTimeout);
    scaleTimers = [];
    root.querySelectorAll(".map-chip.is-playing").forEach((b) => b.classList.remove("is-playing"));
  }

  function playScale(o) {
    if (game) return;
    audio.unlockAudio();
    cancelScale();
    const ids = N.range(`C${o}`, `B${o}`);
    const gap = 0.3;
    q(`.map-chip[data-oct="${o}"]`)?.classList.add("is-playing");
    scrollToKey(`C${o}`);
    audio.playSequence(ids, { gap, duration: 0.9 });
    ids.forEach((id, i) => {
      const t = later(() => {
        lit(id, 450);
        showNote(id);
        if (i === ids.length - 1) q(`.map-chip[data-oct="${o}"]`)?.classList.remove("is-playing");
      }, i * gap * 1000);
      scaleTimers.push(t);
    });
    lastOct = o;
    explore(o);
    say("piano", `${cap(N.OCTAVES[o].name)}: от До до Си. ${cap(INFO[o] || "")}.`);
  }

  // ——— мини-игра «Найди клавишу» ———
  function startGame() {
    cancelScale();
    const pool = N.shuffle(N.range("C2", "C6")).slice(0, ROUNDS);
    game = { i: 0, ok: 0, pool, mistakes: [], missed: false, busy: false, t0: 0, total: 0 };
    q(".map-screen").classList.add("is-game");
    q(".map-chips").hidden = true;
    q(".map-explore").hidden = true;
    const b = q(".map-game");
    b.textContent = "Выйти из игры";
    b.classList.replace("btn-gold", "btn-ghost");
    nextRound();
  }

  function nextRound() {
    if (!alive || !game) return;
    if (game.i >= ROUNDS) return finishGame();
    const id = game.pool[game.i];
    game.target = id;
    game.missed = false;
    game.busy = false;
    game.t0 = performance.now();
    root.querySelectorAll(".kw").forEach((k) => keyboard.markKey(root, k.dataset.note, ""));
    q(".map-staff").innerHTML = staffHtml([{ id, state: "idle", extraClass: "n-enter" }]);
    const round = q(".map-round");
    round.hidden = false;
    round.textContent = `Нота ${game.i + 1} из ${ROUNDS}`;
    const tag = q(".map-tag");
    tag.textContent = clefOf(id) === "treble" ? "Скрипичный ключ" : "Басовый ключ";
    tag.className = "clef-tag map-tag";
    q(".map-name").innerHTML = `<span class="map-name-text map-name-empty">Какая это клавиша?</span>`;
    q(".map-info").textContent = "Найди её на клавиатуре и нажми.";
    if (game.i === 0) say("point", "Смотри на ноту и ищи её клавишу. Октаву подскажет цветная полоса.");
  }

  function gamePress(id, kw) {
    if (game.busy) return;
    const target = game.target;
    const clef = clefOf(target);
    audio.playNote(id);
    if (id === target) {
      game.busy = true;
      const ms = Math.round(performance.now() - game.t0);
      game.total += ms;
      keyboard.markKey(root, id, "correct");
      q(".map-staff").innerHTML = staffHtml([{ id, state: "correct" }]);
      q(".map-name").innerHTML = `<span class="map-name-text"><b style="--gem:var(--gem-${N.parse(id).step})">${N.NAMES[N.parse(id).step]}</b> ${N.OCTAVES[octOf(id)].of}</span>`;
      if (!game.missed) {
        game.ok += 1;
        state.addBones(1);
        ui.refreshBones(root);
        state.recordAnswer(clef, id, true, ms);
        ui.burstFrom(kw, 10);
        const p = vincent.praiseLine(game.ok);
        say("celebrate", p.text, { instant: true });
      } else {
        say("piano", "Вот она! Теперь запомнишь.", { instant: true });
      }
      explore(octOf(id));
      game.i += 1;
      later(nextRound, game.missed ? 1300 : 950);
      return;
    }
    // ошибка
    audio.sfx("wrong");
    keyboard.markKey(root, id, "wrong");
    later(() => q(`.kw[data-note="${id}"]`)?.classList.remove("is-wrong"), 600);
    keyboard.markKey(root, target, "hint");
    scrollToKey(target, true, true);
    if (!game.missed) {
      game.missed = true;
      game.mistakes.push({ id: target, clef });
      state.recordAnswer(clef, target, false, 0);
    }
    const o = octOf(target);
    say("oops", `${vincent.wrongOpener()} Ищи на полосе «${N.OCTAVES[o].short}». Нужна **${N.fullName(target)}**.`, { instant: true });
  }

  function finishGame() {
    const m = game.mistakes.length;
    const ok = game.ok;
    const avg = Math.max(1, Math.round(game.total / ROUNDS / 1000));
    const stars = m <= 1 ? 3 : m <= 3 ? 2 : 1;
    const mistakes = game.mistakes;
    game = null;
    const title = stars === 3 ? "Карта октав покорена!" : stars === 2 ? "Почти все клавиши твои" : "Первый поход по карте";
    const text = m === 0 ? "Все десять с первого раза, {name}! Руки у тебя уже знают, где что лежит." : m <= 3 ? "Хорошо, {name}! Пара клавиш спряталась, найдём их в следующий раз." : "Карта большая, но первые шаги уже сделаны, {name}. Попробуем ещё?";
    ui.resultScreen(root, {
      title,
      pose: stars === 3 ? "trophy" : "celebrate",
      text,
      stars,
      stats: [
        { value: `${ok}/${ROUNDS}`, label: "с первого раза" },
        { value: `+${ok}`, label: "косточек" },
        { value: `${avg} с`, label: "на ноту" },
      ],
      mistakes,
      actions: [
        { label: "Ещё раз", kind: "gold", onClick: () => { render(); startGame(); } },
        { label: "К карте", kind: "ghost", onClick: () => render() },
      ],
    });
  }

  function endGame() {
    game = null;
    render();
  }

  function clearAll() {
    timers.forEach(clearTimeout);
    timers.clear();
    scaleTimers = [];
    litTimers.clear();
  }

  render();

  return () => {
    alive = false;
    clearAll();
  };
}
