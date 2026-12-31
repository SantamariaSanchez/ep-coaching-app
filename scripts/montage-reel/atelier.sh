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
entier() { [ -e "$S/$1" ] && return; depot "$2" "$3" "$4"; rm -rf "$T/$3/.git"; cp -r "$T/$3" "$S/$1"; }  # un dépôt qui est un skill à lui seul
corbin() { [ -e "$S/$1" ] && return; depot corbinsylk "$1-skill" "$2"; bash "$T/$1-skill/install.sh" >/dev/null; }
controle() {
  [ -e "$S/ffmpeg-skill" ] && return; depot kajisho5 ffmpeg-skill d41d3cb0da9629a96decf229e132b73858e2a42e; mkdir -p "$S/ffmpeg-skill"; cp "$T/ffmpeg-skill/LICENSE" "$S/ffmpeg-skill/"
  # Sa description se déclenche sur toute vidéo : ici il ne fait que contrôler, c'est monter-un-reel qui monte.
  printf '%s\n' '---' 'name: ffmpeg-skill' 'description: Contrôle un fichier vidéo fini (format, son, image). Ne sert pas à monter un reel.' '---' '' '`~/.cache/ep-montage/ffmpeg-skill/node_modules/.bin/ffmpeg-skill check reel.mp4 --platform reels`' > "$S/ffmpeg-skill/SKILL.md"
}
gsap; reels; react; controle
corbin analyzer 01d9d26ef0954b4b89bf5d330c62a74a0eee8b4e; corbin clipper 8a713f20ce638f64b1e26ff108ed7e4d1cdfea60
entier video-shotcraft Vincentwei1021 video-shotcraft 7c8f06b6720833a48809f2201d8085b78fa4a486
[ "${1:-}" = skills ] && { echo PRET; exit; }
command -v uv >/dev/null || { echo "uv manque"; exit 1; }
P="$HOME/.cache/reels-edit/venv"; [ -x "$P/bin/python" ] && "$P/bin/python" -c "import cv2, mediapipe, faster_whisper, scipy" 2>/dev/null || { uv venv -q --clear --python 3.11 "$P"; uv pip install -q --python "$P/bin/python" "faster-whisper>=1.0" "mediapipe==0.10.21" "opencv-python-headless>=4.8,<4.12" "numpy<2.3" "scipy>=1.11" pillow fonttools brotli; }
P="$C/blender/venv"; [ -d "$P" ] && "$P/bin/python" -c "import bpy" 2>/dev/null || { uv venv -q --clear --python 3.13 "$P"; uv pip install -q --python "$P/bin/python" bpy==5.3.1 mcp-for-blender==2.7.1; }
P="$C/outils/venv"; [ -d "$P" ] && "$P/bin/python" -c "import whisper, rembg, scenedetect" 2>/dev/null || { uv venv -q --clear --python 3.13 "$P"; uv pip install -q --python "$P/bin/python" --index-url https://download.pytorch.org/whl/cpu torch; uv pip install -q --python "$P/bin/python" openai-whisper==20250625 "rembg[cpu]==2.0.100" auto-editor==31.14.0 "scenedetect[opencv-headless]==0.7.4"; }
[ -x "$C/ffmpeg-skill/node_modules/.bin/ffmpeg-skill" ] || npm install --silent --no-audit --no-fund --prefix "$C/ffmpeg-skill" ffmpeg-skill@5.6.11
command -v graphify >/dev/null || { uv tool install -q graphifyy==0.9.139; "$HOME/.local/bin/graphify" install >/dev/null; }
command -v rtk >/dev/null || [ -x "$HOME/.cargo/bin/rtk" ] || cargo install -q --locked --git https://github.com/rtk-ai/rtk --tag v0.49.0
echo PRET
