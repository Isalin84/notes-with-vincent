// Звук: концертный рояль (сэмплы Salamander Grand Piano, CC-BY 3.0, Alexander Holm),
// эффекты Pixabay и запасной синтезатор. Всё через один AudioContext.

import { midi as midiOf } from "./notes.js";

const PIANO_SAMPLES = ["A1", "C2", "Ds2", "Fs2", "A2", "C3", "Ds3", "Fs3", "A3", "C4", "Ds4", "Fs4", "A4", "C5", "Ds5", "Fs5", "A5", "C6", "Ds6", "Fs6", "A6", "C7"];
const SAMPLE_SEMI = { C: 0, Ds: 3, Fs: 6, A: 9 };
const sampleMidi = (name) => {
  const m = /^([A-Z]s?)(\d)$/.exec(name);
  return 12 * (Number(m[2]) + 1) + SAMPLE_SEMI[m[1]];
};

// Громкость эффектов выровнена на слух по mean-уровню файлов.
const SFX_GAIN = {
  click: 0.5, correct: 1.0, wrong: 0.45, points: 1.1, "stage-done": 0.9, "lesson-done": 0.9, sticker: 0.8,
  woof: 0.55, "woof-double": 0.5, sparkle: 0.45, whoosh: 0.6, tick: 0.9, "game-start": 0.5,
  "life-lost": 0.5, unlock: 0.45, star: 0.45, "game-over": 0.45,
};

let ctx = null;
let master, pianoBus, sfxBus, reverbSend;
let soundOn = true;
const pianoBuffers = new Map();
const sfxBuffers = new Map();
let pianoLoading = null;
const sfxLoading = new Map();
const base = new URL("../../public/", import.meta.url);

function ensureContext() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC({ latencyHint: "interactive" });
  master = ctx.createGain();
  master.gain.value = 0.9;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.ratio.value = 3;
  comp.attack.value = 0.004;
  comp.release.value = 0.2;
  master.connect(comp).connect(ctx.destination);

  pianoBus = ctx.createGain();
  pianoBus.gain.value = 0.85;
  sfxBus = ctx.createGain();
  sfxBus.gain.value = 0.9;
  pianoBus.connect(master);
  sfxBus.connect(master);

  // Небольшой «зал»: синтетический импульс реверберации.
  const convolver = ctx.createConvolver();
  convolver.buffer = makeImpulse(ctx, 2.2, 2.6);
  reverbSend = ctx.createGain();
  reverbSend.gain.value = 0.22;
  pianoBus.connect(reverbSend).connect(convolver).connect(master);
  return ctx;
}

function makeImpulse(context, seconds, decay) {
  const rate = context.sampleRate;
  const len = Math.floor(rate * seconds);
  const buf = context.createBuffer(2, len, rate);
  for (let ch = 0; ch < 2; ch += 1) {
    const data = buf.getChannelData(ch);
    for (let i = 0; i < len; i += 1) {
      const t = i / len;
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, decay) * (i < rate * 0.012 ? i / (rate * 0.012) : 1);
    }
  }
  return buf;
}

async function fetchBuffer(path) {
  const res = await fetch(new URL(path, base));
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  const data = await res.arrayBuffer();
  return await new Promise((resolve, reject) => ctx.decodeAudioData(data, resolve, reject));
}

// Вызывать из обработчика жеста пользователя (iOS разблокирует звук только так).
export function unlockAudio() {
  const c = ensureContext();
  if (!c) return;
  if (c.state === "suspended") c.resume().catch(() => {});
  loadPiano();
}

export function loadPiano() {
  if (!ensureContext()) return Promise.resolve();
  pianoLoading ||= Promise.all(
    PIANO_SAMPLES.map((name) =>
      fetchBuffer(`audio/piano/${name}.mp3`)
        .then((buf) => pianoBuffers.set(sampleMidi(name), buf))
        .catch(() => {}),
    ),
  );
  return pianoLoading;
}

export function pianoReady() {
  return pianoBuffers.size > 0;
}

export function setSoundOn(value) {
  soundOn = Boolean(value);
  if (ctx) master.gain.setTargetAtTime(soundOn ? 0.9 : 0, ctx.currentTime, 0.02);
}

export function isSoundOn() {
  return soundOn;
}

function nearestSample(m) {
  let best = null;
  let bestDist = Infinity;
  for (const key of pianoBuffers.keys()) {
    const d = Math.abs(key - m);
    if (d < bestDist) {
      best = key;
      bestDist = d;
    }
  }
  return best;
}

