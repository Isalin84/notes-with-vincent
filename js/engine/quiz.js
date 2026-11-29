// Квиз-движок: показывает ноту на стане и принимает ответ кнопками-самоцветами,
// кнопками + октавой или клавишей рояля. Используется уроками, тренажёром, спринтом и трудными нотами.

import { NAMES, OCTAVES, CLEFS, fullName, toPitch, diatonic, shuffle, idOf, fromDiatonic, midi } from "./notes.js";
import { staffSvg } from "./staff.js";
import { keyboardHtml, markKey } from "./keyboard.js";
import { playNote, sfx, unlockAudio } from "./audio.js";
import { recordAnswer, addBones, touchStreak, addMinutes } from "./state.js";
import { vincentHtml, say, praiseLine, hintLine, wrongOpener, esc } from "./vincent.js";
import { topBar, refreshBones, burstFrom, award, reduceMotion } from "./ui.js";

const LETTER_KEYS = { c: 0, d: 1, e: 2, f: 3, g: 4, a: 5, b: 6 };

// opts:
//   title, back, items: [{ id, clef }], count (число вопросов; null — бесконечно), timeLimit (с),
//   order: "shuffle" | "up" | "down", focus: [id] (чаще), answer: "names" | "octave" | "piano",
//   reveal (сразу показывать ответ), bones (косточек за верный ответ с первой попытки),
//   autoAdvance (после ошибки не ждать правильной кнопки — для спринта),
//   pose, intro (реплика Винсента в начале), onFinish(result), onAnswer(info),
//   accidentals (ряд ♭ / без знака / ♯ и чёрные клавиши; по умолчанию — если в items есть знаки)
export function mountQuiz(root, opts) {
  const o = {
    count: 10, timeLimit: null, order: "shuffle", focus: [], answer: "names", reveal: false, bones: 1,
    autoAdvance: false, pose: "teacher", intro: "Как называется эта нота?", ...opts,
  };
  const items = o.items.slice();
  const timed = Boolean(o.timeLimit);
  const result = { total: 0, correct: 0, wrong: 0, mistakes: [], streak: 0, streakMax: 0, startedAt: performance.now() };
  let deck = [];
  let q = null; // { item, startedAt, tries, resolved }
  let pickedStep = null;
  let pickedOctave = null;
  let pickedAlt = 0;
  let advanceTimer = 0;
  let tickTimer = 0;
  let finished = false;
  let lastId = null;

  const hasAcc = o.accidentals ?? items.some((it) => toPitch(it.id).alt);
  const octaves = [...new Set(items.map((it) => toPitch(it.id).octave))].sort((a, b) => a - b);
  const sorted = items.slice().sort((a, b) => midi(a.id) - midi(b.id) || diatonic(a.id) - diatonic(b.id) || (a.clef < b.clef ? -1 : 1));
  // Клавиатура — по белым клавишам; со знаками берём на ступень шире, чтобы крайние чёрные были видны.
  const ds = items.map((it) => diatonic(it.id));
  const lowId = idOf(fromDiatonic(Math.min(...ds) - (hasAcc ? 1 : 0)));
  const highId = idOf(fromDiatonic(Math.max(...ds) + (hasAcc ? 1 : 0)));

  const right = timed
    ? `<div class="timer" style="--t:1"><svg viewBox="0 0 36 36" aria-hidden="true"><circle class="timer-track" cx="18" cy="18" r="15.5"/><circle class="timer-fill" cx="18" cy="18" r="15.5" pathLength="100"/></svg><b data-time>${o.timeLimit}</b></div>`
    : "";

  root.innerHTML = `<section class="screen play play--${o.answer}${o.reveal ? " play--reveal" : ""}">
  ${topBar({ title: o.title, back: o.back, right })}
  ${o.count ? `<div class="progress" aria-hidden="true"><span class="progress-fill"></span></div>` : `<div class="progress progress--counter"><span data-count>0</span> <small>верно</small></div>`}
  <div class="play-grid">
    ${vincentHtml({ pose: o.pose, text: o.intro, size: "dock" })}
    <div class="sheet">
      <div class="sheet-head">
        <span class="clef-tag" data-clef-tag></span>
        <button class="icon-btn listen-btn" type="button" aria-label="Послушать ноту" title="Послушать ноту">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="M16 8.5a5 5 0 010 7M18.5 6a8.5 8.5 0 010 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
        </button>
      </div>
      <div class="sheet-staff"></div>
      <p class="sheet-answer" aria-live="polite">это нота…</p>
    </div>
  </div>
  <div class="pad">${padHtml()}</div>
</section>`;

  const screen = root.querySelector(".play");
  const vincentEl = screen.querySelector(".vincent");
  const staffBox = screen.querySelector(".sheet-staff");
  const answerEl = screen.querySelector(".sheet-answer");
  const clefTag = screen.querySelector("[data-clef-tag]");
  const pad = screen.querySelector(".pad");
  const progressFill = screen.querySelector(".progress-fill");
  const countEl = screen.querySelector("[data-count]");

  function padHtml() {
    if (o.reveal) {
      return `<button class="btn btn-gold btn-wide next-btn" type="button">Следующая нота</button>`;
    }
    if (o.answer === "piano") {
      return keyboardHtml({ from: lowId, to: highId, labels: "c", bands: true, className: "kbd--answer", playableBlack: hasAcc });
    }
    const gems = NAMES.map(
      (n, i) => `<button class="gem-btn" type="button" data-step="${i}" style="--gem: var(--gem-${i})"><span class="gem-name">${n}</span><kbd>${i + 1}</kbd></button>`,
    ).join("");
    const oct =
      o.answer === "octave"
        ? `<div class="oct-row" role="group" aria-label="Октава">${octaves
            .map((oc) => `<button class="oct-btn oct-${oc}" type="button" data-octave="${oc}">${OCTAVES[oc].short}</button>`)
            .join("")}</div>`
        : "";
    const alts = hasAcc
      ? `<div class="alt-row" role="group" aria-label="Знак перед нотой">
          <button class="alt-btn" type="button" data-alt="-1"><span class="alt-sign">♭</span>бемоль</button>
          <button class="alt-btn is-picked" type="button" data-alt="0">без знака</button>
          <button class="alt-btn" type="button" data-alt="1"><span class="alt-sign">♯</span>диез</button>
        </div>`
      : "";
    return `${alts}<div class="gem-row" role="group" aria-label="Название ноты">${gems}</div>${oct}`;
  }

  function buildDeck() {
    if (o.order === "up" || o.order === "down") {
      const seq = o.order === "up" ? sorted : sorted.slice().reverse();
      return seq.slice();
    }
    let pool = items.slice();
    for (const f of o.focus) {
      const hit = items.find((it) => it.id === f);
      if (hit) pool.push(hit);
    }
    pool = shuffle(pool);
    // не повторять одну ноту два раза подряд
    for (let i = 1; i < pool.length; i += 1) {
      if (pool[i].id === pool[i - 1].id && pool[i].clef === pool[i - 1].clef) {
        const j = (i + 1) % pool.length;
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
    }
    return pool;
  }

  function nextItem() {
    if (!deck.length) deck = buildDeck();
    let item = deck.shift();
    if (o.order === "shuffle" && item.id === lastId && deck.length) {
      deck.push(item);
      item = deck.shift();
    }
    lastId = item.id;
    return item;
  }

  function renderNote(state = "idle", enter = false) {
    const { item } = q;
    staffBox.innerHTML = staffSvg({
      clef: item.clef,
      notes: [{ id: item.id, state, extraClass: enter ? "n-enter" : "" }],
      width: 360,
      minPos: -6,
      maxPos: 14,
      title: `${CLEFS[item.clef].name}, нота`,
    });
  }

  function ask() {
    clearTimeout(advanceTimer);
    if (finished) return;
    if (o.count && result.total >= o.count) return finish();
    const prevClef = q?.item.clef;
    q = { item: nextItem(), startedAt: performance.now(), tries: 0, resolved: false };
    pickedStep = null;
    pickedOctave = null;
    clefTag.textContent = CLEFS[q.item.clef].name;
    if (prevClef && prevClef !== q.item.clef) {
      clefTag.classList.remove("is-flash");
      void clefTag.offsetWidth;
      clefTag.classList.add("is-flash");
    }
    renderNote("idle", true);
    pad.querySelectorAll(".is-wrong, .is-hint, .is-correct, .is-picked").forEach((b) => b.classList.remove("is-wrong", "is-hint", "is-correct", "is-picked"));
    pad.querySelectorAll(".kw").forEach((k) => markKey(pad, k.dataset.note, ""));
    pad.querySelectorAll(".kb").forEach((k) => markKey(pad, k.dataset.sharp, ""));
    resetAlt();
    if (o.reveal) {
      answerEl.innerHTML = `<b>${esc(fullName(q.item.id))}</b>`;
      answerEl.className = "sheet-answer is-shown";
      renderNote("gem", true);
      setTimeout(() => playNote(q.item.id, { duration: 1.4 }), 180);
    } else {
      answerEl.textContent = "это нота…";
      answerEl.className = "sheet-answer";
    }
    updateProgress();
  }

  function resetAlt() {
    pickedAlt = 0;
    pad.querySelectorAll(".alt-btn").forEach((b) => b.classList.toggle("is-picked", b.dataset.alt === "0"));
  }

  function updateProgress() {
    if (progressFill) progressFill.style.setProperty("--p", `${(result.total / o.count) * 100}%`);
    if (countEl) countEl.textContent = result.correct;
  }

  function resolveCorrect() {
    const { item } = q;
    const first = q.tries === 0;
    const ms = performance.now() - q.startedAt;
    q.resolved = true;
    if (first) {
      recordAnswer(item.clef, item.id, true, ms);
      result.correct += 1;
      result.streak += 1;
      result.streakMax = Math.max(result.streakMax, result.streak);
      if (o.bones) {
        addBones(o.bones);
        refreshBones(screen);
      }
    }
    result.total += 1;
    touchStreak();
    renderNote("correct");
    answerEl.innerHTML = `<b>${esc(fullName(item.id))}</b>`;
    answerEl.className = "sheet-answer is-correct";
    playNote(item.id, { duration: 1.3 });
    sfx("correct", { volume: 0.6 });
    if (first) {
      burstFrom(staffBox.querySelector(".note"), result.streak >= 5 ? 16 : 9);
      const line = praiseLine(result.streak);
      if (line.big) {
        say(vincentEl, result.streak >= 8 ? "jump" : "celebrate", line.text, { woof: "woof-double" });
        sfx("sparkle", { when: 0.15 });
      } else if (Math.random() < 0.45 || q.hinted) {
        say(vincentEl, "celebrate", line.text);
      }
      if (result.streak === 10) award("streak-10");
    } else {
      say(vincentEl, "teacher", "Вот так. Запоминаем и идём дальше.");
    }
    o.onAnswer?.({ item, correct: first });
    updateProgress();
    const delay = o.timeLimit ? 520 : first ? 900 : 1100;
    advanceTimer = setTimeout(ask, delay);
  }

  function resolveWrong(button) {
    const { item } = q;
    if (q.tries === 0) {
      recordAnswer(item.clef, item.id, false, performance.now() - q.startedAt);
      result.wrong += 1;
      result.mistakes.push(item);
      result.streak = 0;
    }
    q.tries += 1;
    q.hinted = true;
    touchStreak();
    if (button) {
      button.classList.remove("is-wrong");
      void button.offsetWidth;
      button.classList.add("is-wrong");
    }
    sfx("wrong", { volume: 0.8 });
    renderNote("wrong");
    answerEl.innerHTML = `Это <b>${esc(fullName(item.id))}</b>`;
    answerEl.className = "sheet-answer is-wrong";
    setTimeout(() => playNote(item.id, { duration: 1.2 }), 220);
    say(vincentEl, "thinking", `${wrongOpener()} ${hintLine(item.id, item.clef)}`);
    o.onAnswer?.({ item, correct: false });
    // подсказать правильную кнопку
    const p = toPitch(item.id);
    pad.querySelector(`.gem-btn[data-step="${p.step}"]`)?.classList.add("is-hint");
    pad.querySelector(`.oct-btn[data-octave="${p.octave}"]`)?.classList.add("is-hint");
    if (hasAcc) pad.querySelector(`.alt-btn[data-alt="${p.alt || 0}"]`)?.classList.add("is-hint");
    markKey(pad, item.id, "hint");
    if (o.autoAdvance) {
      q.resolved = true;
      result.total += 1;
      updateProgress();
      advanceTimer = setTimeout(ask, 1300);
    }
  }

  function check() {
    if (!q || q.resolved) return;
    const p = toPitch(q.item.id);
    const altOk = pickedAlt === (p.alt || 0);
    const altBtn = pad.querySelector(`.alt-btn[data-alt="${pickedAlt}"]`);
    if (o.answer === "octave") {
      if (pickedStep == null || pickedOctave == null) return;
      const ok = pickedStep === p.step && pickedOctave === p.octave && altOk;
      if (ok) {
        pad.querySelector(`.gem-btn[data-step="${pickedStep}"]`)?.classList.add("is-correct");
        pad.querySelector(`.oct-btn[data-octave="${pickedOctave}"]`)?.classList.add("is-correct");
        if (hasAcc) altBtn?.classList.add("is-correct");
        resolveCorrect();
      } else {
        const wrongBtn =
          pickedStep !== p.step
            ? pad.querySelector(`.gem-btn[data-step="${pickedStep}"]`)
            : !altOk
              ? altBtn
              : pad.querySelector(`.oct-btn[data-octave="${pickedOctave}"]`);
        pad.querySelectorAll(".is-picked").forEach((b) => b.classList.remove("is-picked"));
        resolveWrong(wrongBtn);
        pickedStep = null;
        pickedOctave = null;
        pickedAlt = 0;
        pad.querySelector('.alt-btn[data-alt="0"]')?.classList.add("is-picked");
      }
      return;
    }
    const ok = pickedStep === p.step && altOk;
    const btn = pad.querySelector(`.gem-btn[data-step="${pickedStep}"]`);
    if (ok) {
      btn?.classList.add("is-correct");
      if (hasAcc) altBtn?.classList.add("is-correct");
      resolveCorrect();
    } else {
      resolveWrong(pickedStep === p.step ? altBtn : btn);
      if (hasAcc) resetAlt();
    }
  }

  function onPadClick(e) {
    unlockAudio();
    const next = e.target.closest(".next-btn");
    if (next) {
      result.total += 1;
      sfx("whoosh", { volume: 0.5 });
      if (o.count && result.total >= o.count) return finish();
      return ask();
    }
    if (!q || q.resolved) return;
    const altB = e.target.closest(".alt-btn");
    if (altB) {
      pickedAlt = Number(altB.dataset.alt);
      pad.querySelectorAll(".alt-btn").forEach((b) => b.classList.toggle("is-picked", b === altB));
      sfx("click", { volume: 0.6 });
      if (o.answer === "octave") check();
      return;
    }
    const black = e.target.closest(".kb");
    if (black && hasAcc) {
      e.stopPropagation();
      if (Number(black.dataset.midi) === midi(q.item.id)) {
        markKey(pad, black.dataset.sharp, "correct");
        resolveCorrect();
      } else {
        playNote(Number(black.dataset.midi), { duration: 0.6, velocity: 0.5 });
        markKey(pad, black.dataset.sharp, "wrong");
        resolveWrong(null);
      }
      return;
    }
    const gem = e.target.closest(".gem-btn");
    if (gem) {
      pickedStep = Number(gem.dataset.step);
      if (o.answer === "octave") {
        pad.querySelectorAll(".gem-btn.is-picked").forEach((b) => b.classList.remove("is-picked"));
        gem.classList.add("is-picked");
        sfx("click", { volume: 0.6 });
      }
      return check();
    }
    const oct = e.target.closest(".oct-btn");
    if (oct) {
      pickedOctave = Number(oct.dataset.octave);
      pad.querySelectorAll(".oct-btn.is-picked").forEach((b) => b.classList.remove("is-picked"));
      oct.classList.add("is-picked");
      sfx("click", { volume: 0.6 });
      return check();
    }
    const key = e.target.closest(".kw");
    if (key) {
      const id = key.dataset.note;
      if (midi(id) === midi(q.item.id)) {
        markKey(pad, id, "correct");
        resolveCorrect();
      } else {
        playNote(id, { duration: 0.6, velocity: 0.5 });
        markKey(pad, id, "wrong");
        resolveWrong(null);
      }
    }
  }

  function onKey(e) {
    if (e.target.closest("input, textarea")) return;
    if (o.reveal && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      pad.querySelector(".next-btn")?.click();
      return;
    }
    if (hasAcc && o.answer !== "piano") {
      const alt = e.key === "-" ? -1 : e.key === "0" ? 0 : e.key === "=" || e.key === "+" || e.key === "#" ? 1 : null;
      if (alt != null) {
        pad.querySelector(`.alt-btn[data-alt="${alt}"]`)?.click();
        return;
      }
    }
    let step = null;
    if (/^[1-7]$/.test(e.key)) step = Number(e.key) - 1;
    else if (e.key.toLowerCase() in LETTER_KEYS && !e.metaKey && !e.ctrlKey) step = LETTER_KEYS[e.key.toLowerCase()];
    if (step != null && o.answer !== "piano") {
      pad.querySelector(`.gem-btn[data-step="${step}"]`)?.click();
    }
  }

  function onListen() {
    unlockAudio();
    if (q) playNote(q.item.id, { duration: 1.5 });
  }

  function onStaffTap(e) {
    if (e.target.closest(".note") && q && (q.resolved || o.reveal || q.tries > 0)) playNote(q.item.id, { duration: 1.2 });
  }

  // таймер спринта
  let endsAt = 0;
  let lastSecond = null;
  function tick() {
    const left = Math.max(0, endsAt - performance.now());
    const sec = Math.ceil(left / 1000);
    const timer = screen.querySelector(".timer");
    timer.style.setProperty("--t", (left / (o.timeLimit * 1000)).toFixed(4));
    if (sec !== lastSecond) {
      screen.querySelector("[data-time]").textContent = sec;
      if (sec <= 5 && sec > 0) {
        sfx("tick");
        timer.classList.add("is-hurry");
      }
      lastSecond = sec;
    }
    if (left <= 0) return finish();
    tickTimer = requestAnimationFrame(tick);
  }

  function finish() {
    if (finished) return;
    finished = true;
    clearTimeout(advanceTimer);
    cancelAnimationFrame(tickTimer);
    addMinutes((performance.now() - result.startedAt) / 60000);
    o.onFinish?.({ ...result, ms: performance.now() - result.startedAt });
  }

  pad.addEventListener("click", onPadClick);
  screen.querySelector(".listen-btn").addEventListener("click", onListen);
  staffBox.addEventListener("click", onStaffTap);
  window.addEventListener("keydown", onKey);

  sfx("whoosh", { volume: 0.5 });
  ask();
  if (timed) {
    endsAt = performance.now() + o.timeLimit * 1000;
    tickTimer = requestAnimationFrame(tick);
  }

  return {
    destroy() {
      if (!finished) addMinutes((performance.now() - result.startedAt) / 60000);
      finished = true;
      clearTimeout(advanceTimer);
      cancelAnimationFrame(tickTimer);
      window.removeEventListener("keydown", onKey);
    },
    result,
  };
}

export { reduceMotion, idOf, fromDiatonic };
