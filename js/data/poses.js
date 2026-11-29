// Позы Винсента. Файлы: public/assets/vincent/vincent-<id>.webp.
// AVAILABLE — какие файлы уже лежат в проекте (обновляет tools/convert-illustrations.sh).
// Если нужной позы ещё нет, показывается fallback — одна из готовых поз.

import { AVAILABLE_POSES } from "./manifest.js";

export const POSES = {
  teacher: { fallback: "teacher", alt: "Винсент слушает" },
  thinking: { fallback: "thinking", alt: "Винсент думает" },
  celebrate: { fallback: "celebrate", alt: "Винсент радуется" },
  wave: { fallback: "teacher", alt: "Винсент машет лапой" },
  point: { fallback: "teacher", alt: "Винсент показывает лапой" },
  jump: { fallback: "celebrate", alt: "Винсент прыгает от радости" },
  sleep: { fallback: "teacher", alt: "Винсент спит" },
  book: { fallback: "teacher", alt: "Винсент с книгой" },
  ball: { fallback: "jump", alt: "Винсент с мячом" },
  // Новые «музыкальные» позы — ТЗ в tasks/illustrations-spec.md
  conductor: { fallback: "point", alt: "Винсент дирижирует" },
  piano: { fallback: "teacher", alt: "Винсент играет на рояле" },
  headphones: { fallback: "thinking", alt: "Винсент в наушниках слушает музыку" },
  oops: { fallback: "thinking", alt: "Винсент смущённо прикрывает морду лапой" },
  catch: { fallback: "jump", alt: "Винсент в прыжке ловит ноту" },
  trophy: { fallback: "celebrate", alt: "Винсент с золотым кубком" },
  treble: { fallback: "point", alt: "Винсент обнимает скрипичный ключ" },
  bass: { fallback: "point", alt: "Винсент с басовым ключом" },
  metronome: { fallback: "thinking", alt: "Винсент смотрит на метроном" },
  sprint: { fallback: "ball", alt: "Винсент бежит наперегонки с часами" },
  bow: { fallback: "celebrate", alt: "Винсент кланяется на сцене" },
};

export function poseSrc(id) {
  let cur = id in POSES ? id : "teacher";
  const seen = new Set();
  while (!AVAILABLE_POSES.includes(cur) && !seen.has(cur)) {
    seen.add(cur);
    cur = POSES[cur]?.fallback || "teacher";
  }
  return `public/assets/vincent/vincent-${cur}.webp`;
}

export function poseAlt(id) {
  return POSES[id]?.alt || "Винсент";
}
