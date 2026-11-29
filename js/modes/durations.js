// Режим «Длительности нот»: пять карточек (нота + пауза), счёт под метроном и «нотное дерево».

const BPM = 72;
const BEAT = 60 / BPM; // секунд на долю
const BEATS = 4;
const BAR = BEAT * BEATS;
const LEAD = 0.08; // запас до первого звука, с
const LOOKAHEAD = 0.12; // планируем звуки на столько вперёд, с
const COUNT_WORDS = ["раз", "два", "три", "четыре"];

const DURS = [
  {
    id: "whole", name: "Целая", count: "4 счёта", per: 1, rest: "restWhole",
    analogy: "Целая тянется все четыре счёта, как мой долгий сон после прогулки.",
    say: "**Целая**: одна нота на весь такт. Считаем **раз, два, три, четыре**, а звук всё тянется.",
  },
  {
    id: "half", name: "Половинная", count: "2 счёта", per: 2, rest: "restHalf",
    analogy: "Половинная звучит два счёта, как два больших шага к миске.",
    say: "**Половинная**: две в такте. Одна на «раз, два», вторая на «три, четыре».",
  },
  {
    id: "quarter", name: "Четверть", count: "1 счёт", per: 4, rest: "restQuarter",
    analogy: "Четверть длится один счёт, как один шаг. Так мы шагаем ровно: топ, топ, топ, топ.",
    say: "**Четверть**: один счёт, один шаг. Четыре четверти ровно заполняют такт.",
  },
  {
    id: "eighth", name: "Восьмая", count: "полсчёта", per: 8, rest: "rest8th",
    analogy: "Восьмая вдвое быстрее шага. Хвост виляет: раз-и, два-и, три-и, четыре-и.",
    say: "**Восьмая**: полсчёта. На каждый счёт приходятся две, «раз-и, два-и».",
  },
  {
    id: "sixteenth", name: "Шестнадцатая", count: "четверть счёта", per: 16, rest: "rest16th",
    analogy: "Шестнадцатая совсем быстрая, как мой хвост, когда приходит гость.",
    say: "**Шестнадцатая**: четверть счёта. На один счёт их четыре, получается дробь!",
  },
];

const INTRO =
  "Привет, {name}! **Длительность** показывает, сколько звучит нота. Считаем вслух: **раз-и, два-и, три-и, четыре-и**. В такте на четыре четверти помещается четыре счёта. Нажми карточку, и я постучу в метроном.";

