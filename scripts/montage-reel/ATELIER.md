# L'atelier : les outils demandés par Emmanuel (31/12/2026)

`bash scripts/montage-reel/atelier.sh` remet tout en place. `atelier.sh skills` ne pose que les skills, en quelques secondes. Licences lues, versions fixées dans le script.

| Outil | Ce qu'il apporte à un reel | Où |
|---|---|---|
| **Reels Edit** (MIT) | 32 styles de montage complets, avec leurs règles, leurs scènes et leurs contrôles | skills du même nom, `~/.cache/reels-edit/venv` |
| **HyperFrames** (Apache 2.0) | rend une page animée en vidéo. Reels Edit s'en sert, version 0.10.41 | `npx hyperframes@0.10.41 render -o x.mp4` |
| **GSAP** et ses skills (gratuit) | les mouvements précis : enchaînements, lettres, tracés | skills `gsap-*` |
| **Motion**, **Lottie**, **Three.js** (MIT) | courbes, animations prêtes, 3D dans une page | `~/.cache/ep-montage/web/node_modules` |
| **Remotion** (gratuit jusqu'à 3 personnes) | une autre façon d'écrire une vidéo en code | skills `remotion:*` |
| **React Bits** (MIT + Commons Clause : s'en servir oui, le revendre non) | 240 textes animés, fonds et petites interfaces à adapter | `~/.cache/ep-montage/react-bits/ts-default`, skill `react-bits` |
| **Blender 5.3** (GPL) | de vrais objets 3D éclairés comme une photo, sans écran : 5 s par image en 540 x 400 | `~/.cache/ep-montage/blender/venv/bin/python scene.py` (`import bpy`) |
| **MCP for Blender** (GPL) | parle à un Blender ouvert sur un ordinateur. Ici Blender se commande directement, il ne sert pas | même dossier |
| **Whisper** d'OpenAI (MIT) | une 2e écoute quand un mot est douteux. Notre transcription (`transcrire.py`) reste meilleure en français que son petit modèle | `~/.cache/ep-montage/outils/venv/bin/python` |
| **Rembg** (MIT) | détoure une photo d'objet | `outils/venv/bin/python`, `from rembg import remove` (sa commande `rembg` n'est pas posée) |
| **Auto-Editor** (domaine public) | repère les blancs. Il ne coupe rien sans qu'Emmanuel le demande | `outils/venv/bin/auto-editor x.mp4 --preview` |
| **PySceneDetect** (BSD) | compte les plans d'une référence | `outils/venv/bin/scenedetect -i x.mp4 detect-content list-scenes` |
| **FFmpeg** | tout le reste | déjà là |
| **FFmpeg Skill** (MIT) | contrôle le fichier avant de l'envoyer : format, son, image. Il ne monte rien | `~/.cache/ep-montage/ffmpeg-skill/node_modules/.bin/ffmpeg-skill check x.mp4 --platform reels` |
| **Analyzer**, **Clipper** (corbinsylk, sans licence écrite : pour nous, rien à recopier) | démonter une vidéo de référence, sortir des extraits d'une longue | skills `analyzer`, `clipper` |
| **Video Shotcraft** (Apache 2.0) | 124 mouvements chiffrés, recherche de bruitages. Ne pas prendre `bgm-tech-house.mp3`, son origine n'est pas prouvée | skill `video-shotcraft` |
| **Graphify** (MIT) | la carte d'un projet, pour ne pas relire tout le code | `/graphify` |
| **RTK** (gratuit) | raccourcit ce que Claude lit dans le terminal | `rtk` |
| **Ponytail** (MIT) | écrire moins de code | skills `ponytail*`, posés par `install-skills.py` |

Pas installés : **Anything2Explainer** (usage commercial interdit), **Seedance** (guide pour un générateur payant). **Relight**, **Viral Radar** et **Creator OS** n'ont pas de dépôt public. **OpenMontage** (AGPL), **Stickman Director** (MIT) et **Animated Shorts** (MIT) sont posés dans la conversation « Monteur vidéo », le script ne les remet pas : le 1er coupe et retouche la voix, les 2 autres pèsent lourd et font du dessin animé.

## Reels Edit avec les règles d'Emmanuel

Ses règles passent avant celles du style : son image reste telle quelle, sa voix aussi, rien n'est coupé, ses mots exacts, 1 seule écriture de sous-titres, les teintes du compte à la place de l'orange, aucun texte inventé, aucune image générée payante sans son accord.

- **Vont avec ses règles** : `split-screen-whiteboard`, `black-stage-pop-out`, `paper-pop-out`, `numbered-list-overlay`, `giant-text-behind-head`, `big-word-app-cards`, `demo-board-shorts`.
- **À adapter** (le style zoome ou change le fond) : `glowing-keywords`, `glass-ui-graphics`, `scrapbook-collage`, `gradient-backdrop-explainer`, `stacked-word-captions`.
- **À éviter** (le style assombrit ou refait son image) : `dark-spotlight-text`, `chrome-serif-text`.
- **YouTube** : `youtube-hook-intro`, `youtube-split-captions`, `youtube-broll-edit`.

Le style est écrit pour Mac. Ici, `detourage_linux.py` remplace le détourage d'Apple : essayé sur une vraie vidéo, bord propre jusque dans les cheveux, environ 10 s de calcul par seconde de vidéo.
