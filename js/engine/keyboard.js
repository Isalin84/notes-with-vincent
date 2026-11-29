// Клавиатура рояля (HTML). Белые клавиши — data-note="C4", чёрные — data-midi (и data-sharp/data-flat с двумя именами).

import { range, toPitch, NAMES, OCTAVES, midi, idOf, fullName } from "./notes.js";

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
          ? blackKey(p, playableBlack)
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

function blackKey(p, playable) {
  const sharp = idOf({ ...p, alt: 1 });
  const nextStep = (p.step + 1) % 7;
  const flat = idOf({ step: nextStep, alt: -1, octave: nextStep === 0 ? p.octave + 1 : p.octave });
  const attrs = `data-midi="${midi(sharp)}" data-sharp="${sharp}" data-flat="${flat}"`;
  return playable
    ? `<span class="kb is-playable" ${attrs} role="button" tabindex="-1" aria-label="${fullName(sharp)}, оно же ${fullName(flat)}"></span>`
    : `<span class="kb" ${attrs} aria-hidden="true"></span>`;
}

// Подсветить клавишу: state = "correct" | "wrong" | "hint" | "lit" | "" (снять).
// id белой клавиши — "C4", чёрной — любое из двух имён ("F#4" или "Gb4").
export function markKey(root, id, state) {
  const p = toPitch(id);
  const key = p.alt ? root.querySelector(`.kb[data-midi="${midi(p)}"]`) : root.querySelector(`.kw[data-note="${id}"]`);
  if (!key) return;
  key.classList.remove("is-correct", "is-wrong", "is-hint", "is-lit");
  if (state) {
    void key.offsetWidth;
    key.classList.add(`is-${state}`);
  }
}