export function mount(root, ctx) {
  ctx.ui.loadCss("durations");
  const { staff, vincent, audio, ui, state } = ctx;
  const { glyph, geometry, staffSvg, noteGroup, S } = staff;

  // ——— разметка ———
  const REST_GEO = geometry({ minPos: -1, maxPos: 11 });

  function restSvg(d) {
    const W = 64;
    const lw = 0.13 * S;
    let lines = "";
    for (let p = 0; p <= 8; p += 2) {
      lines += `<rect class="staff-line" x="0" y="${(REST_GEO.y(p) - lw / 2).toFixed(2)}" width="${W}" height="${lw.toFixed(2)}"/>`;
    }
    // origin глифа: целая и половинная висят/стоят на линейке, остальные по центру
    const pos = d.rest === "restWhole" ? 6 : 4;
    const x = W / 2 - 0.5 * S * (d.rest === "rest16th" ? 0.64 : d.rest === "rest8th" ? 0.5 : 0.56);
    return `<svg class="staff dur-rest-svg" viewBox="0 0 ${W} ${REST_GEO.height.toFixed(2)}" role="img" aria-label="Пауза: ${d.name.toLowerCase()}">${lines}${glyph(d.rest, x, REST_GEO.y(pos))}</svg>`;
  }

  function noteStaff(d) {
    return staffSvg({
      clef: "treble", showClef: false, width: 104, minPos: -1, maxPos: 11, className: "dur-note-svg",
      title: `Нота: ${d.name.toLowerCase()}`,
      notes: [{ id: "G4", duration: d.id, state: "gem" }],
    });
  }

  function symbol(durId) {
    const box = durId === "whole" ? "-22 -14 44 28" : "-22 -82 44 104";
    return `<svg class="staff tree-sym tree-sym--${durId}" viewBox="${box}" aria-hidden="true">${noteGroup({ id: "G4", duration: durId }, 0, 0, 0)}</svg>`;
  }

  function beatStrip() {
    return `<span class="dur-beats" aria-hidden="true"><span class="dur-fill"></span>${COUNT_WORDS.map(
      (w, i) => `<span class="dur-beat" data-beat="${i}"><b>${i + 1}</b><i>${w}</i></span>`
    ).join("")}</span>`;
  }

  const cards = DURS.map(
    (d) => `<button class="dur-card" type="button" data-dur="${d.id}" aria-pressed="false">
  <span class="dur-sheet">
    <span class="dur-sheet-col">${noteStaff(d)}<span class="dur-cap">нота</span></span>
    <span class="dur-sheet-col dur-sheet-col--rest">${restSvg(d)}<span class="dur-cap">пауза</span></span>
  </span>
  <span class="dur-info">
    <span class="dur-head"><span class="dur-name">${d.name}</span><span class="dur-count">${d.count}</span><span class="dur-heard" hidden>Прослушано</span></span>
    <span class="dur-analogy">${d.analogy}</span>
    ${beatStrip()}
    <span class="dur-play"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="ic-play" d="M8 5.5v13l11-6.5z" fill="currentColor"/><path class="ic-stop" d="M7 7h10v10H7z" fill="currentColor"/></svg><span class="dur-play-text">Послушать</span></span>
  </span>
</button>`
  ).join("");

  const treeRows = DURS.map(
    (d) => `<button class="tree-row tree-row--${d.id}" type="button" data-dur="${d.id}" aria-pressed="false" aria-label="${d.name}: ${d.per} в такте, послушать ряд">
  <span class="tree-name">${d.name}<small>${d.per}</small></span>
  <span class="tree-cells" style="--n:${d.per}">${Array.from({ length: d.per }, () => `<span class="tree-cell">${symbol(d.id)}</span>`).join("")}</span>
</button>`
  ).join("");

  root.innerHTML = `<section class="screen dur">
  ${ui.topBar({ title: "Длительности нот", back: "#/" })}
  <div class="dur-layout">
    <aside class="dur-side">
      ${vincent.vincentHtml({ pose: "metronome", text: INTRO, size: "dock" })}
      <p class="dur-progress" aria-live="polite"></p>
    </aside>
    <div class="dur-main">
      <div class="dur-cards">${cards}</div>
      <section class="dur-tree panel" aria-labelledby="dur-tree-title">
        <h2 id="dur-tree-title" class="dur-tree-title">Нотное дерево</h2>
        <p class="dur-tree-lead">Каждый ряд целиком равен одной целой. Нажми на ряд и послушай, как он заполняет такт.</p>
        <div class="dur-tree-rows">${treeRows}</div>
      </section>
    </div>
  </div>
</section>`;

  const host = root.querySelector(".vincent");
  const progressEl = root.querySelector(".dur-progress");

  // ——— прослушанные ———
  function heardList() {
    const h = state.getState().heardDurations;
    return Array.isArray(h) ? h : [];
  }

  function renderHeard() {
    const heard = heardList();
    DURS.forEach((d) => {
      const on = heard.includes(d.id);
      const card = root.querySelector(`.dur-card[data-dur="${d.id}"]`);
      card.classList.toggle("is-heard", on);
      card.querySelector(".dur-heard").hidden = !on;
    });
    const n = DURS.filter((d) => heard.includes(d.id)).length;
    progressEl.textContent = n >= DURS.length ? "Прослушано все пять длительностей. Вот это слух!" : `Прослушано ${n} из ${DURS.length}`;
  }

  function markHeard(id) {
    if (!heardList().includes(id)) {
      state.update((s) => {
        s.heardDurations = [...(Array.isArray(s.heardDurations) ? s.heardDurations : []), id];
      });
    }
    renderHeard();
    if (DURS.every((d) => heardList().includes(d.id))) ctx.ui.award("rhythm");
  }

  // ——— воспроизведение ———
  let current = null; // { key, el, kind, timers:Set, pump, end }

  function stop() {
    if (!current) return;
    const cur = current;
    current = null;
    clearTimeout(cur.pump);
    clearTimeout(cur.end);
    cur.timers.forEach(clearTimeout);
    cur.timers.clear();
    cur.el.classList.remove("is-playing");
    cur.el.setAttribute("aria-pressed", "false");
    cur.el.querySelectorAll(".is-on, .is-now, .is-done, .is-hit, .is-run").forEach((n) => n.classList.remove("is-on", "is-now", "is-done", "is-hit", "is-run"));
    const label = cur.el.querySelector(".dur-play-text");
    if (label) label.textContent = "Послушать";
  }

  function play(kind, d, el) {
    const key = `${kind}:${d.id}`;
    const same = current && current.key === key;
    stop();
    if (same) return;
    audio.unlockAudio();

    const pitch = kind === "card" ? "G4" : "C5";
    const step = BEATS / d.per; // длина одной ноты в долях
    const events = [];
    for (let b = 0; b < BEATS; b += 1) events.push({ t: b * BEAT, type: "beat", i: b });
    for (let k = 0; k < d.per; k += 1) events.push({ t: k * step * BEAT, type: "note", i: k });
    events.sort((a, b) => a.t - b.t || (a.type === "beat" ? -1 : 1));

    const cur = { key, el, timers: new Set(), pump: 0, end: 0 };
    current = cur;
    el.classList.add("is-playing");
    el.setAttribute("aria-pressed", "true");
    const label = el.querySelector(".dur-play-text");
    if (label) label.textContent = "Стоп";

    const beatEls = el.querySelectorAll(".dur-beat");
    const noteEls = kind === "card" ? el.querySelectorAll(".dur-note-svg .note") : el.querySelectorAll(".tree-cell");
    const fill = el.querySelector(".dur-fill");

    const later = (fn, ms) => {
      const id = setTimeout(() => {
        cur.timers.delete(id);
        if (current === cur) fn();
      }, Math.max(0, ms));
      cur.timers.add(id);
    };

    const started = performance.now() / 1000 + LEAD;
    let idx = 0;

    function fire(ev, when) {
      if (ev.type === "beat") {
        audio.sfx("tick", { when, volume: ev.i === 0 ? 1 : 0.65 });
        later(() => beatEls.forEach((b, i) => b.classList.toggle("is-on", i === ev.i)), when * 1000);
      } else {
        audio.playNote(pitch, { duration: step * BEAT * 0.93, velocity: ev.i === 0 ? 0.85 : 0.7, when });
        later(() => {
          if (kind === "card") {
            const n = noteEls[0];
            n.classList.remove("is-hit");
            void n.getBoundingClientRect();
            n.classList.add("is-hit");
          } else {
            noteEls.forEach((c, i) => {
              c.classList.toggle("is-now", i === ev.i);
              c.classList.toggle("is-done", i < ev.i);
            });
          }
        }, when * 1000);
      }
    }

    function pump() {
      const now = performance.now() / 1000;
      while (idx < events.length && started + events[idx].t < now + LOOKAHEAD) {
        fire(events[idx], Math.max(0, started + events[idx].t - now));
        idx += 1;
      }
      if (idx < events.length) cur.pump = setTimeout(pump, 25);
    }
    pump();

    later(() => fill && fill.classList.add("is-run"), LEAD * 1000);
    cur.end = setTimeout(() => {
      if (current === cur) stop();
    }, (LEAD + BAR + 0.35) * 1000);

    markHeard(d.id);
    if (kind === "card") vincent.say(host, "metronome", d.say);
  }

  const onClick = (e) => {
    const card = e.target.closest(".dur-card");
    const row = e.target.closest(".tree-row");
    const el = card || row;
    if (!el || !root.contains(el)) return;
    const d = DURS.find((x) => x.id === el.dataset.dur);
    play(card ? "card" : "tree", d, el);
  };
  root.addEventListener("click", onClick);

  renderHeard();

  return () => {
    root.removeEventListener("click", onClick);
    stop();
  };
}
