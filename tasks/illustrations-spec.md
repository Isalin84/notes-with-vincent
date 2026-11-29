# ТЗ на иллюстрации для ChatGPT — «Ноты с Винсентом»

Этот файл целиком отдаётся ChatGPT (генерация картинок + Python для нарезки). Вместе с ним приложи в чат референс:

- `public/assets/vincent/vincent-teacher.webp` — как нарисован Винсент. Стиль и персонажа нужно повторить точно.

## Куда класть результат

Все готовые PNG — в папку проекта **`public/assets/incoming/`** с именами из таблиц ниже (строчные латинские буквы, дефисы, `.png`). Больше ничего делать не нужно: Claude Code запустит `sh tools/convert-illustrations.sh`, скрипт сам разложит файлы (`vincent-*` → `public/assets/vincent/`, остальное → `public/assets/illustrations/`), сделает webp и включит их в приложении. Пока файла нет, приложение показывает запасную позу или эмодзи и не ломается.

## Общие требования

- **Формат:** PNG, RGBA, прозрачный фон. Без белой подложки, без рамки, без «пола». Мягкая тень под персонажем допустима.
- **Стиль:** мягкий объёмный «мультяшный 3D» как у референса: тёплый свет, чистые формы, крупные детали, без мелкого текста и без букв на картинках. Для ребёнка 9–10 лет: добро, уют, немного волшебства.
- **Палитра приложения:** ночное индиго (#120F2E), золото софитов (#F2C45A), слоновая кость (#FDF7E8). Ноты-самоцветы: рубин #E8584E, янтарь #F28C3A, цитрин #E9BD3A, изумруд #3FB478, аквамарин #2FAFD6, сапфир #4F6FE3, аметист #9A68E3. Фон приложения тёмный — проверяй, что объект хорошо читается на тёмно-синем.
- **Винсент (Vincent):** абрикосовый той-пудель, кудрявая шерсть, тёмные глаза и нос, синяя бандана на шее. Всегда один и тот же персонаж, как на референсе. Без одежды, кроме того, что указано в позе.
- **Ноты на картинках:** если рисуешь нотные знаки, они должны быть правильными (головка овальная, штиль прямой). Скрипичный ключ правильной формы. Лучше меньше нотных значков, чем неправильные.

Базовый промпт (English), к нему добавляется описание из таблиц:

```
Soft 3D cartoon illustration for a premium children's music learning app, Pixar-like render: rounded shapes, warm stage lighting with a golden rim light, clean edges, no text, no letters. Transparent background, PNG. [OBJECT DESCRIPTION]
```

Для Винсента добавлять: `Vincent, an apricot toy poodle with curly fur, dark eyes and nose, wearing a blue bandana around his neck — exactly the same character as in the reference image.`

## Как делать: «канвас» и нарезка

Чтобы персонаж и стиль были одинаковыми, генерируй **листами (канвасами)** и потом режь их Python-ом:

1. Сгенерируй один квадратный лист 2048×2048 с сеткой **3×3** (9 ячеек по 682 px), прозрачный фон, в каждой ячейке один объект по центру, объект занимает 75–85 % ячейки и не заходит на соседние. Порядок ячеек — слева направо, сверху вниз, как в таблице листа.
2. В Python (PIL) разрежь лист на 9 ячеек, у каждой обрежь прозрачные поля по альфа-каналу (`getbbox`), добавь равные поля 6 % и впиши в квадрат **1024×1024** по центру.
3. Проверь каждую картинку на тёмной подложке #120F2E: нет белых краёв и ореолов, фон прозрачный. Если ячейка не удалась — перегенерируй только этот объект отдельной картинкой 1024×1024.
4. Сохрани PNG с именами из таблицы в `public/assets/incoming/`.

Если листом не получается одинаковый Винсент — делай позы по одной (1024×1024), всегда прикладывая референс.

## Лист 1. Винсент: музыкальные позы (персонаж целиком, без фона)

| № | Файл | Описание для промпта | Где в приложении |
|---|---|---|---|
| 1 | `vincent-conductor.png` | Vincent standing on hind legs conducting with a small golden baton in his paw, eyes happily closed, a few floating music notes around | объяснения в уроках, тренажёр |
| 2 | `vincent-piano.png` | Vincent sitting at a small black grand piano, both front paws on the keys, looking at the viewer with a smile | уроки «До, Ре, Ми», «Малая октава», карта октав |
| 3 | `vincent-headphones.png` | Vincent sitting and listening to music in big golden headphones, one ear sticking out, dreamy smile | трудные ноты |
| 4 | `vincent-oops.png` | Vincent sitting and covering his eyes with one paw, embarrassed but cute and smiling (not sad) | ошибка в нотном дожде |
| 5 | `vincent-catch.png` | Vincent leaping in the air to catch a big glowing golden music note (quaver) with his mouth open, playful | нотный дождь |
| 6 | `vincent-trophy.png` | Vincent standing proudly and holding up a shiny gold trophy cup with both front paws | результат на три звезды, полка наград |
| 7 | `vincent-treble.png` | Vincent hugging a big golden treble clef (G clef) that is as tall as he is | первый урок скрипичного ключа |
| 8 | `vincent-bass.png` | Vincent leaning on a big golden bass clef (F clef with its two dots) as tall as he is, one paw pointing at it | первый урок басового ключа |
| 9 | `vincent-metronome.png` | Vincent lying on his tummy watching a wooden metronome swing, his head tilting with the pendulum | длительности нот |

## Лист 2. Винсент: ещё две позы + иконки режимов (часть 1)

| № | Файл | Описание для промпта | Где |
|---|---|---|---|
| 1 | `vincent-sprint.png` | Vincent running fast (side view, ears flying) next to a big golden stopwatch, motion lines | спринт 60 секунд |
| 2 | `vincent-bow.png` | Vincent bowing on a small round concert stage with a red velvet curtain behind him (curtain only behind him, no full background) | концерты-экзамены |
| 3 | `icon-path.png` | A winding golden path of round stepping stones going up a small hill, each stone a different gem colour (ruby, amber, citrine, emerald, aquamarine, sapphire, amethyst), a little flag with a paw print on top | карточка «Путь Винсента» |
| 4 | `icon-practice.png` | A golden music stand holding an ivory sheet of music with a few notes | «Тренажёр» |
| 5 | `icon-rain.png` | A soft blue night cloud raining down shiny music notes in gem colours | «Нотный дождь» |
| 6 | `icon-sprint.png` | A shiny golden stopwatch with a small lightning bolt | «Спринт 60 секунд» |
| 7 | `icon-hard.png` | An archery target, the bullseye is a golden music note, one arrow in the centre | «Трудные ноты» |
| 8 | `icon-map.png` | A short piece of a piano keyboard seen at an angle, with a glowing golden note hovering above one key | «Карта октав» |
| 9 | `icon-durations.png` | A classic wooden metronome with a golden pendulum | «Длительности» |

## Лист 3. Иконки (часть 2) и наклейки-награды

Наклейки — яркие, с толстой белой обводкой как у настоящей наклейки, слегка глянцевые.

| № | Файл | Описание для промпта | За что даётся |
|---|---|---|---|
| 1 | `icon-shelf.png` | A small wooden shelf with a gold trophy, a star and a paw-print medal on it | «Полка наград» |
| 2 | `icon-final.png` | A golden treble clef and a golden bass clef crossed like an emblem, a small crown above them | финальный урок «Два ключа» |
| 3 | `sticker-treble-clef.png` | Sticker: a shiny golden treble clef on a round sapphire-blue badge, white sticker outline | концерт скрипичного ключа |
| 4 | `sticker-bass-clef.png` | Sticker: a shiny golden bass clef on a round emerald badge, white sticker outline | концерт басового ключа |
| 5 | `sticker-stopwatch.png` | Sticker: a golden stopwatch with a lightning bolt, white sticker outline | 20 нот в спринте |
| 6 | `sticker-rain-cloud.png` | Sticker: a cute cloud with colourful music-note raindrops, white sticker outline | 30 нот в нотном дожде |
| 7 | `sticker-piano.png` | Sticker: a tiny black grand piano with a paw print on its lid, white sticker outline | все октавы на карте октав |
| 8 | `sticker-metronome.png` | Sticker: a wooden metronome with a golden pendulum, white sticker outline | все длительности |
| 9 | `sticker-heart-note.png` | Sticker: a golden heart with a music note inside, white sticker outline | трудные ноты без ошибок |

## Отдельно (по одной картинке)

| Файл | Размер | Описание |
|---|---|---|
| `sticker-bone-gold.png` | 1024×1024, прозрачный | Sticker: a shiny golden dog bone with a small sparkle, white sticker outline. Даётся за 100 косточек. |
| `og-preview.png` | 1200×630, **непрозрачный** | Превью для ссылок в мессенджерах: Vincent sitting at a black grand piano on a concert stage at night, golden spotlight from above, deep indigo background with soft stars, a few gem-coloured music notes floating. Винсент в левой половине, справа свободное тёмное место (туда приложение не пишет текст, просто воздух). Без текста. |

## Чек-лист перед передачей

- [ ] 29 файлов в `public/assets/incoming/`, имена точно как в таблицах.
- [ ] Всё, кроме `og-preview.png`, — 1024×1024, прозрачный фон (проверено на тёмной подложке).
- [ ] Винсент одинаковый везде: абрикосовая шерсть, синяя бандана.
- [ ] Нигде нет текста и букв.
- [ ] Скрипичный и басовый ключи нарисованы правильно (у басового две точки справа).

## Для Claude Code (после того как файлы пришли)

`sh tools/convert-illustrations.sh` → проверь `git status`, открой приложение, просмотри главную, путь, уроки t1/b1, полку наград на десктопе и 390 px. PNG-мастера в `incoming/` не коммитятся (`.gitignore`), коммитятся webp и обновлённый `js/data/manifest.js`. `og-preview.png` скрипт превращает в `public/assets/og-preview.jpg`.
