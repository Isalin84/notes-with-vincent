// SVG-рендерер нотного стана на глифах Bravura.
// Единицы: S — расстояние между линейками (staff space) в единицах viewBox.

import { GLYPHS } from "./glyphs.js";
import { CLEFS, staffPos, toPitch, idOf, NAMES, diatonic } from "./notes.js";

export const S = 20;
const K = S / 250; // шрифтовые единицы Bravura → viewBox
const LINE_W = 0.13 * S;
const STEM_W = 0.12 * S;
const LEDGER_W = 0.16 * S;

const HEADS = { whole: "noteheadWhole", half: "noteheadHalf", quarter: "noteheadBlack", eighth: "noteheadBlack", sixteenth: "noteheadBlack" };
const FLAGS = { eighth: ["flag8thUp", "flag8thDown"], sixteenth: ["flag16thUp", "flag16thDown"] };

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function glyph(name, x, y, cls = "", scale = 1) {
  const g = GLYPHS[name];
  return `<path${cls ? ` class="${cls}"` : ""} d="${g.d}" transform="translate(${r(x)} ${r(y)}) scale(${r(K * scale, 4)})"/>`;
}

export function glyphWidth(name, scale = 1) {
  return GLYPHS[name].w * K * scale;
}

function r(v, digits = 2) {
  return Number(v.toFixed(digits));
}

// Геометрия одиночного стана. minPos/maxPos — какой диапазон позиций должен поместиться.
export function geometry({ minPos = -7, maxPos = 15, pad = 0.6 } = {}) {
  const top = pad * S;
  const y = (pos) => top + ((maxPos - pos) * S) / 2;
  const height = top * 2 + ((maxPos - minPos) * S) / 2;
  return { y, height, minPos, maxPos };
}

// Группа одной ноты, центр головки в (cx, cy). pos — позиция относительно своего стана.
// note: { id, state?, duration?, label?, gem?, extraClass? }
export function noteGroup(note, cx, cy, pos, { labelDy = null } = {}) {
  const duration = note.duration || "whole";
  const head = HEADS[duration];
  const w = glyphWidth(head);
  const parts = [];

  // Добавочные линейки
  const ledgerHalf = w / 2 + 0.42 * S;
  const ledgers = [];
  for (let p = -2; p >= pos; p -= 2) ledgers.push(p);
  for (let p = 10; p <= pos; p += 2) ledgers.push(p);
  for (const p of ledgers) {
    const dy = ((pos - p) * S) / 2;
    parts.push(`<rect class="ledger" x="${r(-ledgerHalf)}" y="${r(dy - LEDGER_W / 2)}" width="${r(ledgerHalf * 2)}" height="${r(LEDGER_W)}" rx="${r(LEDGER_W / 2)}"/>`);
  }

  const body = [];
  body.push(glyph(head, -w / 2, 0, "head"));
  // Знак альтерации слева от головки: ♯ или ♭ (на той же линейке / в том же промежутке).
  const alt = note.id ? toPitch(note.id).alt || 0 : 0;
  if (alt) {
    const acc = alt > 0 ? "accidentalSharp" : "accidentalFlat";
    const leftEdge = ledgers.length ? -ledgerHalf : -w / 2;
    body.push(glyph(acc, leftEdge - glyphWidth(acc) - 0.22 * S, 0, "accidental"));
  }
  if (duration !== "whole") {
    const up = pos < 4;
    const len = Math.max(3.5 * S, (Math.abs(4 - pos) * S) / 2);
    if (up) {
      const x = w / 2 - STEM_W / 2 - 0.02 * S;
      body.push(`<rect class="stem" x="${r(x - STEM_W / 2)}" y="${r(-len)}" width="${r(STEM_W)}" height="${r(len - 0.17 * S)}"/>`);
      if (FLAGS[duration]) body.push(glyph(FLAGS[duration][0], x - STEM_W / 2, -len, "flag"));
    } else {
      const x = -w / 2 + STEM_W / 2 + 0.02 * S;
      body.push(`<rect class="stem" x="${r(x - STEM_W / 2)}" y="${r(0.17 * S)}" width="${r(STEM_W)}" height="${r(len - 0.17 * S)}"/>`);
      if (FLAGS[duration]) body.push(glyph(FLAGS[duration][1], x - STEM_W / 2, len, "flag"));
    }
  }
  // Невидимая «мишень» для нажатия пальцем
  body.push(`<rect class="hit" x="${r(-1.6 * S)}" y="${r(-1.6 * S)}" width="${r(3.2 * S)}" height="${r(3.2 * S)}" fill="transparent"/>`);

  let label = "";
  if (note.label) {
    const ly = labelDy ?? 2.6 * S;
    label = `<text class="note-label" x="0" y="${r(ly)}" text-anchor="middle">${esc(note.label)}</text>`;
  }

  const step = note.id ? toPitch(note.id).step : 0;
  const cls = ["note", `n-${note.state || "idle"}`, note.extraClass || ""].join(" ").trim();
  const id = note.id ? ` data-note="${note.id}"` : "";
  const key = note.key != null ? ` data-key="${esc(note.key)}"` : "";
  return `<g class="${cls}"${id}${key} transform="translate(${r(cx)} ${r(cy)})" style="--gem: var(--gem-${step})"><g class="ledgers">${parts.join("")}</g><g class="note-body">${body.join("")}</g>${label}</g>`;
}

