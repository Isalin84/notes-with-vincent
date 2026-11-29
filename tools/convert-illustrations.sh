#!/bin/sh
# Конвертирует PNG от ChatGPT из public/assets/incoming/ в webp и обновляет js/data/manifest.js.
# vincent-*.png → public/assets/vincent/, og-preview.png → public/assets/og-preview.jpg, остальное → public/assets/illustrations/.
set -e
cd "$(dirname "$0")/.."
IN=public/assets/incoming
mkdir -p "$IN" public/assets/vincent public/assets/illustrations
for f in "$IN"/*.png; do
  [ -e "$f" ] || continue
  name=$(basename "$f" .png)
  case "$name" in
    og-preview) sips -s format jpeg -s formatOptions 82 "$f" --out public/assets/og-preview.jpg >/dev/null; echo "og-preview.jpg" ;;
    vincent-*) out=public/assets/vincent/$name.webp ;;
    *) out=public/assets/illustrations/$name.webp ;;
  esac
  [ "$name" = "og-preview" ] && continue
  if [ ! -e "$out" ] || [ "$f" -nt "$out" ]; then
    cwebp -quiet -q 84 -alpha_q 90 -resize 640 0 "$f" -o "$out"
    echo "$out"
  fi
done
poses=$(ls public/assets/vincent/vincent-*.webp 2>/dev/null | sed 's#.*/vincent-##; s#\.webp##' | sort | awk '{printf "%s\"%s\"", (NR>1?", ":""), $0}')
art=$(ls public/assets/illustrations/*.webp 2>/dev/null | sed 's#.*/##; s#\.webp##' | sort | awk '{printf "%s\"%s\"", (NR>1?", ":""), $0}')
cat > js/data/manifest.js <<JS
// Генерируется tools/convert-illustrations.sh — какие картинки уже есть в проекте.
export const AVAILABLE_POSES = [$poses];
export const AVAILABLE_ART = [$art];
JS
echo "manifest: $(echo "$poses" | tr ',' '\n' | wc -l | tr -d ' ') poses, $(echo "$art" | tr ',' '\n' | wc -l | tr -d ' ') art"