// Сыграть ноту. note — id «C4», объект высоты или MIDI-номер.
// opts: { duration (с), velocity 0..1, when (с от сейчас) }
export function playNote(note, { duration = 1.8, velocity = 0.8, when = 0 } = {}) {
  if (!soundOn) return;
  const c = ensureContext();
  if (!c) return;
  if (c.state === "suspended") c.resume().catch(() => {});
  const m = typeof note === "number" ? note : midiOf(note);
  const t0 = c.currentTime + when + 0.005;
  const sm = nearestSample(m);
  if (sm == null) {
    synthNote(m, t0, duration, velocity);
    loadPiano();
    return;
  }
  const src = c.createBufferSource();
  src.buffer = pianoBuffers.get(sm);
  src.playbackRate.value = Math.pow(2, (m - sm) / 12);
  const gain = c.createGain();
  const peak = 0.25 + velocity * 0.75;
  gain.gain.setValueAtTime(peak, t0);
  gain.gain.setValueAtTime(peak, t0 + duration);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration + 0.9);
  src.connect(gain).connect(pianoBus);
  src.start(t0);
  src.stop(t0 + duration + 1);
}

// Сыграть несколько нот подряд (арпеджио) или вместе (gap = 0).
export function playSequence(notes, { gap = 0.22, duration = 1.2, velocity = 0.7 } = {}) {
  notes.forEach((n, i) => playNote(n, { when: i * gap, duration, velocity }));
}

function synthNote(m, t0, duration, velocity) {
  const freq = 440 * Math.pow(2, (m - 69) / 12);
  const osc = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "triangle";
  osc2.type = "sine";
  osc.frequency.value = freq;
  osc2.frequency.value = freq * 2;
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(0.3 * velocity, t0 + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + Math.min(duration, 1.5) + 0.4);
  osc.connect(gain);
  osc2.connect(gain);
  gain.connect(pianoBus);
  osc.start(t0);
  osc2.start(t0);
  osc.stop(t0 + duration + 0.5);
  osc2.stop(t0 + duration + 0.5);
}

function loadSfx(name) {
  if (!sfxLoading.has(name)) {
    sfxLoading.set(
      name,
      fetchBuffer(`sfx/${name}.mp3`)
        .then((buf) => sfxBuffers.set(name, buf))
        .catch(() => sfxBuffers.set(name, null)),
    );
  }
  return sfxLoading.get(name);
}

export function preloadSfx(names = Object.keys(SFX_GAIN)) {
  if (!ensureContext()) return;
  names.forEach(loadSfx);
}

export function sfx(name, { volume = 1, when = 0 } = {}) {
  if (!soundOn) return;
  const c = ensureContext();
  if (!c) return;
  if (c.state === "suspended") c.resume().catch(() => {});
  const buf = sfxBuffers.get(name);
  if (buf === undefined) {
    loadSfx(name).then(() => sfx(name, { volume, when }));
    return;
  }
  if (buf === null) {
    tone(name === "wrong" || name === "life-lost" ? "bad" : "good");
    return;
  }
  const src = c.createBufferSource();
  src.buffer = buf;
  const gain = c.createGain();
  gain.gain.value = (SFX_GAIN[name] ?? 0.7) * volume;
  src.connect(gain).connect(sfxBus);
  src.start(c.currentTime + when);
}

export function tone(kind = "click") {
  if (!soundOn || !ensureContext()) return;
  const now = ctx.currentTime;
  const notes = kind === "good" ? [523.25, 659.25, 783.99] : kind === "bad" ? [180, 145] : [420];
  notes.forEach((frequency, index) => {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = kind === "bad" ? "sawtooth" : "sine";
    o.frequency.value = frequency;
    g.gain.setValueAtTime(0.0001, now + index * 0.08);
    g.gain.exponentialRampToValueAtTime(0.1, now + index * 0.08 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + index * 0.08 + 0.14);
    o.connect(g).connect(sfxBus);
    o.start(now + index * 0.08);
    o.stop(now + index * 0.08 + 0.15);
  });
}

// Озвучка реплик (на будущее): public/audio/voice/<track>.mp3. Играют только дорожки из этого списка,
// чтобы не было лишних 404; новые записи добавлять сюда и в tasks/audio-spec.md.
const VOICE_TRACKS = new Set([]);
let voiceAudio = null;
export function speak(track) {
  if (!soundOn || !track || !VOICE_TRACKS.has(track)) return;
  if (voiceAudio) voiceAudio.pause();
  voiceAudio = new Audio(new URL(`audio/voice/${track}.mp3`, base));
  voiceAudio.play().catch(() => {});
}
