#!/usr/bin/env bash
# Tout ce qu'il faut pour monter un reel, une seule fois par machine (environ 2 minutes).
# Relancer ne refait que ce qui manque. « installer.sh musique » ajoute de quoi fabriquer des musiques.
# Tout va dans ~/.cache/ep-montage, rien dans le dépôt.
set -euo pipefail
C="$HOME/.cache/ep-montage"; ICI="$(cd "$(dirname "$0")" && pwd)"; mkdir -p "$C/modeles"
command -v ffmpeg >/dev/null || { echo "ffmpeg manque : apt-get install -y ffmpeg"; exit 1; }
# Le détourage de la personne en a besoin.
ldconfig -p | grep -q libEGL.so.1 || { apt-get install -y -qq libegl1 libgles2 || { apt-get update -qq && apt-get install -y -qq libegl1 libgles2; }; } >/dev/null 2>&1
venv() {
  [ -x "$C/venv/bin/python" ] || python3 -m venv "$C/venv"
  "$C/venv/bin/python" -c "import cv2, mediapipe, numpy, sherpa_onnx, onnxruntime, fontTools, brotli, skia" 2>/dev/null || "$C/venv/bin/pip" -q install numpy opencv-python-headless mediapipe sherpa-onnx onnxruntime fonttools brotli skia-python
}
voix() {
  local d=sherpa-onnx-nemo-parakeet-tdt-0.6b-v3-int8
  [ -f "$C/modeles/$d/tokens.txt" ] && return
  curl -fsSL --retry 4 "https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/$d.tar.bz2" | tar xj -C "$C/modeles"
}
francais() {
  local d=sherpa-onnx-whisper-turbo
  [ -f "$C/modeles/$d/turbo-tokens.txt" ] && return
  curl -fsSL --retry 4 "https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/$d.tar.bz2" | tar xj -C "$C/modeles"
}
images() {
  # Détourage rapide de la série (licence GPL-3.0 : on s'en sert comme outil, on ne le redistribue pas).
  [ -s "$C/modeles/rvm.onnx" ] || curl -fsSL --retry 4 -o "$C/modeles/rvm.onnx" https://github.com/PeterL1n/RobustVideoMatting/releases/download/v1.0.0/rvm_mobilenetv3_fp32.onnx
  [ -s "$C/modeles/isnet.onnx" ] || { curl -fsSL --retry 4 -o "$C/modeles/isnet.tmp" https://github.com/danielgatis/rembg/releases/download/v0.0.0/isnet-general-use.onnx && mv "$C/modeles/isnet.tmp" "$C/modeles/isnet.onnx"; }
  [ -s "$C/modeles/yunet.onnx" ] || curl -fsSL --retry 4 -o "$C/modeles/yunet.onnx" https://media.githubusercontent.com/media/opencv/opencv_zoo/main/models/face_detection_yunet/face_detection_yunet_2023mar.onnx
  [ -s "$C/modeles/selfie.tflite" ] || curl -fsSL --retry 4 -o "$C/modeles/selfie.tflite" https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite
}
web() {
  [ -d "$C/web/node_modules/@fontsource/space-grotesk" ] && return
  mkdir -p "$C/web" && cd "$C/web" && { [ -f package.json ] || npm init -y >/dev/null; }
  npm i --ignore-scripts --legacy-peer-deps --no-audit --no-fund three@0.188.0 gsap@3.15.1 world-atlas@2.0.2 topojson-client@3.1.0 \
    animejs@5.1.0 lottie-web@5.13.0 flubber@0.4.2 opentype.js@2.0.2 matter-js@0.20.0 simplex-noise@4.0.3 lucide-static@1.96.0 \
    p5@2.4.0 motion@15.0.3 ogl@1.0.11 @babylonjs/core@9.40.0 @fontsource/instrument-sans@5.3.1 @fontsource/schibsted-grotesk@5.3.1 @fontsource/funnel-display@5.3.1 @fontsource/libre-caslon-condensed@5.3.2 @fontsource/valley-sans@5.3.2 @fontsource/scoutie-sans@5.3.3 @fontsource/isometra@5.3.2 \
    troika-three-text@0.54.0 three-bvh-csg@0.0.19 three-mesh-bvh@0.10.1 postprocessing@6.39.6 gl-transitions@3.9.0 @paper-design/shaders@0.0.84 pixi.js@8.24.0 canvas-confetti@1.9.4 roughjs@4.6.6 d3@7.9.2 @chenglou/pretext@1.0.0 @theatre/core@0.7.2 @rive-app/canvas@2.61.0 @lottiefiles/dotlottie-web@0.85.0 @phosphor-icons/core@2.1.1 @tabler/icons@3.61.0 simple-icons@16.41.0 @twemoji/svg@15.0.0 @fontsource/instrument-serif@5.3.1 @fontsource/bricolage-grotesque@5.3.2 @fontsource/dm-serif-display@5.3.1 @fontsource/playfair-display@5.3.1 @fontsource/anton@5.3.1 @fontsource/archivo-black@5.3.1 @fontsource/bebas-neue@5.3.1 @fontsource/space-grotesk@5.3.1 >/dev/null
}
son() {
  # Bruitages : kit Wyzowl, CC0 (aucun crédit à donner). Les musiques, elles, sont dans le dépôt (musiques/).
  [ -s "$C/sons/sounds.json" ] && return
  rm -rf "$C/sfx-kit" && git clone -q --depth 1 https://github.com/wyzowl/sfx-kit "$C/sfx-kit"
  mkdir -p "$C/sons" && cp -r "$C/sfx-kit/sounds" "$C/sfx-kit/LICENSE" "$C/sons/" && cp "$C/sfx-kit/sounds.json" "$C/sons/" && rm -rf "$C/sfx-kit"
}
musique() {
  # Seulement pour fabriquer une nouvelle ambiance : ACE-Step (MIT), 5,5 Go, 2 minutes.
  local m="$C/musique" f; mkdir -p "$m/modeles"
  [ -x "$m/acestep.cpp/build/ace-synth" ] || { [ -d "$m/acestep.cpp" ] || git clone -q --depth 1 --recurse-submodules https://github.com/ServeurpersoCom/acestep.cpp "$m/acestep.cpp"; sed -i 's#int n = (int) std::thread::hardware_concurrency() / 2;#int n = getenv("ACE_THREADS") ? atoi(getenv("ACE_THREADS")) : (int) std::thread::hardware_concurrency() / 2;#' "$m/acestep.cpp/src/backend.h"; cmake -S "$m/acestep.cpp" -B "$m/acestep.cpp/build" -DCMAKE_BUILD_TYPE=Release >/dev/null && cmake --build "$m/acestep.cpp/build" --target ace-synth ace-lm -j4 >/dev/null; }
  for f in acestep-v15-turbo-Q8_0 Qwen3-Embedding-0.6B-Q8_0 vae-BF16 acestep-5Hz-lm-1.7B-Q8_0; do
    [ -s "$m/modeles/$f.gguf" ] || curl -fsSL --retry 4 -o "$m/modeles/$f.gguf" "https://huggingface.co/Serveurperso/ACE-Step-1.5-GGUF/resolve/main/$f.gguf"
  done
}
skills() {
  # Cités dans les transcriptions d'Emmanuel, licence MIT : kit Herk (reels, récit visuel, cartes) et reanimate (refaire un mouvement vu dans une vidéo). Rien n'est lancé, on copie seulement.
  local s="$HOME/.claude/skills" t q; mkdir -p "$s"
  [ -d "$s/short-form-edit" ] && [ -d "$s/reanimate" ] && [ -d "$s/antialgorithm" ] && return
  t="$(mktemp -d)"
  git clone -q --depth 1 https://github.com/nateherkai/herk-edit-kit "$t/herk" && for q in short-form-edit video-storytelling hyperframes-video-beats style-library motion-showreel; do [ -e "$s/$q" ] || cp -r "$t/herk/.claude/skills/$q" "$s/"; done
  git clone -q --depth 1 https://github.com/NiazMorshed2007/reanimate "$t/re" && { [ -e "$s/reanimate" ] || cp -r "$t/re/skills/reanimate" "$s/"; }
  # antialgorithm (MIT) : tient le carnet des idées déjà utilisées, pour ne pas refaire 2 fois le même montage.
  git clone -q --depth 1 https://github.com/mankidev/antialgorithm "$t/anti" && { [ -e "$s/antialgorithm" ] || { q="$(dirname "$(find "$t/anti" -name SKILL.md | head -1)")"; cp -r "$q" "$s/antialgorithm"; rm -rf "$s/antialgorithm/.git"; }; }
  rm -rf "$t"
}
outils() {
  # Les 4 dépôts cités dans la vidéo d'ariane.gif (31/12/2026). HyperFrames et Remotion sont déjà là en skills ; restent video-use (MIT) et Manim (MIT).
  # video-use sert de guide (règles de coupe et de rythme) : sa transcription demande une clé payante, la nôtre suffit.
  local s="$HOME/.claude/skills" v="$C/video-use" commit=43cfc56
  mkdir -p "$s"
  [ -f "$v/SKILL.md" ] || { git clone -q https://github.com/browser-use/video-use "$v" && git -C "$v" checkout -q "$commit"; }
  [ -e "$s/video-use" ] || ln -s "$v" "$s/video-use"
  [ -e "$s/manim-video" ] || ln -s "$v/skills/manim-video" "$s/manim-video"
  # Manim dans son propre environnement : il ne touche pas aux versions du moteur.
  "$C/manim/bin/python" -c "import manim" 2>/dev/null && return
  { apt-get install -y -qq libpango1.0-dev || { apt-get update -qq && apt-get install -y -qq libpango1.0-dev; }; } >/dev/null 2>&1
  [ -x "$C/manim/bin/python" ] || python3 -m venv "$C/manim"
  "$C/manim/bin/python" -m pip -q install "manim==0.22.1"
}
[ "${1:-}" = musique ] && { musique; echo "PRET"; exit; }
venv & a=$!; voix & b=$!; images & c=$!; web & d=$!; francais & e=$!; son & f=$!; skills & g=$!; outils & h=$!
wait $a; wait $b; wait $c; wait $d; wait $e; wait $f; wait $g || echo "skills en plus : non installés, sans gravité"; wait $h || echo "video-use ou Manim : non installé, sans gravité"
[ -d "$ICI/../../node_modules/playwright" ] || (cd "$ICI/../.." && npm ci --ignore-scripts --no-audit --no-fund >/dev/null)
echo "PRET"
