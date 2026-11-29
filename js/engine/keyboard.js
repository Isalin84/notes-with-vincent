// Клавиатура рояля (HTML). Белые клавиши — data-note="C4", чёрные — data-midi.

import { range, toPitch, NAMES, OCTAVES, midi } from "./notes.js";

const HAS_BLACK = [true, true, false, true, true, true, false]; // справа от C D _ F G A _

// opts: { from, to, labels: "none" | "names" | "c", bands: true, className, playableBlack: false }
export function keyboardHtml({ from = "C4", to = "B4", labels = "none", bands = false, className = "", playableBlack = false } = {}) {
  const ids = range(from, to);
  const keys = ids
    .map((id, i) => {
      const p = toPitch(id);
      const isLast = i === ids.length - 1;
      let label = "";
      if (labels === "names" || (labels === "c" && p.step === 0)) label = `<span class="kw-label">${NAMES[p.step]}${labels === "c" ? `<small>${p.octave}</small>` : ""}</span>`;
      const black =
        HAS_BLACK[p.step] && !isLast
          ? `<span class="kb${playableBlack ? " is-playable" : ""}" data-midi="${midi(id) + 1}" aria-hidden="true"></span>`
          : "";
      return `<button type="button" class="kw oct-${p.octave}${p.step === 0 ? " is-c" : ""}" data-note="${id}" aria-label="${NAMES[p.step]} ${OCTAVES[p.octave].of}">${label}${black}</button>`;
    })
    .join("");

  let bandRow = "";
  if (bands) {
    const groups = [];
    for (const id of ids) {
      const o = toPitch(id).octave;
      const last = groups[groups.length - 1];
      if (last && last.octave === o) last.count += 1;
      else groups.push({ octave: o, count: 1 });
    }
    bandRow = `<div class="kbd-bands">${groups
      .map((g) => {
        // Полное имя прячет слово «октава», когда плашке тесно (container query в styles.css).
        const { name, short } = OCTAVES[g.octave];
        const splittable = name.startsWith(`${short} `);
        const text = g.count < 3 ? short : splittable ? `${short}<span class="kbd-band-rest">${name.slice(short.length)}</span>` : name;
        return `<div class="kbd-band oct-${g.octave}" style="flex:${g.count}"><span>${text}</span></div>`;
      })
      .join("")}</div>`;
  }

  return `<div class="kbd-wrap ${className}">${bandRow}<div class="kbd" style="--white-count:${ids.length}">${keys}</div></div>`;
}

// Подсветить клавишу: state = "correct" | "wrong" | "hint" | "lit" | "" (снять).
export function markKey(root, id, state) {
  const key = root.querySelector(`.kw[data-note="${id}"]`);
  if (!key) return;
  key.classList.remove("is-correct", "is-wrong", "is-hint", "is-lit");
  if (state) {
    void key.offsetWidth;
    key.classList.add(`is-${state}`);
  }
}
