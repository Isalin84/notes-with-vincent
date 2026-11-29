# AGENTS.md — общий контекст для всех агентов проекта

Читают все агенты (Claude Code через `CLAUDE.md`, Codex автоматически; ChatGPT получает `tasks/illustrations-spec.md`). Перед работой прочитай целиком.

## Что это

**Ноты с Винсентом** — статическое веб-приложение, где пудель Винсент учит ребёнка 9–10 лет (первая ученица — Варя) читать ноты в скрипичном и басовом ключах, по октавам. Русский интерфейс. Работает в браузере на компьютере и телефоне. Родственные проекты того же автора: english-with-vincent (формат, герой) и «Винсент и Клавиши» typer.bestpracticeai.ru (визуальный язык).

- Репозиторий: https://github.com/Isalin84/notes-with-vincent (ветка `main`), сайт: GitHub Pages из `main`.
- Стек: `index.html` + `styles.css` + ES-модули `js/`, без сборки и зависимостей. Локально: `python3 -m http.server 4180` из корня (модули не работают с `file://`).

## Устройство

```
index.html, styles.css        оболочка и дизайн-система (токены в :root)
js/app.js                     роутер по hash, главная, путь, урок, тренажёр, спринт, трудные ноты, resultScreen
js/engine/notes.js            модель нот: id "C4" = до первой октавы, "F#4"/"Bb3" — со знаком; NAMES, OCTAVES, CLEFS, staffPos, range, fullName, nameOf, enharmonic, withAccidentals
js/engine/staff.js            SVG-стан на глифах Bravura: staffSvg, grandStaffSvg, geometry, noteGroup, glyph
js/engine/glyphs.js           контуры Bravura (SIL OFL), генерируется, руками не править
js/engine/audio.js            рояль Salamander (WebAudio, реверб), sfx(name), speak(track)
js/engine/state.js            профиль в localStorage «notes-vincent-v1»
js/engine/vincent.js          vincentHtml, say, praiseLine, hintLine
js/engine/quiz.js             квиз-движок (ответ кнопками / с октавой / клавишей), используется уроками и режимами
js/engine/keyboard.js         HTML-клавиатура рояля
js/engine/ui.js               topBar, toast, award, burst, starsHtml, artHtml
js/data/lessons.js            уроки (только данные)
js/data/poses.js, manifest.js позы Винсента с запасными вариантами; список имеющихся картинок
js/data/rewards.js            наклейки
js/modes/<name>.js            отдельные режимы: rain, map, durations, shelf
css/<name>.css                стили отдельного режима
public/audio/piano/*.mp3      22 сэмпла рояля (каждые 3 полутона, A1…C7)
public/sfx/*.mp3              эффекты Pixabay, лог — tasks/sfx-log.md
public/assets/vincent/        позы Винсента (webp)
public/assets/illustrations/  наклейки и иконки (webp)
```

### Контракт режима `js/modes/<name>.js`

```js
export function mount(root, ctx) {
  ctx.ui.loadCss("<name>");        // подключает css/<name>.css один раз
  root.innerHTML = `<section class="screen">${ctx.ui.topBar({ title: "…", back: "#/" })} …</section>`;
  // …
  return () => { /* снять таймеры, rAF, слушатели window */ };
}
```

`ctx` (см. `js/app.js`):
- `ctx.navigate(hash)`
- `ctx.state` — весь модуль `state.js`: `getState()`, `update(fn)`, `addBones(n)`, `setBest(key, value) → isRecord`, `recordAnswer(clef, id, correct, ms)`, `touchStreak()`, `addMinutes(min)`, `addSticker(id)`
- `ctx.audio` — `playNote(idOrMidi, { duration, velocity, when })`, `playSequence(ids, { gap, duration })`, `sfx(name, { volume, when })`, `unlockAudio()` (вызывать в обработчике первого жеста)
- `ctx.staff` — `staffSvg(opts)`, `grandStaffSvg(opts)`, `geometry({minPos,maxPos})`, `noteGroup(note, cx, cy, pos)`, `glyph(name,x,y)`, `S`, `CLEF_AREA`
- `ctx.notes` — весь модуль `notes.js`
- `ctx.keyboard` — `keyboardHtml({ from, to, labels, bands, playableBlack })`, `markKey(root, id, state)`
- `ctx.vincent` — `vincentHtml({ pose, text, size: "hero"|"dock" })`, `say(hostEl, pose, text, { woof })`, `praiseLine(streak)`, `hintLine(id, clef)`, `wrongOpener()`, `esc`
- `ctx.ui` — `topBar`, `refreshBones(root)`, `toast(text)`, `award(stickerId)`, `burst(x,y,n)`, `burstFrom(el,n)`, `starsHtml(n)`, `artHtml(art, emoji)`, `resultScreen(root, opts)`, `loadCss(name)`, `clefIcon(clef)`, `clefCards(options, selected)` (карточки выбора ключа: `[{ value, label, meta }]`, контейнер с `data-seg="clef"`)

