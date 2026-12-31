#!/usr/bin/env bash
# Le nécessaire du plateau, 1 fois par machine. Tout va dans ~/.cache/ep-montage, rien dans le dépôt.
set -euo pipefail
C="$HOME/.cache/ep-montage"; mkdir -p "$C/modeles"
[ -x "$C/venv/bin/python" ] || python3 -m venv "$C/venv"
"$C/venv/bin/python" -c "import cv2, numpy, onnxruntime" 2>/dev/null || "$C/venv/bin/pip" -q install numpy opencv-python-headless onnxruntime
[ -s "$C/modeles/rvm.onnx" ] || curl -fsSL --retry 4 -o "$C/modeles/rvm.onnx" https://github.com/PeterL1n/RobustVideoMatting/releases/download/v1.0.0/rvm_mobilenetv3_fp32.onnx
[ -s "$C/modeles/yunet.onnx" ] || curl -fsSL --retry 4 -o "$C/modeles/yunet.onnx" https://media.githubusercontent.com/media/opencv/opencv_zoo/main/models/face_detection_yunet/face_detection_yunet_2023mar.onnx
echo PRET
