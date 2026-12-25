#!/usr/bin/env bash
# Tout ce qu'il faut pour monter un reel, une seule fois par machine (environ 2 minutes).
# Relancer ne refait que ce qui manque. Tout va dans ~/.cache/ep-montage, rien dans le dépôt.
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
venv & a=$!; voix & b=$!; images & c=$!; web & d=$!; francais & e=$!
wait $a; wait $b; wait $c; wait $d; wait $e
[ -d "$ICI/../../node_modules/playwright" ] || (cd "$ICI/../.." && npm ci --ignore-scripts --no-audit --no-fund >/dev/null)
echo "PRET"
