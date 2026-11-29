// Общие кусочки интерфейса: верхняя панель экрана, тост, вручение наклейки, салют из нот.

import { AVAILABLE_ART } from "../data/manifest.js";
import { stickerById, STICKERS } from "../data/rewards.js";
import { addSticker, getState } from "./state.js";
import { sfx } from "./audio.js";
import { esc } from "./vincent.js";

export const reduceMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function artHtml(art, emoji, cls = "") {
  if (AVAILABLE_ART.includes(art)) return `<img class="art ${cls}" src="public/assets/illustrations/${art}.webp" alt="" draggable="false">`;
  return `<span class="art art-emoji ${cls}" aria-hidden="true">${emoji}</span>`;
}

// Панель экрана: «назад», заголовок, слот справа (косточки или таймер).
export function topBar({ title = "", back = "#/", right = "" } = {}) {
  const bones = getState().bones || 0;
  return `<header class="screen-top">
  <a class="icon-btn back-btn" href="${back}" aria-label="Назад"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></a>
  <h1 class="screen-title">${esc(title)}</h1>
  <div class="screen-right">${right || `<span class="chip chip-bones" title="Косточки"><span aria-hidden="true">🦴</span><b data-bones>${bones}</b></span>`}</div>
</header>`;
}

export function refreshBones(root = document) {
  const v = getState().bones || 0;
  root.querySelectorAll("[data-bones]").forEach((el) => {
    if (el.textContent !== String(v)) {
      el.textContent = v;
      el.parentElement?.classList.remove("is-bump");
      void el.parentElement?.offsetWidth;
      el.parentElement?.classList.add("is-bump");
    }
  });
}

let toastTimer;
export function toast(text, { icon = "" } = {}) {
  let el = document.querySelector(".toast");
  if (!el) {
    el = document.createElement("div");
    el.className = "toast";
    el.setAttribute("role", "status");
    document.body.append(el);
  }
  el.innerHTML = `${icon ? `<span class="toast-icon">${icon}</span>` : ""}<span>${esc(text)}</span>`;
  el.classList.add("is-on");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("is-on"), 2600);
}

// Вручить наклейку (один раз). Показывает карточку поверх экрана.
const awardQueue = [];
let awardShowing = false;

export function award(id) {
  const s = stickerById(id);
  if (!s || !addSticker(id)) return false;
  awardQueue.push(s);
  if (!awardShowing) {
    awardShowing = true;
    setTimeout(showNextAward, 1500);
  }
  return true;
}

function showNextAward() {
  const s = awardQueue.shift();
  if (!s) {
    awardShowing = false;
    return;
  }
  {
    sfx("sticker");
    const layer = document.createElement("div");
    layer.className = "award-layer";
    layer.innerHTML = `<div class="award-card" role="dialog" aria-label="Новая наклейка">
      <div class="award-rays" aria-hidden="true"></div>
      ${artHtml(s.art, s.emoji, "award-art")}
      <p class="award-kicker">Новая наклейка на полку</p>
      <h2 class="award-title">${esc(s.title)}</h2>
      <p class="award-how">${esc(s.how)}</p>
      <button class="btn btn-gold" type="button">Ура!</button>
    </div>`;
    document.body.append(layer);
    let closed = false;
    const close = () => {
      if (closed) return;
      closed = true;
      layer.classList.add("is-out");
      setTimeout(() => {
        layer.remove();
        setTimeout(showNextAward, 250);
      }, 260);
    };
    layer.querySelector("button").addEventListener("click", close);
    layer.addEventListener("click", (e) => e.target === layer && close());
    layer.addEventListener("keydown", (e) => e.key === "Escape" && close());
    layer.querySelector("button").focus();
    burst(window.innerWidth / 2, window.innerHeight / 2.4, 26);
  }
}

export function checkMetaAwards() {
  const st = getState();
  if ((st.bones || 0) >= 100) award("bones-100");
  if ((st.streak?.days || 0) >= 3) award("days-3");
}

export const STICKER_COUNT = STICKERS.length;

// Салют из нотных значков и звёздочек из точки (x, y) в координатах окна.
const BURST_GLYPHS = ["♪", "♫", "♩", "✦", "★", "♬"];
export function burst(x, y, count = 14) {
  if (reduceMotion()) return;
  const layer = document.createElement("div");
  layer.className = "burst";
  layer.style.left = `${x}px`;
  layer.style.top = `${y}px`;
  for (let i = 0; i < count; i += 1) {
    const s = document.createElement("span");
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.5;
    const dist = 60 + Math.random() * 90;
    s.textContent = BURST_GLYPHS[i % BURST_GLYPHS.length];
    s.style.setProperty("--dx", `${Math.cos(angle) * dist}px`);
    s.style.setProperty("--dy", `${Math.sin(angle) * dist - 30}px`);
    s.style.setProperty("--rot", `${(Math.random() - 0.5) * 120}deg`);
    s.style.setProperty("--gem", `var(--gem-${i % 7})`);
    s.style.animationDelay = `${Math.random() * 80}ms`;
    layer.append(s);
  }
  document.body.append(layer);
  setTimeout(() => layer.remove(), 1300);
}

export function burstFrom(el, count) {
  if (!el) return;
  const r = el.getBoundingClientRect();
  burst(r.left + r.width / 2, r.top + r.height / 2, count);
}

export function starsHtml(n, max = 3) {
  let out = "";
  for (let i = 0; i < max; i += 1) out += `<span class="star${i < n ? " is-on" : ""}" aria-hidden="true">★</span>`;
  return `<span class="stars" aria-label="${n} из ${max} звёзд">${out}</span>`;
}
