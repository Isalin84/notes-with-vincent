// Винсент: картинка-поза + облачко с репликой (печатается по буквам), похвала и подсказки.

import { poseSrc, poseAlt } from "../data/poses.js";
import { getState } from "./state.js";
import { sfx, speak } from "./audio.js";
import { NAMES, CLEFS, fullName, placeText, stepsFromAnchor, toPitch } from "./notes.js";

const reduceMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function esc(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export function fill(text) {
  const name = getState().name || "друг";
  return String(text).replace(/\{name\}/g, name);
}

// Разметка блока Винсента. size: "hero" | "dock" | "mini"
export function vincentHtml({ pose = "teacher", text = "", size = "dock", id = "" } = {}) {
  return `<div class="vincent vincent--${size}"${id ? ` id="${id}"` : ""}>
  <div class="vincent-stage"><img class="vincent-img" src="${poseSrc(pose)}" alt="${esc(poseAlt(pose))}" data-pose="${pose}" draggable="false"></div>
  <div class="bubble" role="status" aria-live="polite"><p class="bubble-text">${richText(fill(text))}</p></div>
</div>`;
}

// **жирный** → <b>, остальное экранируется.
function richText(text) {
  return esc(text).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
}

const timers = new WeakMap();

// Сменить позу и реплику. opts: { woof, track, instant }
export function say(host, pose, text, opts = {}) {
  if (!host) return;
  const img = host.querySelector(".vincent-img");
  const p = host.querySelector(".bubble-text");
  if (img && pose && img.dataset.pose !== pose) {
    const src = poseSrc(pose);
    img.dataset.pose = pose;
    img.alt = poseAlt(pose);
    if (!img.src.endsWith(src)) {
      img.classList.remove("is-pop");
      img.classList.add("is-swap");
      window.setTimeout(() => {
        img.src = src;
        img.classList.remove("is-swap");
        void img.offsetWidth;
        img.classList.add("is-pop");
      }, 140);
    } else {
      img.classList.remove("is-pop");
      void img.offsetWidth;
      img.classList.add("is-pop");
    }
  }
  if (p && text != null) {
    const html = richText(fill(text));
    clearInterval(timers.get(p));
    const bubble = host.querySelector(".bubble");
    bubble?.classList.remove("is-new");
    void bubble?.offsetWidth;
    bubble?.classList.add("is-new");
    if (opts.instant || reduceMotion()) {
      p.innerHTML = html;
    } else {
      typewrite(p, html);
    }
  }
  if (opts.woof) sfx(opts.woof === true ? "woof" : opts.woof);
  if (opts.track) speak(opts.track);
}

// Печать по буквам, не ломая теги.
function typewrite(el, html) {
  const tmp = document.createElement("div");
  tmp.innerHTML = html;
  const full = tmp.textContent;
  el.innerHTML = html;
  el.style.setProperty("--chars", full.length);
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push({ node: walker.currentNode, text: walker.currentNode.textContent });
  nodes.forEach((n) => (n.node.textContent = ""));
  let i = 0;
  let total = 0;
  const step = Math.max(1, Math.round(full.length / 60));
  const timer = setInterval(() => {
    total += step;
    let left = total;
    for (const n of nodes) {
      const take = Math.min(n.text.length, Math.max(0, left));
      n.node.textContent = n.text.slice(0, take);
      left -= n.text.length;
    }
    i += 1;
    if (total >= full.length) clearInterval(timer);
  }, 16);
  timers.set(el, timer);
}

// ——— Реплики ———

const PRAISE = [
  "Гав! Точно!",
  "Лапа вверх, {name}!",
  "Верно! Слышишь, как она звучит?",
  "Прямо в ноту!",
  "Браво, маэстро {name}!",
  "Да! Хвост сам виляет.",
  "Отлично! Эта нота теперь твоя.",
  "Именно так. Красиво звучит!",
  "Верно! Я бы сам лучше не сказал.",
];

const STREAK = {
  3: "Три подряд! Несу тебе косточку.",
  5: "Пять подряд! Ты читаешь ноты как настоящий музыкант.",
  8: "Восемь подряд! Я даже дирижировать перестал, просто слушаю.",
  12: "Двенадцать подряд, {name}! Это уже концерт.",
  20: "Двадцать подряд! Я пойду расскажу всем собакам во дворе.",
};

let praiseIndex = Math.floor(Math.random() * PRAISE.length);
export function praiseLine(streak) {
  if (STREAK[streak]) return { text: STREAK[streak], big: true };
  praiseIndex = (praiseIndex + 1 + Math.floor(Math.random() * 2)) % PRAISE.length;
  return { text: PRAISE[praiseIndex], big: false };
}

// Подсказка после ошибки: где нота и как до неё дошагать от «домика» ключа.
export function hintLine(id, clef) {
  const p = toPitch(id);
  if (p.alt) {
    // Нота со знаком: место на стане как у натуральной, плюс что делает знак.
    const natural = `${NAMES[p.step]}`;
    const sign = p.alt > 0 ? "**♯ диез** поднимает её на полтона: чёрная клавиша справа" : "**♭ бемоль** опускает её на полтона: чёрная клавиша слева";
    return `Это **${fullName(id)}**. Без знака здесь стояла бы ${natural}, а ${sign}. Сначала нажми знак, потом ноту.`;
  }
  const c = CLEFS[clef];
  const { chain } = stepsFromAnchor(id, clef);
  const anchorName = NAMES[toPitch(c.anchor).step];
  const anchorPlace = clef === "treble" ? "на второй линейке, там, где закручивается ключ" : "на четвёртой линейке, между двумя точками ключа";
  const target = `**${fullName(id)}**`;
  if (chain.length <= 1) return `Это ${target}. Она живёт ${anchorPlace}: это домик ключа.`;
  if (chain.length > 6) return `Это ${target}. Она ${placeText(id, clef)}.`;
  const dir = stepsFromAnchor(id, clef).dir > 0 ? "вверх" : "вниз";
  return `Это ${target}. Найди ${anchorName} ${anchorPlace}, и шагай ${dir}: ${chain.join(", ")}.`;
}

export const WRONG_OPENERS = ["Почти!", "Ой, не та.", "Хм, давай посмотрим.", "Не страшно!"];
let wrongIndex = 0;
export function wrongOpener() {
  wrongIndex = (wrongIndex + 1) % WRONG_OPENERS.length;
  return WRONG_OPENERS[wrongIndex];
}
