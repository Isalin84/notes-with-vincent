// Проверка модели нот и данных уроков. Запуск: node tools/check-data.mjs
import { staffPos, fullName, parse, range, rangeFor, diatonic, midi, stepsFromAnchor, placeText, enharmonic, withAccidentals, idOf } from "../js/engine/notes.js";
import { LESSONS, poolItems } from "../js/data/lessons.js";
import { STICKERS } from "../js/data/rewards.js";
import { POSES } from "../js/data/poses.js";

let errors = 0;
const fail = (msg) => {
  errors += 1;
  console.error("✗", msg);
};
const eq = (a, b, msg) => (a === b ? null : fail(`${msg}: ожидалось ${b}, получено ${a}`));

// Модель нот: опорные точки
eq(staffPos("E4", "treble"), 0, "Ми первой — нижняя линейка скрипичного");
eq(staffPos("G4", "treble"), 2, "Соль первой — вторая линейка");
eq(staffPos("B4", "treble"), 4, "Си первой — средняя линейка");
eq(staffPos("F5", "treble"), 8, "Фа второй — верхняя линейка");
eq(staffPos("C4", "treble"), -2, "До первой — первая добавочная снизу");
eq(staffPos("A5", "treble"), 10, "Ля второй — первая добавочная сверху");
eq(staffPos("G2", "bass"), 0, "Соль большой — нижняя линейка басового");
eq(staffPos("F3", "bass"), 6, "Фа малой — четвёртая линейка");
eq(staffPos("A3", "bass"), 8, "Ля малой — верхняя линейка басового");
eq(staffPos("C4", "bass"), 10, "До первой — первая добавочная сверху в басовом");
eq(staffPos("C2", "bass"), -4, "До большой — вторая добавочная снизу");
eq(midi("C4"), 60, "MIDI До первой");
eq(midi("A4"), 69, "MIDI Ля первой");
eq(fullName("E3"), "Ми малой октавы", "Название ноты");
eq(range("C4", "B4").length, 7, "Октава из 7 нот");
eq(placeText("G4", "treble"), "на второй линейке", "Место Соль");
eq(placeText("C4", "treble"), "на первой добавочной линейке снизу", "Место До первой");
eq(stepsFromAnchor("B4", "treble").chain.join(","), "Соль,Ля,Си", "Шаги от Соль к Си");

// Диезы и бемоли
eq(midi("C#4"), 61, "MIDI До диез первой");
eq(midi("Db4"), 61, "MIDI Ре бемоль первой");
eq(midi("Bb3"), 58, "MIDI Си бемоль малой");
eq(staffPos("F#4", "treble"), staffPos("F4", "treble"), "Знак не двигает ноту на стане");
eq(fullName("F#3"), "Фа диез малой октавы", "Имя с диезом");
eq(fullName("Eb5"), "Ми бемоль второй октавы", "Имя с бемолем");
eq(enharmonic("C#4"), "Db4", "Второе имя До диез");
eq(enharmonic("Bb4"), "A#4", "Второе имя Си бемоль");
eq(enharmonic("B3") , null, "У белой клавиши второго имени нет");
eq(withAccidentals(["C4", "E4", "B4"]).join(","), "C#4,Eb4,Bb4", "Чёрные клавиши рядом с белыми");
eq(idOf(parse("Ab2")), "Ab2", "id туда-обратно");
for (const id of withAccidentals(range("C2", "C6"))) {
  const m = midi(id);
  const white = [0, 2, 4, 5, 7, 9, 11].includes(m % 12);
  if (white) fail(`${id}: знак попал на белую клавишу (midi ${m})`);
}

// Уроки
const ids = new Set();
const POS_MIN = -6;
const POS_MAX = 14;
for (const l of LESSONS) {
  if (ids.has(l.id)) fail(`${l.id}: повтор id`);
  ids.add(l.id);
  if (!l.questions || l.questions < 4) fail(`${l.id}: мало вопросов`);
  if (!POSES[l.pose]) fail(`${l.id}: нет позы ${l.pose}`);
  const items = poolItems(l);
  if (items.length < 2) fail(`${l.id}: пул меньше 2 нот`);
  for (const it of items) {
    try {
      parse(it.id);
    } catch {
      fail(`${l.id}: плохая нота ${it.id}`);
      continue;
    }
    const p = staffPos(it.id, it.clef);
    if (p < POS_MIN || p > POS_MAX) fail(`${l.id}: ${it.id} в ${it.clef} вне стана (позиция ${p})`);
  }
  for (const f of l.focus) if (!items.some((it) => it.id === f)) fail(`${l.id}: focus ${f} не в пуле`);
  if (!l.slides?.length) fail(`${l.id}: нет слайдов`);
  for (const s of l.slides) {
    if (!s.text) fail(`${l.id}: пустой слайд`);
    if (s.pose && !POSES[s.pose]) fail(`${l.id}: нет позы ${s.pose}`);
    if (/ — /.test(s.text)) fail(`${l.id}: длинное тире в тексте «${s.text.slice(0, 40)}…»`);
    for (const n of s.notes || []) {
      const p = staffPos(n.id, l.clef);
      if (p < POS_MIN || p > POS_MAX) fail(`${l.id}: слайд, нота ${n.id} вне стана`);
    }
  }
  for (const r of l.requires || []) if (!LESSONS.some((x) => x.id === r)) fail(`${l.id}: requires ${r} не найден`);
}

// Диапазоны тренажёра
for (const c of ["treble", "bass"]) {
  for (const id of rangeFor(c)) {
    const p = staffPos(id, c);
    if (p < POS_MIN || p > POS_MAX) fail(`диапазон ${c}: ${id} вне стана`);
  }
}

// Наклейки
const sids = new Set();
for (const s of STICKERS) {
  if (sids.has(s.id)) fail(`наклейка ${s.id}: повтор`);
  sids.add(s.id);
  if (!s.emoji || !s.art) fail(`наклейка ${s.id}: нет art/emoji`);
}

if (errors) {
  console.error(`\nОшибок: ${errors}`);
  process.exit(1);
}
console.log(`OK: ${LESSONS.length} уроков, ${STICKERS.length} наклеек, модель нот сходится.`);
