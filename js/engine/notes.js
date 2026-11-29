// Модель нот: высота = { step: 0..6 (До..Си), octave: научная нумерация, C4 = до первой октавы }.
// Только натуральные ноты (белые клавиши) — так устроено исходное приложение «Изучение нот».

export const LETTERS = ["C", "D", "E", "F", "G", "A", "B"];
export const NAMES = ["До", "Ре", "Ми", "Фа", "Соль", "Ля", "Си"];
export const NAMES_UPPER = NAMES.map((n) => n.toUpperCase());
const SEMITONES = [0, 2, 4, 5, 7, 9, 11];

// Русская система октав. Ключ — научный номер октавы.
export const OCTAVES = {
  0: { name: "субконтроктава", of: "субконтроктавы", short: "субконтр" },
  1: { name: "контроктава", of: "контроктавы", short: "контр" },
  2: { name: "большая октава", of: "большой октавы", short: "большая" },
  3: { name: "малая октава", of: "малой октавы", short: "малая" },
  4: { name: "первая октава", of: "первой октавы", short: "первая" },
  5: { name: "вторая октава", of: "второй октавы", short: "вторая" },
  6: { name: "третья октава", of: "третьей октавы", short: "третья" },
  7: { name: "четвёртая октава", of: "четвёртой октавы", short: "четвёртая" },
  8: { name: "пятая октава", of: "пятой октавы", short: "пятая" },
};

// Нижняя линейка стана для каждого ключа (диатонический индекс).
export const CLEFS = {
  treble: { id: "treble", name: "Скрипичный ключ", short: "Скрипичный", bottom: 4 * 7 + 2, anchor: "G4", anchorPos: 2 },
  bass: { id: "bass", name: "Басовый ключ", short: "Басовый", bottom: 2 * 7 + 4, anchor: "F3", anchorPos: 6 },
};

// Диапазоны тренажёра: до трёх добавочных линеек сверху и снизу.
export const RANGES = {
  treble: ["A3", "C6"],
  bass: ["C2", "E4"],
};

export function parse(id) {
  const m = /^([A-G])(\d)$/.exec(id);
  if (!m) throw new Error(`Bad note id: ${id}`);
  return { step: LETTERS.indexOf(m[1]), octave: Number(m[2]) };
}

export function idOf(p) {
  return `${LETTERS[p.step]}${p.octave}`;
}

export function toPitch(x) {
  return typeof x === "string" ? parse(x) : x;
}

export function diatonic(p) {
  p = toPitch(p);
  return p.octave * 7 + p.step;
}

export function fromDiatonic(d) {
  return { step: ((d % 7) + 7) % 7, octave: Math.floor(d / 7) };
}

export function midi(p) {
  p = toPitch(p);
  return 12 * (p.octave + 1) + SEMITONES[p.step];
}

export function nameOf(p) {
  return NAMES[toPitch(p).step];
}

// «Ми малой октавы»
export function fullName(p) {
  p = toPitch(p);
  return `${NAMES[p.step]} ${OCTAVES[p.octave].of}`;
}

// Позиция на стане: 0 — нижняя линейка, 1 — первый промежуток, 8 — верхняя линейка.
// Чётные — на линейке, нечётные — между линейками.
export function staffPos(p, clef) {
  return diatonic(p) - CLEFS[clef].bottom;
}

export function onLine(p, clef) {
  return staffPos(p, clef) % 2 === 0;
}

// Описание места ноты словами, для подсказок.
export function placeText(p, clef) {
  const pos = staffPos(p, clef);
  const lineWords = ["первой", "второй", "третьей", "четвёртой", "пятой"];
  if (pos >= 0 && pos <= 8) {
    if (pos % 2 === 0) return `на ${lineWords[pos / 2]} линейке`;
    const gaps = ["первом", "втором", "третьем", "четвёртом"];
    return `в ${gaps[(pos - 1) / 2]} промежутке`;
  }
  if (pos === -1) return "под станом, сразу под первой линейкой";
  if (pos === 9) return "над станом, сразу над пятой линейкой";
  const ledgerWords = ["", "первой", "второй", "третьей", "четвёртой"];
  if (pos < 0) {
    const n = Math.floor(-pos / 2);
    return pos % 2 === 0 ? `на ${ledgerWords[n]} добавочной линейке снизу` : `под ${ledgerWords[n]} добавочной линейкой снизу`;
  }
  const n = Math.floor((pos - 8) / 2);
  return pos % 2 === 0 ? `на ${ledgerWords[n]} добавочной линейке сверху` : `над ${ledgerWords[n]} добавочной линейкой сверху`;
}

// Ноты подряд (только белые клавиши), включительно.
export function range(from, to) {
  const a = diatonic(from);
  const b = diatonic(to);
  const out = [];
  for (let d = Math.min(a, b); d <= Math.max(a, b); d += 1) out.push(idOf(fromDiatonic(d)));
  return out;
}

export function rangeFor(clef) {
  return range(...RANGES[clef]);
}

export function octaveOf(id) {
  return parse(id).octave;
}

// Цепочка шагов от опорной ноты ключа к нужной: ["Соль", "Ля", "Си"].
export function stepsFromAnchor(id, clef) {
  const anchor = CLEFS[clef].anchor;
  const a = diatonic(anchor);
  const b = diatonic(id);
  const dir = b >= a ? 1 : -1;
  const chain = [];
  for (let d = a; dir > 0 ? d <= b : d >= b; d += dir) chain.push(NAMES[fromDiatonic(d).step]);
  return { anchor, chain, dir };
}

export function shuffle(list) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Цвета нот-«самоцветов»: До рубин … Си аметист. Используются и в CSS (--gem-0…6).
export const GEMS = ["#E8584E", "#F28C3A", "#F2C94C", "#45B97C", "#38B2D8", "#4F72E3", "#9C6BE3"];
