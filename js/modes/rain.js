// Режим «Нотный дождь»: целые ноты плывут справа налево к ключу, их нужно успеть назвать.
// Три жизни, восемь уровней, каждые 8 пойманных нот скорость растёт.

const CLEF_ORDER = ["treble", "bass", "both"];
const LABELS = { treble: "Скрипичный", bass: "Басовый", both: "Оба ключа" };
const CLEF_NOTE = { treble: "Правая рука", bass: "Левая рука", both: "Два стана сразу" };
const LETTER_KEYS = { c: 0, d: 1, e: 2, f: 3, g: 4, a: 5, b: 6 };

const LIVES = 3;
const MAX_LEVEL = 8;
const PER_LEVEL = 8;
const FIRST_TRAVEL = 9.5; // секунд от появления до ключа на первом уровне
const SPEED_UP = 1.15;
const SPAWN_UP = 1.2;
const BASE_INTERVAL = 5.0;

const HEART = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.6-9.4C.9 8.2 2.9 4.5 6.4 4.5c2.1 0 3.7 1.1 5.6 3.3 1.9-2.2 3.5-3.3 5.6-3.3 3.5 0 5.5 3.7 4 7.1C19.5 16.4 12 21 12 21z" fill="currentColor"/></svg>`;
const PAUSE_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>`;

let lastClef = "treble";

function plural(n, one, few, many) {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}

export function mount(root, ctx) {
  ctx.ui.loadCss("rain");
  const { audio, notes, staff, vincent, ui, state } = ctx;
  const reduceMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let raf = 0;
  const timers = new Set();
  let onKey = null;
  let onVisibility = null;
  let disposed = false;

  const later = (fn, ms) => {
    const id = window.setTimeout(() => {
      timers.delete(id);
      fn();
    }, ms);
    timers.add(id);
    return id;
  };

  function teardown() {
    disposed = true;
    cancelAnimationFrame(raf);
    raf = 0;
    timers.forEach((id) => clearTimeout(id));
    timers.clear();
    if (onKey) window.removeEventListener("keydown", onKey);
    if (onVisibility) document.removeEventListener("visibilitychange", onVisibility);
    onKey = null;
    onVisibility = null;
  }

  // ——— Выбор ключа ———
  function pick() {
    const st = state.getState();
    const best = (c) => st.best[`rain:${c}`] || 0;
    root.innerHTML = `<section class="screen rain-screen">
  ${ui.topBar({ title: "Нотный дождь", back: "#/" })}
  <div class="setup">
    ${vincent.vincentHtml({ pose: "catch", text: "Ноты летят к ключу! Назови самую левую, пока она не долетела. Три промаха, и концерт окончен.", size: "dock" })}
    <div class="panel">
      <div class="field"><span class="field-label">Выбери ключ</span>
        ${ui.clefCards(
          CLEF_ORDER.map((c) => ({ value: c, label: LABELS[c], meta: best(c) ? `Рекорд: ${best(c)}` : CLEF_NOTE[c] })),
          lastClef,
        )}
      </div>
      <p class="field-hint">Отвечай кнопками или клавишами 1–7 на клавиатуре компьютера. Первая нота идёт медленно.</p>
      <button class="btn btn-gold btn-wide rain-start" type="button">Играть</button>
    </div>
  </div>
