#!/usr/bin/env bash
# Les outils de montage demandés par Emmanuel le 31/12/2026, une fois par machine. À quoi sert chacun : ATELIER.md.
# Relancer ne refait que ce qui manque. « atelier.sh skills » : seulement les skills (quelques secondes), sans Blender, Whisper et compagnie (2 Go).
# Tout va dans ~/.cache et ~/.claude/skills, rien dans le dépôt.
set -euo pipefail
C="$HOME/.cache/ep-montage"; S="$HOME/.claude/skills"; ICI="$(cd "$(dirname "$0")" && pwd)"; T="$(mktemp -d)"; trap 'rm -rf "$T"' EXIT
mkdir -p "$C" "$S"
depot() {  # propriétaire/nom, version lue et vérifiée le 31/12/2026
  git init -q "$T/$2" && git -C "$T/$2" remote add origin "https://github.com/$1/$2" && git -C "$T/$2" fetch -q --depth 1 --filter=blob:none origin "$3" && { [ -z "${4:-}" ] || git -C "$T/$2" sparse-checkout set --no-cone "$4" "${5:-$4}" "${6:-$4}"; } && git -C "$T/$2" checkout -q FETCH_HEAD
}
gsap() { [ -e "$S/gsap-core" ] && return; depot greensock gsap-skills aed9cfd3277740755f6bfc1155c7aa645403b760; cp -r --update=none "$T"/gsap-skills/skills/gsap-* "$S/"; }
reels() {
  if [ ! -e "$S/reels-shared" ]; then depot ryansimmpson reels-edit c33f068b934e1f908658e36d9517f845531f61b9; REELS_HOME="$C/reels" "$T/reels-edit/install.sh" --skills-only >/dev/null; fi
  # Son détourage est fait pour Mac (Apple Vision). Le nôtre prend sa place, sous le nom que Reels Edit attend.
  local b="$HOME/.cache/reels-edit/bin" h; mkdir -p "$b"; h="$(md5sum "$S/reels-shared/tools/cleanmatte.swift" | cut -c1-8)"
  [ "$(uname)" = Darwin ] || install -m 755 "$ICI/detourage_linux.py" "$b/cleanmatte-$h"
}
react() { [ -d "$C/react-bits/ts-default" ] && [ -e "$S/react-bits" ] && return; depot DavidHDev react-bits 9dccc7e0f435e05c78c1464bce375cd37281b7d1 /src/ts-default/ /skills/ /LICENSE.md; mkdir -p "$C/react-bits"; cp -r "$T/react-bits/src/ts-default" "$T/react-bits/LICENSE.md" "$C/react-bits/"; cp -r --update=none "$T/react-bits/skills/react-bits" "$S/"; }
gsap; reels; react
[ "${1:-}" = skills ] && { echo PRET; exit; }
command -v uv >/dev/null || { echo "uv manque"; exit 1; }
P="$HOME/.cache/reels-edit/venv"; [ -x "$P/bin/python" ] && "$P/bin/python" -c "import cv2, mediapipe, faster_whisper, scipy" 2>/dev/null || { uv venv -q --clear --python 3.11 "$P"; uv pip install -q --python "$P/bin/python" "faster-whisper>=1.0" "mediapipe==0.10.21" "opencv-python-headless>=4.8,<4.12" "numpy<2.3" "scipy>=1.11" pillow fonttools brotli; }
P="$C/blender/venv"; [ -d "$P" ] && "$P/bin/python" -c "import bpy" 2>/dev/null || { uv venv -q --clear --python 3.13 "$P"; uv pip install -q --python "$P/bin/python" bpy==5.3.1 mcp-for-blender==2.7.1; }
P="$C/outils/venv"; [ -d "$P" ] && "$P/bin/python" -c "import whisper, rembg, scenedetect" 2>/dev/null || { uv venv -q --clear --python 3.13 "$P"; uv pip install -q --python "$P/bin/python" --index-url https://download.pytorch.org/whl/cpu torch; uv pip install -q --python "$P/bin/python" openai-whisper==20250625 "rembg[cpu]==2.0.100" auto-editor==31.14.0 "scenedetect[opencv-headless]==0.7.4"; }
echo PRET
