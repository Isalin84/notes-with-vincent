// Профиль ученика в localStorage: имя, звёзды уроков, косточки, статистика по нотам, рекорды, наклейки.

const KEY = "notes-vincent-v1";

const DEFAULTS = () => ({
  name: "",
  sound: true,
  bones: 0,
  lessons: {}, // id → { stars, best, done }
  stats: {}, // "treble:G4" → { seen, correct, ms }
  best: {}, // "sprint:treble" → число, "rain:bass" → число
  stickers: [], // id наклеек
  streak: { last: "", days: 0 },
  minutes: 0,
  practice: { clef: "treble", octaves: null, order: "shuffle", answer: "names", reveal: false, signs: "off" },
});

let state = load();
const listeners = new Set();

function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || "null");
    if (raw && typeof raw === "object") {
      const d = DEFAULTS();
      return { ...d, ...raw, practice: { ...d.practice, ...(raw.practice || {}) }, streak: { ...d.streak, ...(raw.streak || {}) } };
    }
  } catch {
    /* повреждённые данные — начинаем заново */
  }
  return DEFAULTS();
}

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* приватный режим: работаем без сохранения */
  }
  listeners.forEach((fn) => fn(state));
}

export function getState() {
  return state;
}

export function onChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function update(mutator) {
  mutator(state);
  save();
}

export function setName(name) {
  update((s) => {
    s.name = String(name || "").trim().slice(0, 24);
  });
}

export function addBones(n) {
  if (!n) return;
  update((s) => {
    s.bones = Math.max(0, (s.bones || 0) + n);
  });
}

export function recordAnswer(clef, id, correct, ms) {
  update((s) => {
    const key = `${clef}:${id}`;
    const st = s.stats[key] || { seen: 0, correct: 0, ms: 0 };
    st.seen += 1;
    if (correct) st.correct += 1;
    if (ms && ms < 20000) st.ms = st.ms ? Math.round(st.ms * 0.7 + ms * 0.3) : ms;
    s.stats[key] = st;
  });
}

export function lessonResult(id, stars, score) {
  update((s) => {
    const prev = s.lessons[id] || { stars: 0, best: 0, done: false };
    s.lessons[id] = { stars: Math.max(prev.stars, stars), best: Math.max(prev.best, score), done: true };
  });
}

export function setBest(key, value) {
  let isRecord = false;
  update((s) => {
    if (!s.best[key] || value > s.best[key]) {
      s.best[key] = value;
      isRecord = true;
    }
  });
  return isRecord;
}

export function addSticker(id) {
  if (state.stickers.includes(id)) return false;
  update((s) => {
    s.stickers.push(id);
  });
  return true;
}

function today() {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

// Вызывается при любом ответе: продлевает серию дней.
export function touchStreak() {
  const t = today();
  if (state.streak.last === t) return;
  const y = new Date();
  y.setDate(y.getDate() - 1);
  const yesterday = `${y.getFullYear()}-${y.getMonth() + 1}-${y.getDate()}`;
  update((s) => {
    s.streak.days = s.streak.last === yesterday ? s.streak.days + 1 : 1;
    s.streak.last = t;
  });
}

export function addMinutes(min) {
  if (min > 0) update((s) => (s.minutes = Math.round(((s.minutes || 0) + min) * 10) / 10));
}

export function totalStars() {
  return Object.values(state.lessons).reduce((sum, l) => sum + (l.stars || 0), 0);
}

// Ноты с наибольшей долей ошибок (минимум 2 показа).
export function hardNotes(clef, limit = 6) {
  return Object.entries(state.stats)
    .filter(([key, st]) => key.startsWith(`${clef}:`) && st.seen >= 2 && st.correct < st.seen)
    .map(([key, st]) => ({ id: key.split(":")[1], rate: 1 - st.correct / st.seen, ms: st.ms }))
    .sort((a, b) => b.rate - a.rate || b.ms - a.ms)
    .slice(0, limit)
    .map((x) => x.id);
}

export function resetProgress() {
  const name = state.name;
  state = DEFAULTS();
  state.name = name;
  save();
}