</section>`;
    const seg = root.querySelector("[data-seg]");
    seg.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      lastClef = b.dataset.value;
      seg.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      audio.sfx("click", { volume: 0.5 });
    });
    root.querySelector(".rain-start").addEventListener("click", () => {
      audio.unlockAudio();
      play(lastClef);
    });
  }

  // ——— Игра ———
  function play(clef) {
    teardown();
    disposed = false;

    const clefs = clef === "both" ? ["treble", "bass"] : [clef];
    const pool = clefs.flatMap((c) => notes.rangeFor(c).map((id) => ({ id, clef: c })));
    const S = staff.S;
    const narrow = root.clientWidth && root.clientWidth < 640;
    const W = narrow ? 460 : 720;
    const g = staff.geometry({ minPos: -5, maxPos: 14 });
    const laneH = g.height;
    const totalH = laneH * clefs.length;
    const hitX = staff.CLEF_AREA + 0.5 * S;
    const spawnX = W + 1.4 * S;
    const baseSpeed = (spawnX - hitX) / FIRST_TRAVEL;
    const laneOf = (c) => clefs.indexOf(c) * laneH;

    let lines = "";
    let clefMarks = "";
    clefs.forEach((c, i) => {
      const off = i * laneH;
      for (let p = 0; p <= 8; p += 2) {
        lines += `<rect class="staff-line" x="0" y="${(off + g.y(p) - 1.3).toFixed(2)}" width="${W}" height="2.6"/>`;
      }
      clefMarks += `<g class="clef-g">${staff.glyph(c === "treble" ? "gClef" : "fClef", 0.7 * S, off + g.y(c === "treble" ? 2 : 6), "clef")}</g>`;
    });
    const goal = `<rect class="rain-goal" x="${(hitX - 0.9 * S).toFixed(1)}" y="0" width="${(1.8 * S).toFixed(1)}" height="${totalH.toFixed(1)}" rx="${0.9 * S}"/>`;

    root.innerHTML = `<section class="screen rain-screen rain-play">
  ${ui.topBar({
    title: "Нотный дождь",
    back: "#/",
    right: `<div class="rain-hud">
      <span class="rain-lives" data-lives aria-label="Жизни: ${LIVES}">${Array.from({ length: LIVES }, () => `<span class="rain-heart">${HEART}</span>`).join("")}</span>
      <span class="chip rain-score" title="Поймано"><b data-score>0</b></span>
      <button class="icon-btn rain-pause-btn" type="button" aria-label="Пауза" data-pause>${PAUSE_ICON}</button>
    </div>`,
  })}
  <div class="rain-sky" aria-hidden="true"><span>♪</span><span>♫</span><span>♩</span><span>♪</span><span>♬</span><span>♫</span></div>
  <div class="rain-grid">
    ${vincent.vincentHtml({ pose: "catch", text: "Лови самую левую ноту! Она в золотом свете.", size: "dock" })}
    <div class="sheet rain-sheet">
      <div class="sheet-head">
        <span class="clef-tag">Уровень <b data-level>1</b></span>
        <span class="rain-hint" data-hint>${clef === "both" ? "Два стана: скрипичный сверху" : "Назови ноту у ключа"}</span>
      </div>
      <div class="rain-field">
        <svg class="staff rain-svg" viewBox="0 0 ${W} ${totalH.toFixed(1)}" role="img" aria-label="Нотный стан, ноты летят к ключу" xmlns="http://www.w3.org/2000/svg">
          ${goal}
          <g class="staff-lines">${lines}</g>
          ${clefMarks}
          <g class="rain-notes"></g>
        </svg>
        <div class="rain-pause" hidden>
          <p class="rain-pause-title">Пауза</p>
          <button class="btn btn-gold" type="button" data-resume>Продолжить</button>
        </div>
      </div>
    </div>
  </div>
  <div class="pad rain-pad"><div class="gem-row" role="group" aria-label="Название ноты">${notes.NAMES.map(
    (n, i) => `<button class="gem-btn" type="button" data-step="${i}" style="--gem: var(--gem-${i})"><span class="gem-name">${n}</span><kbd>${i + 1}</kbd></button>`,
  ).join("")}</div></div>