function staffLines(x0, x1, y) {
  let out = "";
  for (let p = 0; p <= 8; p += 2) {
    out += `<rect class="staff-line" x="${r(x0)}" y="${r(y(p) - LINE_W / 2)}" width="${r(x1 - x0)}" height="${r(LINE_W)}"/>`;
  }
  return out;
}

function clefGlyph(clef, x, y) {
  return clef === "treble" ? glyph("gClef", x, y(2), "clef") : glyph("fClef", x, y(6), "clef");
}

export const CLEF_AREA = 4.4 * S;

// Одиночный стан.
// opts: { clef, notes: [{ id, state, label, duration, x (0..1 доля зоны нот) }], width, showClef,
//         minPos, maxPos, labelsUnder: true — подписи у нижнего края, className, title }
export function staffSvg(opts) {
  const { clef = "treble", notes = [], width = 420, showClef = true, className = "", title = "", labelsUnder = true } = opts;
  const g = geometry(opts);
  const x0 = 0;
  const areaStart = showClef ? CLEF_AREA : 0.8 * S;
  const areaEnd = width - 0.8 * S;
  const n = notes.length;
  const labelY = g.y(g.minPos + 0.6);

  const noteMarkup = notes
    .map((note, i) => {
      const frac = note.x ?? (n === 1 ? 0.5 : (i + 0.5) / n);
      const cx = areaStart + (areaEnd - areaStart) * frac;
      const pos = staffPos(note.id, note.clef || clef);
      const cy = g.y(pos);
      return noteGroup(note, cx, cy, pos, { labelDy: labelsUnder ? labelY - cy : null });
    })
    .join("");

  return `<svg class="staff ${className}" viewBox="0 0 ${width} ${r(g.height)}" role="img" aria-label="${esc(title || CLEFS[clef].name)}" xmlns="http://www.w3.org/2000/svg">
<g class="staff-lines">${staffLines(x0, width, g.y)}</g>
${showClef ? `<g class="clef-g">${clefGlyph(clef, 0.7 * S, g.y)}</g>` : ""}
<g class="notes">${noteMarkup}</g>
</svg>`;
}

// Большой нотный стан (скрипичный + басовый, с фигурной скобкой).
// Ноты от C4 и выше — в скрипичном, ниже — в басовом (если не указан note.clef).
export function grandStaffSvg({ notes = [], width = 560, className = "", title = "Большой нотный стан" } = {}) {
  const topPad = 7 * S; // место для трёх добавочных линеек сверху
  const yT = (pos) => topPad + ((8 - pos) * S) / 2;
  const gap = 4.5 * S;
  const bassTop = yT(0) + gap;
  const yB = (pos) => bassTop + ((8 - pos) * S) / 2;
  const height = yB(0) + 6 * S;
  const left = 1.6 * S;
  const areaStart = left + CLEF_AREA;
  const areaEnd = width - 0.8 * S;
  const n = notes.length;

  const noteMarkup = notes
    .map((note, i) => {
      const clef = note.clef || (diatonic(note.id) >= diatonic("C4") ? "treble" : "bass");
      const frac = note.x ?? (n === 1 ? 0.5 : (i + 0.5) / n);
      const cx = areaStart + (areaEnd - areaStart) * frac;
      const pos = staffPos(note.id, clef);
      const cy = clef === "treble" ? yT(pos) : yB(pos);
      const labelDy = note.label ? (clef === "treble" ? yT(-7) - cy : yB(-5) - cy) : null;
      return noteGroup(note, cx, cy, pos, { labelDy });
    })
    .join("");

  const braceH = yB(0) - yT(8);
  const brace = `<path class="clef" d="${GLYPHS.brace.d}" transform="translate(${r(0.2 * S)} ${r(yB(0))}) scale(${r((K * braceH) / (4 * S), 4)} ${r((braceH / 1000) * 1, 4)})"/>`;

  return `<svg class="staff grand ${className}" viewBox="0 0 ${width} ${r(height)}" role="img" aria-label="${esc(title)}" xmlns="http://www.w3.org/2000/svg">
${brace}
<rect class="staff-line" x="${r(left - LINE_W / 2)}" y="${r(yT(8))}" width="${r(LINE_W * 1.4)}" height="${r(braceH)}"/>
<g class="staff-lines">${staffLines(left, width, yT)}${staffLines(left, width, yB)}</g>
<g class="clef-g">${clefGlyph("treble", left + 0.5 * S, yT)}${clefGlyph("bass", left + 0.5 * S, yB)}</g>
<g class="notes">${noteMarkup}</g>
</svg>`;
}

// Готовая подпись ноты «Соль» по id.
export function shortLabel(id) {
  const p = toPitch(id);
  return `${NAMES[p.step]}${p.alt > 0 ? "♯" : p.alt < 0 ? "♭" : ""}`;
}

export { idOf };