Звуки (`public/sfx`): click, correct, wrong, points, stage-done, lesson-done, sticker, woof, woof-double, sparkle, whoosh, tick, game-start, life-lost, unlock, star, game-over.

## Дизайн

Ночная сцена концертного зала: бархатный индиго `--night`, золото софитов `--gold`, нотный лист цвета слоновой кости (`.sheet`) и ноты-самоцветы `--gem-0…6` (До рубин, Ре янтарь, Ми цитрин, Фа изумруд, Соль аквамарин, Ля сапфир, Си аметист). Цвета октав `--oct-2…6`. Шрифты: Unbounded (заголовки, цифры), Nunito (текст). Компоненты: `.btn .btn-gold / .btn-ghost`, `.icon-btn`, `.chip`, `.panel`, `.seg`, `.clef-cards`, `.sheet`, `.stat`, `.gem-btn`, `.kbd`. Иконка режима `.mode-icon`: картинка 1024×1024 с прозрачным фоном встаёт в квадрат целиком, эмодзи-заглушка рисуется в медальоне цвета слоновой кости. Фон страницы даёт `html`, у `body` фона нет: иначе он закроет слой `.sky`. Нельзя: новые шрифты, капслок-надписи, эмодзи вместо картинок там, где есть `artHtml`. Телефон 360–430 px обязателен: всё помещается без горизонтального скролла, кнопки не меньше 44 px. `prefers-reduced-motion` уважается.

## Тексты и методика

- Обращение к ребёнку без рода: «ты сыграл(а)» нельзя, пишем «у тебя получилось», «готово». Имя — `{name}` (подставляет `fill`/`say`).
- Русский живой и короткий, по правилам humanizer-ru: без канцелярита, без «не просто…, а…», без длинных тире в прозе.
- Ноты по-русски: До Ре Ми Фа Соль Ля Си; октавы: большая, малая, первая, вторая, третья (родительный: «Ми малой октавы»).
- Опора скрипичного ключа — Соль первой октавы на второй линейке; басового — Фа малой октавы на четвёртой линейке. Подсказки строятся шагами от опоры.
- Знаки: ♯ диез поднимает на полтона (чёрная клавиша справа), ♭ бемоль опускает (слева). Знак не двигает ноту на стане. В квизе ответ со знаком: сначала кнопка знака, потом название. Ветка уроков `signs` открывается после урока t3.
- Брендинг: на главной блок «Разработано в Best Practice AI» с логотипом `public/assets/brand/bp-logo.webp` и ссылкой на bestpracticeai.ru, на экране входа — мини-подпись. Не убирать.
- Очки — «косточки» 🦴; звёзды за уроки: 0–1 ошибка — 3, 2–3 — 2, иначе 1.

## Картинки

Генерирует ChatGPT по `tasks/illustrations-spec.md`, PNG-мастера кладутся в `public/assets/incoming/`. Дальше `sh tools/convert-illustrations.sh` делает webp в нужные папки и обновляет `js/data/manifest.js`. Пока картинки нет, используется запасная поза или эмодзи — приложение не ломается.

## Рабочий цикл

1. `git pull --ff-only` перед началом.
2. Маленькие коммиты, сообщение — короткий императив по-английски.
3. После работы — запись в `tasks/handoff.md`.
