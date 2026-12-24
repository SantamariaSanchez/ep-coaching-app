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
  "$C/venv/bin/python" -c "import cv2, mediapipe, numpy, sherpa_onnx" 2>/dev/null || "$C/venv/bin/pip" -q install numpy opencv-python-headless mediapipe sherpa-onnx
}
voix() {
  local d=sherpa-onnx-nemo-parakeet-tdt-0.6b-v3-int8
  [ -f "$C/modeles/$d/tokens.txt" ] && return
  curl -fsSL --retry 4 "https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/$d.tar.bz2" | tar xj -C "$C/modeles"
}
images() {
  [ -s "$C/modeles/yunet.onnx" ] || curl -fsSL --retry 4 -o "$C/modeles/yunet.onnx" https://media.githubusercontent.com/media/opencv/opencv_zoo/main/models/face_detection_yunet/face_detection_yunet_2023mar.onnx
  [ -s "$C/modeles/selfie.tflite" ] || curl -fsSL --retry 4 -o "$C/modeles/selfie.tflite" https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite
}
venv & a=$!; voix & b=$!; images & c=$!
wait $a; wait $b; wait $c
[ -d "$ICI/../../node_modules/playwright" ] || (cd "$ICI/../.." && npm ci --ignore-scripts --no-audit --no-fund >/dev/null)
echo "PRET"
