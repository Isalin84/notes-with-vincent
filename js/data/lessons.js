// Путь Винсента: уроки. Только данные.
// pool — из каких нот составляются вопросы; "bass:C4" — нота в другом ключе, чем у урока.
// focus — новые ноты урока: их показываем на карточках знакомства и спрашиваем чаще.
// slides — объяснение: поза Винсента, реплика (**жирный** допустим), ноты на стане с подписями.

import { range, withAccidentals } from "../engine/notes.js";

export const TRACKS = [
  { id: "treble", title: "Скрипичный ключ", note: "Ключ Соль, правая рука на рояле" },
  { id: "bass", title: "Басовый ключ", note: "Ключ Фа, левая рука на рояле" },
  { id: "signs", title: "Диезы и бемоли", note: "Чёрные клавиши и их имена" },
  { id: "final", title: "Финал", note: "Оба ключа вместе" },
];

export const LESSONS = [
  // ——— Скрипичный ключ ———
  {
    id: "t1", track: "treble", clef: "treble", title: "Домик Соль", subtitle: "Где закручивается скрипичный ключ",
    pose: "treble", pool: ["G4", "F4", "A4"], focus: ["G4", "F4", "A4"], questions: 8,
    slides: [
      { pose: "wave", text: "Привет, {name}! Я Винсент. Буду учить тебя читать ноты, а ты будешь угощать меня пятёрками.", notes: [] },
      { pose: "treble", text: "Это **скрипичный ключ**. Его ещё зовут ключом Соль. Посмотри, где он закручивается: на **второй линейке**.", notes: [] },
      { pose: "point", text: "Линейки считаем снизу вверх. На второй линейке живёт **Соль первой октавы**. Нажми на неё!", notes: [{ id: "G4", label: "Соль" }] },
      { pose: "point", text: "Ноты стоят на линейках и между ними, как на ступеньках. Шаг вниз от Соль, и там **Фа**. Шаг вверх, и там **Ля**.", notes: [{ id: "F4", label: "Фа" }, { id: "G4", label: "Соль" }, { id: "A4", label: "Ля" }] },
    ],
  },
  {
    id: "t2", track: "treble", clef: "treble", title: "До, Ре, Ми", subtitle: "Начало первой октавы",
    pose: "piano", pool: ["C4", "D4", "E4", "F4", "G4"], focus: ["C4", "D4", "E4"], questions: 10,
    slides: [
      { pose: "piano", text: "**До первой октавы** сидит под станом на своей маленькой линейке, как на скамеечке. Это середина рояля.", notes: [{ id: "C4", label: "До" }] },
      { pose: "point", text: "Шаг вверх, и вот **Ре**: она висит прямо под станом. Ещё шаг, и **Ми** стоит на первой линейке.", notes: [{ id: "C4", label: "До" }, { id: "D4", label: "Ре" }, { id: "E4", label: "Ми" }] },
      { pose: "teacher", text: "А дальше ты уже знаешь: Фа и Соль. Послушай, как они идут вверх по ступенькам.", notes: [{ id: "C4", label: "До" }, { id: "D4", label: "Ре" }, { id: "E4", label: "Ми" }, { id: "F4", label: "Фа" }, { id: "G4", label: "Соль" }], play: true },
    ],
  },
  {
    id: "t3", track: "treble", clef: "treble", title: "Вся первая октава", subtitle: "Семь нот от До до Си",
    pose: "conductor", pool: range("C4", "B4"), focus: ["A4", "B4"], questions: 10,
    slides: [
      { pose: "point", text: "После Ля идёт **Си**. Она стоит на третьей линейке, ровно посередине стана.", notes: [{ id: "A4", label: "Ля" }, { id: "B4", label: "Си" }] },
      { pose: "conductor", text: "Вот вся лестница: До, Ре, Ми, Фа, Соль, Ля, Си. Семь ступенек и есть **октава**. Нажми на любую ноту.", notes: range("C4", "B4").map((id) => ({ id })), play: true, labels: true },
    ],
  },
  {
    id: "t4", track: "treble", clef: "treble", title: "Линейки и окошки", subtitle: "Секрет, как читать быстро",
    pose: "book", pool: ["E4", "G4", "B4", "D5", "F5", "F4", "A4", "C5", "E5"], focus: ["D5", "F5", "C5", "E5"], questions: 10,
    slides: [
      { pose: "book", text: "Секрет музыкантов: на пяти линейках живут **Ми, Соль, Си, Ре, Фа**. Повтори вслух три раза, как скороговорку.", notes: ["E4", "G4", "B4", "D5", "F5"].map((id) => ({ id, label: null })), labels: true },
      { pose: "book", text: "А в четырёх окошках между линейками: **Фа, Ля, До, Ми**. Это уже вторая октава начинается: До и Ми наверху.", notes: ["F4", "A4", "C5", "E5"].map((id) => ({ id })), labels: true },
      { pose: "teacher", text: "Нота на линейке перечёркнута ею, как шампур. Нота в окошке зажата между двумя линейками.", notes: [{ id: "B4", label: "линейка" }, { id: "C5", label: "окошко" }] },
    ],
  },
  {
    id: "t5", track: "treble", clef: "treble", title: "Вторая октава", subtitle: "Верхний этаж стана",
    pose: "conductor", pool: range("C5", "G5").concat(["B4", "A4"]), focus: range("C5", "G5"), questions: 10,
    slides: [
      { pose: "point", text: "После Си первой октавы снова идёт **До**, только уже **второй октавы**. Звучит так же, но выше.", notes: [{ id: "C4", label: "До 1" }, { id: "C5", label: "До 2" }], play: true },
      { pose: "conductor", text: "Вторая октава: До, Ре, Ми, Фа, Соль. Фа второй октавы сидит на самой верхней, пятой линейке.", notes: range("C5", "G5").map((id) => ({ id })), labels: true, play: true },
    ],
  },
  {
    id: "t6", track: "treble", clef: "treble", title: "Выше крыши", subtitle: "Добавочные линейки сверху",
    pose: "jump", pool: ["F5", "G5", "A5", "B5", "C6", "E5"], focus: ["A5", "B5", "C6"], questions: 10,
    slides: [
      { pose: "jump", text: "Когда нотам тесно на стане, им дорисовывают маленькие **добавочные линейки**. Как лесенку на крышу.", notes: [{ id: "A5", label: "Ля" }] },
      { pose: "point", text: "**Ля второй октавы** на первой добавочной, **Си** над ней, **До третьей октавы** на второй добавочной.", notes: [{ id: "A5", label: "Ля" }, { id: "B5", label: "Си" }, { id: "C6", label: "До" }], play: true },
    ],
  },
  {
    id: "t7", track: "treble", clef: "treble", title: "В подвале", subtitle: "Малая октава под скрипичным ключом",
    pose: "thinking", pool: ["A3", "B3", "C4", "D4", "E4"], focus: ["A3", "B3"], questions: 10,
    slides: [
      { pose: "thinking", text: "Под До первой октавы тоже есть ступеньки. Это уже **малая октава**: она звучит ниже.", notes: [{ id: "C4", label: "До" }] },
      { pose: "point", text: "**Си малой** висит под линейкой До. **Ля малой** стоит на второй добавочной линейке снизу.", notes: [{ id: "A3", label: "Ля" }, { id: "B3", label: "Си" }, { id: "C4", label: "До" }], play: true },
    ],
  },
  {
    id: "t8", track: "treble", clef: "treble", title: "Концерт в скрипичном", subtitle: "Все ноты ключа Соль",
    pose: "bow", pool: range("A3", "C6"), focus: [], questions: 12, exam: true,
    slides: [
      { pose: "bow", text: "{name}, сегодня концерт! Все ноты скрипичного ключа, от малой октавы до третьей. Я в первом ряду.", notes: [] },
    ],
  },

  // ——— Басовый ключ ———
  {
    id: "b1", track: "bass", clef: "bass", title: "Ключ Фа", subtitle: "Где живёт басовый ключ",
    pose: "bass", pool: ["F3", "E3", "G3"], focus: ["F3", "E3", "G3"], questions: 8,
    slides: [
      { pose: "bass", text: "Это **басовый ключ**. В нём записывают низкие ноты, которые играет левая рука. Его зовут ключом Фа.", notes: [] },
      { pose: "point", text: "Видишь две точки? Они обнимают **четвёртую линейку**. Там живёт **Фа малой октавы**.", notes: [{ id: "F3", label: "Фа" }] },
      { pose: "point", text: "Шаг вниз от Фа, и там **Ми**. Шаг вверх, и там **Соль**. Всё как в скрипичном: ступеньки по линейкам и окошкам.", notes: [{ id: "E3", label: "Ми" }, { id: "F3", label: "Фа" }, { id: "G3", label: "Соль" }], play: true },
    ],
  },
  {
    id: "b2", track: "bass", clef: "bass", title: "Малая октава", subtitle: "Средний этаж басового ключа",
    pose: "piano", pool: range("C3", "B3"), focus: ["C3", "D3", "A3", "B3"], questions: 10,
    slides: [
      { pose: "piano", text: "**До малой октавы** стоит во втором окошке снизу. От неё начинается лестница малой октавы.", notes: [{ id: "C3", label: "До" }] },
      { pose: "conductor", text: "До, Ре, Ми, Фа, Соль, Ля, Си. Ля стоит на верхней линейке, а Си уже над станом.", notes: range("C3", "B3").map((id) => ({ id })), labels: true, play: true },
    ],
  },
  {
    id: "b3", track: "bass", clef: "bass", title: "Линейки и окошки", subtitle: "Секрет басового ключа",
    pose: "book", pool: ["G2", "B2", "D3", "F3", "A3", "A2", "C3", "E3", "G3"], focus: ["G2", "B2", "A2"], questions: 10,
    slides: [
      { pose: "book", text: "Новая скороговорка. Линейки басового ключа: **Соль, Си, Ре, Фа, Ля**.", notes: ["G2", "B2", "D3", "F3", "A3"].map((id) => ({ id })), labels: true },
      { pose: "book", text: "Окошки: **Ля, До, Ми, Соль**. Нижние Соль, Ля и Си относятся уже к **большой октаве**.", notes: ["A2", "C3", "E3", "G3"].map((id) => ({ id })), labels: true },
    ],
  },
  {
    id: "b4", track: "bass", clef: "bass", title: "Большая октава", subtitle: "Самые низкие ноты",
    pose: "sleep", pool: range("C2", "B2"), focus: ["C2", "D2", "E2", "F2"], questions: 10,
    slides: [
      { pose: "sleep", text: "Большая октава звучит низко и важно, как храп большой собаки. Послушай.", notes: [{ id: "C2", label: "До" }], play: true },
      { pose: "point", text: "**Соль большой** на нижней линейке. Ниже идут Фа под станом, Ми на первой добавочной, Ре под ней и **До** на второй добавочной.", notes: range("C2", "G2").map((id) => ({ id })), labels: true, play: true },
    ],
  },
  {
    id: "b5", track: "bass", clef: "bass", title: "Мостик До", subtitle: "Одна нота в двух ключах",
    pose: "teacher", pool: ["C4", "B3", "D4", "A3", "treble:C4", "treble:D4", "treble:B3"], focus: ["C4", "D4"], questions: 10,
    slides: [
      { pose: "teacher", text: "Помнишь **До первой октавы**? В басовом ключе она тоже есть: на первой добавочной линейке сверху.", notes: [{ id: "C4", label: "До" }], play: true },
      { pose: "point", text: "Это одна и та же клавиша на рояле. Скрипичный ключ рисует её снизу, басовый сверху. Как мостик между ключами.", notes: [{ id: "B3", label: "Си" }, { id: "C4", label: "До" }, { id: "D4", label: "Ре" }] },
    ],
  },
  {
    id: "b6", track: "bass", clef: "bass", title: "Концерт в басовом", subtitle: "Все ноты ключа Фа",
    pose: "bow", pool: range("C2", "E4"), focus: [], questions: 12, exam: true,
    slides: [
      { pose: "bow", text: "Большой концерт басового ключа: от До большой октавы до Ми первой. Я уже настроил уши.", notes: [] },
    ],
  },

  // ——— Диезы и бемоли (открываются после «Вся первая октава») ———
  {
    id: "s1", track: "signs", clef: "treble", title: "Диез ♯", subtitle: "Шаг вверх на чёрную клавишу",
    pose: "piano", pool: ["F#4", "C#4", "G#4", "F4", "G4", "C4"], focus: ["F#4", "C#4", "G#4"], questions: 10,
    requires: ["t3"],
    slides: [
      { pose: "piano", text: "{name}, посмотри на чёрные клавиши рояля. У них тоже есть имена, и сегодня мы их узнаем!", notes: [] },
      { pose: "point", text: "Знак **♯ диез** поднимает ноту на полтона: на соседнюю клавишу справа. Вот **Фа** и **Фа диез**. Послушай, Фа диез чуть выше.", notes: [{ id: "F4", label: "Фа" }, { id: "F#4", label: "Фа♯" }], play: true },
      { pose: "conductor", text: "Диез пишут перед нотой, на той же линейке или в том же окошке, что и саму ноту. До диез, Фа диез, Соль диез.", notes: [{ id: "C#4", label: "До♯" }, { id: "F#4", label: "Фа♯" }, { id: "G#4", label: "Соль♯" }], play: true },
      { pose: "teacher", text: "Как отвечать: сначала нажми кнопку **♯ диез**, потом название ноты. Если знака нет, оставь «без знака».", notes: [{ id: "G#4", label: "Соль♯" }] },
    ],
  },
  {
    id: "s2", track: "signs", clef: "treble", title: "Бемоль ♭", subtitle: "Шаг вниз на чёрную клавишу",
    pose: "teacher", pool: ["Bb4", "Eb4", "Ab4", "B4", "E4", "A4"], focus: ["Bb4", "Eb4", "Ab4"], questions: 10,
    slides: [
      { pose: "point", text: "А знак **♭ бемоль** опускает ноту на полтона: на соседнюю клавишу слева. Вот **Си** и **Си бемоль**.", notes: [{ id: "B4", label: "Си" }, { id: "Bb4", label: "Си♭" }], play: true },
      { pose: "book", text: "Бемоль похож на маленькую букву b. Ми бемоль, Ля бемоль, Си бемоль. Для ответа нажми **♭ бемоль**, потом название.", notes: [{ id: "Eb4", label: "Ми♭" }, { id: "Ab4", label: "Ля♭" }, { id: "Bb4", label: "Си♭" }], play: true },
    ],
  },
  {
    id: "s3", track: "signs", clef: "treble", title: "Два имени", subtitle: "У чёрной клавиши их два",
    pose: "headphones", pool: withAccidentals(range("C4", "B4")), focus: ["Db4", "Gb4", "A#4"], questions: 12,
    slides: [
      { pose: "headphones", text: "Секрет: у каждой чёрной клавиши **два имени**. До диез и Ре бемоль звучат одинаково. Это одна и та же клавиша!", notes: [{ id: "C#4", label: "До♯" }, { id: "Db4", label: "Ре♭" }], play: true },
      { pose: "point", text: "Фа диез и Соль бемоль. Ля диез и Си бемоль. Какое имя выбрать, подскажет знак: ♯ смотрит от ноты вверх, ♭ вниз.", notes: [{ id: "F#4", label: "Фа♯" }, { id: "Gb4", label: "Соль♭" }, { id: "A#4", label: "Ля♯" }, { id: "Bb4", label: "Си♭" }] },
    ],
  },
  {
    id: "s4", track: "signs", clef: "bass", title: "Знаки в басовом", subtitle: "Диезы и бемоли малой и большой октав",
    pose: "bass", pool: ["F#3", "C#3", "Bb2", "Eb3", "G#2", "Ab3", "F3", "C3", "B2"], focus: ["F#3", "Bb2", "Eb3"], questions: 12,
    slides: [
      { pose: "bass", text: "В басовом ключе знаки работают так же. Помнишь домик Фа на четвёртой линейке? Вот **Фа диез малой октавы**.", notes: [{ id: "F3", label: "Фа" }, { id: "F#3", label: "Фа♯" }], play: true },
      { pose: "point", text: "А это **Си бемоль большой октавы** во втором окошке и **Ми бемоль малой** в третьем.", notes: [{ id: "Bb2", label: "Си♭" }, { id: "Eb3", label: "Ми♭" }], play: true },
    ],
  },
  {
    id: "s5", track: "signs", clef: "treble", title: "Концерт со знаками", subtitle: "Все клавиши рояля, оба ключа",
    pose: "bow", pool: withAccidentals(range("C4", "G5")).concat(range("C4", "G5"), withAccidentals(range("E2", "B3")).map((id) => `bass:${id}`)), focus: [], questions: 16, exam: true,
    slides: [
      { pose: "bow", text: "Большой концерт! Белые и чёрные клавиши, диезы и бемоли, оба ключа. Смотри по порядку: ключ, знак, нота.", notes: [] },
    ],
  },

  // ——— Финал ———
  {
    id: "f1", track: "final", clef: "treble", title: "Два ключа", subtitle: "Скрипичный и басовый вперемешку",
    pose: "trophy", pool: range("A3", "C6").concat(range("C2", "E4").map((id) => `bass:${id}`)), focus: [], questions: 16, exam: true,
    requires: ["t8", "b6"],
    slides: [
      { pose: "trophy", text: "Финал, {name}! Ключи будут меняться. Сначала смотри на ключ, потом на ноту. Поехали!", notes: [] },
    ],
  },
];

export function lessonById(id) {
  return LESSONS.find((l) => l.id === id);
}

// Вопрос из пула: { id, clef }.
export function poolItems(lesson) {
  return lesson.pool.map((x) => {
    const [maybeClef, maybeId] = x.split(":");
    return maybeId ? { clef: maybeClef, id: maybeId } : { clef: lesson.clef, id: x };
  });
}

export function isUnlocked(lesson, lessonsState) {
  if (lesson.requires) return lesson.requires.every((id) => lessonsState[id]?.done);
  const sameTrack = LESSONS.filter((l) => l.track === lesson.track);
  const i = sameTrack.indexOf(lesson);
  return i === 0 || Boolean(lessonsState[sameTrack[i - 1].id]?.done);
}