</section>`;

    const screen = root.querySelector(".rain-play");
    const sheet = screen.querySelector(".rain-sheet");
    const layer = screen.querySelector(".rain-notes");
    const vincentEl = screen.querySelector(".vincent");
    const livesEl = screen.querySelector("[data-lives]");
    const scoreEl = screen.querySelector("[data-score]");
    const levelEl = screen.querySelector("[data-level]");
    const pauseBox = screen.querySelector(".rain-pause");
    const pauseBtn = screen.querySelector("[data-pause]");
    const pad = screen.querySelector(".pad");

    const run = {
      caught: 0,
      level: 1,
      lives: LIVES,
      streak: 0,
      streakMax: 0,
      wrong: 0,
      mistakes: [],
      active: [],
      spawnIn: 0.7,
      recent: [],
      lastClef: null,
      paused: false,
      over: false,
      playMs: 0,
      lastHint: 0,
    };
    const NS = "http://www.w3.org/2000/svg";

    const speed = () => baseSpeed * SPEED_UP ** (run.level - 1);
    const interval = () => BASE_INTERVAL / SPAWN_UP ** (run.level - 1);
    const cap = () => (run.level < 3 ? 2 : 3);

    function pickNote() {
      let item;
      for (let i = 0; i < 12; i += 1) {
        item = pool[Math.floor(Math.random() * pool.length)];
        if (clef === "both" && run.lastClef && Math.random() < 0.4 && item.clef === run.lastClef) continue;
        if (!run.recent.includes(item.id)) break;
      }
      run.recent.push(item.id);
      if (run.recent.length > 4) run.recent.shift();
      run.lastClef = item.clef;
      return item;
    }

    function spawn() {
      const item = pickNote();
      const pos = notes.staffPos(item.id, item.clef);
      const cy = laneOf(item.clef) + g.y(pos);
      const wrap = document.createElementNS(NS, "g");
      wrap.setAttribute("class", "rain-note");
      wrap.innerHTML = `<circle class="rain-halo" cx="0" cy="${cy.toFixed(1)}" r="${(1.7 * S).toFixed(1)}"/>${staff.noteGroup(
        { id: item.id, duration: "whole", label: notes.fullName(item.id) },
        0,
        cy,
        pos,
      )}`;
      wrap.setAttribute("transform", `translate(${spawnX.toFixed(1)} 0)`);
      layer.append(wrap);
      run.active.push({ ...item, x: spawnX, el: wrap, born: performance.now(), wrongTries: 0 });
      markTarget();
    }

    function markTarget() {
      const t = target();
      run.active.forEach((n) => n.el.classList.toggle("is-target", n === t));
    }

    function target() {
      let best = null;
      for (const n of run.active) if (!best || n.x < best.x) best = n;
      return best;
    }

    function setLives() {
      const hearts = livesEl.querySelectorAll(".rain-heart");
      hearts.forEach((h, i) => h.classList.toggle("is-lost", i >= run.lives));
      livesEl.setAttribute("aria-label", `Жизни: ${run.lives}`);
    }

    function fx(el, cls, ms) {
      el.classList.remove(cls);
      void el.getBoundingClientRect();
      el.classList.add(cls);
      later(() => el.classList.remove(cls), ms);
    }

    function addMistake(n) {
      if (!run.mistakes.some((m) => m.id === n.id && m.clef === n.clef)) run.mistakes.push({ id: n.id, clef: n.clef });
    }

    function onCorrect(n, btn) {
      const ms = performance.now() - n.born;
      run.active = run.active.filter((x) => x !== n);
      if (n.wrongTries === 0) state.recordAnswer(n.clef, n.id, true, ms);
      run.caught += 1;
      run.streak += 1;
      run.streakMax = Math.max(run.streakMax, run.streak);
      scoreEl.textContent = run.caught;
      scoreEl.parentElement.classList.remove("is-bump");
      void scoreEl.offsetWidth;
      scoreEl.parentElement.classList.add("is-bump");
      state.addBones(1);
      ui.refreshBones(screen);
      n.el.classList.remove("is-target");
      n.el.classList.add("is-caught");
      ui.burstFrom(n.el.querySelector(".head") || n.el, run.streak >= 5 ? 14 : 8);
      audio.playNote(n.id, { duration: 1.2 });
      audio.sfx("correct", { volume: 0.45 });
      btn?.classList.remove("is-correct");
      void btn?.offsetWidth;
      btn?.classList.add("is-correct");
      later(() => btn?.classList.remove("is-correct"), 600);
      later(() => n.el.remove(), 420);
      const line = vincent.praiseLine(run.streak);
      if (line.big) {
        vincent.say(vincentEl, run.streak >= 8 ? "jump" : "celebrate", line.text, { woof: "woof-double" });
      } else if (Math.random() < 0.18) {
        vincent.say(vincentEl, "catch", line.text);
      }
      if (run.caught % PER_LEVEL === 0 && run.level < MAX_LEVEL) {
        run.level += 1;
        levelEl.textContent = run.level;
        ui.toast(`Уровень ${run.level}`);
        audio.sfx("unlock");
        fx(screen.querySelector(".clef-tag"), "is-flash", 1300);
      }
      markTarget();
    }

    function onWrong(n, btn) {
      if (n.wrongTries === 0) {
        state.recordAnswer(n.clef, n.id, false, performance.now() - n.born);
        run.wrong += 1;
        addMistake(n);
      }
      n.wrongTries += 1;
      run.streak = 0;
      if (btn) fx(btn, "is-wrong", 450);
      audio.sfx("wrong", { volume: 0.7 });
      const now = performance.now();
      if (now - run.lastHint > 3500) {
        run.lastHint = now;
        vincent.say(vincentEl, "thinking", `${vincent.wrongOpener()} ${vincent.hintLine(n.id, n.clef)}`);
      }
    }

    function onLost(n) {
      run.active = run.active.filter((x) => x !== n);
      if (n.wrongTries === 0) state.recordAnswer(n.clef, n.id, false, performance.now() - n.born);
      addMistake(n);
      run.lives -= 1;
      run.streak = 0;
      setLives();
      audio.sfx("life-lost");
      n.x = hitX;
      n.el.setAttribute("transform", `translate(${hitX.toFixed(1)} 0)`);
      n.el.classList.remove("is-target");
      n.el.classList.add("is-lost");
      fx(sheet, "is-hit", 600);
      fx(livesEl, "is-hit", 600);
      later(() => n.el.remove(), 1400);
      markTarget();
      if (run.lives <= 0) return gameOver();
      vincent.say(vincentEl, "oops", `Это была ${notes.fullName(n.id)}. Ничего, дальше!`);
    }

    function answer(step, btn) {
      if (run.paused || run.over) return;
      const n = target();
      if (!n) return;
      if (notes.parse(n.id).step === step) onCorrect(n, btn);
      else onWrong(n, btn);
    }

    function gameOver() {
      run.over = true;
      cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("keydown", onKey);
      state.addMinutes(run.playMs / 60000);
      vincent.say(vincentEl, "oops", "Ой! Концерт окончен.", { instant: true });
      audio.sfx("game-over");
      run.active.forEach((n) => n.el.classList.remove("is-target"));
      later(() => {
        const caught = run.caught;
        const isRecord = state.setBest(`rain:${clef}`, caught);
        if (caught >= 30) ui.award("rain-30");
        const record = state.getState().best[`rain:${clef}`] || 0;
        ui.resultScreen(root, {
          title: isRecord && caught > 0 ? `Новый рекорд: ${caught}!` : `Поймано ${caught} ${plural(caught, "нота", "ноты", "нот")}`,
          pose: isRecord && caught > 0 ? "trophy" : caught >= 10 ? "celebrate" : "teacher",
          text:
            isRecord && caught > 0
              ? "{name}, это твой лучший дождь! Запишу на полку."
              : caught >= 10
                ? `У тебя получилось много. Рекорд: ${record}. Попробуем побить?`
                : `Рекорд: ${record}. Ноты ещё прилетят, давай снова!`,
          stats: [
            { value: caught, label: "поймано" },
            { value: run.level, label: "уровень" },
            { value: run.streakMax, label: "лучшая серия" },
          ],
          mistakes: run.mistakes,
          actions: [
            { label: "Ещё раз", onClick: () => play(clef), kind: "gold" },
            { label: "Другой ключ", onClick: () => { teardown(); pick(); }, kind: "ghost" },
          ],
          back: "#/",
        });
        audio.sfx(isRecord && caught > 0 ? "stage-done" : "click", { volume: 0.5 });
      }, 1300);
    }

    function setPaused(p) {
      if (run.over || run.paused === p) return;
      run.paused = p;
      pauseBox.hidden = !p;
      screen.classList.toggle("is-paused", p);
      pauseBtn.setAttribute("aria-label", p ? "Продолжить" : "Пауза");
      if (p) pauseBox.querySelector("[data-resume]").focus({ preventScroll: true });
      else last = performance.now();
    }

    pad.addEventListener("click", (e) => {
      audio.unlockAudio();
      const b = e.target.closest(".gem-btn");
      if (b) answer(Number(b.dataset.step), b);
    });
    pauseBtn.addEventListener("click", () => setPaused(!run.paused));
    pauseBox.querySelector("[data-resume]").addEventListener("click", () => setPaused(false));

    onKey = (e) => {
      if (e.target.closest("input, textarea") || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "Escape") return setPaused(!run.paused);
      let step = null;
      if (/^[1-7]$/.test(e.key)) step = Number(e.key) - 1;
      else if (e.key.toLowerCase() in LETTER_KEYS) step = LETTER_KEYS[e.key.toLowerCase()];
      if (step == null) return;
      audio.unlockAudio();
      answer(step, pad.querySelector(`.gem-btn[data-step="${step}"]`));
    };
    onVisibility = () => {
      if (document.hidden) setPaused(true);
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("visibilitychange", onVisibility);

    let last = performance.now();
    function frame(t) {
      if (disposed || run.over) return;
      raf = requestAnimationFrame(frame);
      if (run.paused) {
        last = t;
        return;
      }
      const dt = Math.min(0.05, Math.max(0, (t - last) / 1000));
      last = t;
      run.playMs += dt * 1000;
      const v = speed();
      for (const n of run.active.slice()) {
        n.x -= v * dt;
        if (n.x <= hitX) {
          onLost(n);
          if (run.over) return;
        } else {
          n.el.setAttribute("transform", `translate(${n.x.toFixed(1)} 0)`);
        }
      }
      run.spawnIn -= dt;
      if (run.spawnIn <= 0 && run.active.length < cap()) {
        const rightmost = run.active.reduce((m, n) => Math.max(m, n.x), -Infinity);
        if (rightmost < spawnX - W * 0.3) {
          spawn();
          run.spawnIn = interval();
        } else {
          run.spawnIn = 0.15;
        }
      }
    }

    audio.sfx("game-start");
    setLives();
    last = performance.now();
    raf = requestAnimationFrame(frame);
    // для проверок и отладки
    screen.__rain = run;
    if (reduceMotion()) screen.classList.add("is-calm");
  }

  pick();
  return teardown;
}
