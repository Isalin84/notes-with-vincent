// Наклейки на полке наград. art — файл public/assets/illustrations/<art>.webp (если его ещё нет — emoji).

export const STICKERS = [
  { id: "first-lesson", title: "Первый шаг", how: "Пройти первый урок", art: "sticker-paw", emoji: "🐾" },
  { id: "three-stars", title: "Три звезды", how: "Пройти урок на три звезды", art: "sticker-star-paw", emoji: "⭐" },
  { id: "streak-10", title: "Лапа вверх", how: "Ответить верно 10 раз подряд", art: "sticker-high-paw", emoji: "🙌" },
  { id: "treble-master", title: "Мастер скрипичного", how: "Сыграть концерт в скрипичном ключе", art: "sticker-treble-clef", emoji: "🎼" },
  { id: "bass-master", title: "Мастер басового", how: "Сыграть концерт в басовом ключе", art: "sticker-bass-clef", emoji: "🎵" },
  { id: "grand-final", title: "Два ключа", how: "Пройти финал", art: "sticker-cup", emoji: "🏆" },
  { id: "all-stars", title: "Звёздный путь", how: "Собрать три звезды во всех уроках", art: "sticker-medal", emoji: "🥇" },
  { id: "sprint-20", title: "Молния", how: "Назвать 20 нот за спринт", art: "sticker-stopwatch", emoji: "⏱️" },
  { id: "rain-30", title: "Ловец нот", how: "Поймать 30 нот в нотном дожде", art: "sticker-rain-cloud", emoji: "🌧️" },
  { id: "explorer", title: "Путешественник", how: "Сыграть ноту в каждой октаве на карте октав", art: "sticker-piano", emoji: "🎹" },
  { id: "rhythm", title: "Чувство ритма", how: "Послушать все длительности нот", art: "sticker-metronome", emoji: "🥁" },
  { id: "hard-fixed", title: "Победа над трудными", how: "Пройти трудные ноты без ошибок", art: "sticker-heart-note", emoji: "💛" },
  { id: "days-3", title: "Радуга", how: "Заниматься три дня подряд", art: "sticker-rainbow", emoji: "🌈" },
  { id: "bones-100", title: "Золотая косточка", how: "Накопить 100 косточек", art: "sticker-bone-gold", emoji: "🦴" },
];

export function stickerById(id) {
  return STICKERS.find((s) => s.id === id);
}
