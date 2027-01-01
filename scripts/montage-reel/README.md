# Motion design des reels

## Le plateau : ce qu'on utilise

`plateau/` rejoue les mises en page de vrais reels, avec la vidéo, la voix et les mots d'Emmanuel. Il passe avant tout ce qui est plus bas (`render.ts`), gardé pour refaire un ancien reel.

1. `plateau/installer.sh`, 1 fois par machine.
2. Les mots : `transcrire.py` donne 1 temps par mot. Corriger à la main d'après le script du Studio.
3. `~/.cache/ep-montage/venv/bin/python scripts/montage-reel/plateau/preparer.py rush.mp4 dossier` : les images, sa silhouette, le son tel quel. La silhouette ne sert que quand un texte passe derrière sa tête : `--moments 0-3,24.2-28` ne découpe que là.
4. Écrire `film.js` à côté de la vidéo (jamais dans le dépôt : il contient ses mots). Le plus court possible, sur le modèle de `plateau/exemple.js`.
5. `node scripts/montage-reel/plateau/rendu.cjs film.js dossier vue.jpg --images 0 3 8 …` : regarder, corriger, regarder encore.
6. La même commande vers `reel.mp4`, sans `--images` : environ 2 minutes pour 1 minute de reel, si rien d'autre ne tourne (2 calculs lourds en même temps, et chacun en prend 3 fois plus). `--de 0 --a 6` pour n'en rendre qu'un bout. Une correction sur un reel déjà rendu : `--refaire 5.5 6 71.8 72.3` ne refait que ces passages, et refuse si une seule image tombe à côté de l'horloge.

Le dessin à la craie, les 2 réponses au-dessus de la tête et les gros mots du début sont dans `craie.js` (31/12/2026) : exemple dans `.claude/skills/monter-un-reel/SKILL.md`. La musique et les bruitages se posent ensuite avec `bande_son.py`, sous sa voix.

Les 9 mises en page sont dans `exemple.js`, chacune à sa seconde. `STYLES` (`plateau.js`) donne les sous-titres, `pieces.js` ce qu'on peut poser.

Le reel demande un numéro : `commente: "577"` dans `film.js`. « Commente 577 » arrive après l'accroche (3 secondes) et reste jusqu'à la fin, sous les sous-titres.

## L'ancien moteur

Il sert encore à préparer les vidéos YouTube, à la miniature et à la bande son. Un reel et une vidéo YouTube se montent avec le plateau.

Emmanuel envoie une vidéo face caméra, déjà coupé, avec sa voix. On pose l'image (motion design et sous-titres) et, sous sa voix, une musique et des bruitages (`bande_son.py`).
Sa voix n'est jamais retraitée, aucune coupe sauf demande (`gardes` n'existe plus : la durée ne change jamais), aucun reel fabriqué sans lui.
Le format se règle tout seul : une vidéo debout sort en 1080 × 1920, une vidéo couchée en 1920 × 1080.
Le goût de l'époque est dans `STYLE.md`. Ici : les commandes et les réglages.

```bash
scripts/montage-reel/installer.sh                                    # 1 fois par machine, 2 minutes environ
~/.cache/ep-montage/venv/bin/python scripts/montage-reel/transcrire.py rush.mp4 mots.json script.txt  # script.txt : le texte du Studio, il corrige les mots mal entendus
R="npx tsx --tsconfig ./tsconfig.json scripts/montage-reel/render.ts"
$R montage.json --images 2.6 5.4                                     # seulement ces instants
$R montage.json --images                                             # planche d'images fixes, à regarder d'abord
$R montage.json --extrait 4 12                                       # quelques secondes, pour le rythme
$R montage.json                                                      # le reel entier
```

`render.ts` ouvre `scene.html` (dessin déterministe à l'instant t), `composer.py` pose les calques, détoure la personne et recadre. `visage.py` trouve le visage et les coupes. Les règles vérifiées sont dans `lib/reel-montage.ts`.

### `serie/` : l'ancien moteur des reels

1 passage : la vidéo est lue, la personne détourée (RobustVideoMatting, 1 image sur 2), les textes et dessins posés avec Skia, le tout encodé, en 4 morceaux à la fois. `monter.py` (commandes, caméra, sous-titres), `fiche.py` (lecture de la fiche, calage sur la voix), `scenes.py` (les formats), `scenes_chic.py` (les formats élégants et le style chic), `scenes_epure.py` (le style par défaut, dessins au trait), `scenes_studio.py` (écran coupé, tableau, plein écran, clips IA : voir `IA.md`), `scenes_cartes.py` (accroche empilée, mur qui change, collage, vitrine, carré), `scenes_textures.py` (papier, points, feutre, étiquettes, anneau), `outils.py` (textes, polices, mouvements). Mesuré sur 4 cœurs le 25/12/2026 : 45,8 s de vidéo rendues en 73 s, écoute 30 s, planche 4 s. Format debout seulement. Mode d'emploi : `.claude/skills/monter-un-reel/SKILL.md`.

L'écoute se fait 2 fois : Parakeet donne l'instant de chaque mot, Whisper réglé sur le français donne le texte. Sur 46 s, 3 mots à corriger au lieu d'une vingtaine.

### Les vidéos YouTube : `plateau/youtube.js`

`serie/youtube.py preparer` assemble et écoute, `plateau/rendu-youtube.cjs` rend (`youtube.js` les pièces, `images_youtube.py` les images et la silhouette, `son_youtube.py` le son). Seuls l'intro et les moments dessinés passent par Chromium, le reste est recadré par ffmpeg : mesuré le 01/01/2027, 27 s d'intro en 61 s sur 4 cœurs, avec un autre rendu en même temps. Mode d'emploi dans le skill `monter-un-reel`. Les scènes d'avant (`serie/scenes_youtube.py`) ne servent plus.

### montage.json

`rush`, `sortie`, `mots` (liste ou fichier), `titre` et `titreJusqua` (5 s par défaut), `accent` (couleur, rose par défaut), `cles` (mots en gros dans les sous-titres), `forts` (temps forts calés sur la voix), `sommaire`, `scenes`.
Une vidéo couchée accepte les scènes `jeu`, `libre`, `geant`, `fond`, `nom` et `plein`.

Texte, repris de ses références YouTube :
- `accents` : `[{ "a": 3.7, "texte": "recules", "style": "serif" }]`. `style` : `serif` (italique coloré), `boite` (cartouche qui s'ouvre), `gras`, `nombre`. `blanc: true` pour rester blanc. 1 à 3 mots, exactement ceux qui sont dits, sinon refus. Les chiffres sont mis en valeur tout seuls.
- `texte: "sobre"` : rien d'écrit, sauf les accents, en capitales serrées énormes avec leur petite ligne. Pour YouTube surtout : dans un reel, on lit souvent sans le son.
- `places` : `[{ "a": 12, "cote": "gauche" }]` (`droite`, `torse`), si la place trouvée seule ne va pas.
- `transitions` : `[{ "a": 7.7, "type": "file" }]` (filé flou) ou `flash`. `vignette` : bords assombris, 0.3 par défaut, 0 pour aucun.

`a` est l'instant où la chose est **dite**. Dans un `titre`, `*mot*` passe en couleur. Une image est un nom de `objets/` (`poulet`, `haltere`…) ou un fichier.

| scène | à quoi elle sert | champs |
|---|---|---|
| `libre` | **le moment fort** : une scène écrite pour cette phrase, en 3D ou en 2D | `page` (`jet.js`, à côté de montage.json ou dans `libres/`), `devant: true` (sinon elle passe derrière la personne), `muet: [[1.6, 2.9]]` (instants sans sous-titres) |
| `jeu` | le reste du temps : montrer l'idée par un mouvement | 1 à 16 `elements`, voir plus bas ; `ySous` (hauteur des sous-titres), `sans` (pas de sous-titres) |
| `affiche` | l'accroche, en grand au-dessus de la tête (ou sous le menton s'il n'y a pas la place) | 1 à 4 `elements` avec `style` : `gros`, `main`, `serif`, `titre`, `papier`, `chiffre` ; `accent` |
| `accroche` | l'accroche sous le menton : gras, manuscrit (`main: true`), autocollant | 1 à 3 `elements` |
| `decoupe` | un mot fort : la personne découpée sur du papier, un rond de couleur | `avant`, `texte`, `a`, `couleur` (noir et blanc sinon) |
| `decor` | plusieurs choses d'un même univers : collage derrière la personne | 2 à 6 `elements` avec `image`, `fond` |
| `autocollants` | 1 à 4 choses nommées, de chaque côté du visage | `elements` avec `image`, `texte` |
| `vitrine` | comparer 1 à 3 images, entourer la bonne | `texte`, `elements`, `cle`, `a` |
| `defile` | beaucoup d'exemples d'un coup, en bandeau | 3 à 9 `elements` |
| `mur` | montrer qu'il y a beaucoup de choses | `titre`, 4 à 12 images |
| `empile`, `arc` | une phrase courte à retenir, mot après mot | `elements` avec `texte`, `accent` |
| `cotes` | 2 mots opposés, de chaque côté de la tête | 2 `elements`, `fort` |
| `geant` | 1 mot ou nombre énorme derrière la tête, lettre après lettre | `texte`, `a`, `couleur: "vif"` (blanc lumineux sinon) |
| `fond` | montrer une image derrière lui : la mise au point passe de lui à l'image | `image` (photo ou vidéo pleine) ou 1 à 3 `elements` avec `image` (captures en 3D) ; `cote` (`gauche`, `droite`) en format couché |
| `nom` | présenter quelqu'un : noir et blanc, contour lumineux, nom géant derrière | `texte`, `sous` |
| `liste`, `courbe`, `barre`, `telephone`, `choix`, `classement` | expliquer : la vidéo se range dans une carte, la tête dépasse | voir `scene.html` |
| `semaine`, `proportion`, `compteur`, `compare`, `messages`, `colonnes` | un repère chiffré ou une opposition | voir `scene.html` |
| `note`, `verdict`, `etapes`, `recap` | noter, trancher, compter les étapes (langage de Marvin Ndiaye) | voir `scene.html` |
| `saisie`, `commentaire` | une question tapée, le mot à commenter | `texte` ou `mot`, `a` |
| `photos`, `plein` | ses vraies photos et plans | `elements`, ou `image` et `depuis` (5 s au plus) |

Un élément de `jeu` : `image`, `texte` (avec `style`), `nombre: true` (avec `avant`, `apres`) ou `forme` (`anneau`, `regle`, `trait` avec son tracé `d`). `devant: false` le passe derrière la personne, `ancre: "tete"` le place par rapport au visage.
Ses `cles` sont ses états successifs : `a` (instant), `x`, `y` (centre), `t` (taille), `r` (rotation), `o` (opacité), `v` (valeur du nombre, ou part tracée de 0 à 1), `d` (durée), `e` (allure : `ressort`, `doux`, `chute`, `fuite`, `pose`, `sec`). Ce qui n'est pas redit ne change pas.

```json
{ "type": "jeu", "debut": 1.2, "fin": 7.7, "ySous": 1500, "elements": [
  { "a": 1.3, "image": "chocolat", "cles": [{ "a": 1.3, "x": 270, "y": 760, "t": 360 }, { "a": 1.3, "y": 1280, "d": 0.6, "e": "chute" }, { "a": 3.7, "x": 775, "d": 0.8, "e": "doux" }] },
  { "a": 3.7, "forme": "regle", "cles": [{ "a": 3.7, "x": 540, "y": 1425, "t": 640, "v": 0 }, { "a": 3.7, "v": 1, "d": 0.8, "e": "doux" }] }] }
```

Une scène `libre` exporte `default async ({ racine, W, H, debut, fin, accent, visage }) => (t) => { … }` : la fonction rendue dessine l'instant `t` (secondes de la vidéo), sans horloge ni hasard. `import { studio, eclatable, piste, lettres } from "outils"` donne la caméra, les lumières, le texte derrière les objets et l'objet qui éclate. Modèle complet : `libres/exemple-jet.js`. Compter 0,2 s de calcul par image en 3D.

`cadre` déplace une explication : `torse` (sur le buste), `carte`, `voile` (vidéo floutée derrière).
`sommaire` : `{ titre, debut, fin, elements: [{ a, texte }] }`, la liste numérotée au-dessus de la tête qui se remplit quand il y arrive.

Une scène illisible, bavarde ou mal placée est refusée avec la raison. « À regarder » n'est pas bloquant, mais se regarde.

`objets/` : images de l'appli détourées par `objets.py` (demande en plus `onnxruntime`, `pillow` et le modèle IS-Net, hors installation). `fessiers` et `biceps` ont un détourage sale : ne pas les utiliser.
Polices (licence OFL) dans `fonts/` : Inter Tight, Playfair Display, Caveat.

### `piece/` : la personne à l'image, les mots dans sa pièce (à prendre d'abord)

Le style des références du 24/12/2026. `detourer.py` découpe la personne sur toute la vidéo (0,6 s par image : le lancer dès réception). Une caméra virtuelle voyage dans la pièce ; mots en relief, objets 3D et textes sont posés sur le mur, derrière elle, avec leur ombre. `piece.js` ne change pas, `film.js` se réécrit à chaque reel (celui du dépôt est un modèle de 13 s). Le mur doit être assez uni ; il se prolonge tout seul au-dessus du cadre. Mode d'emploi en tête de `piece/rendu.cjs`.

`objets.js` : le petit muscle (personnage qui parle, force, tombe), haltère, pile de poids, presse, hack squat, siège, téléphone, pot, guide. Les réutiliser, en ajouter à chaque reel. Repères appris sur le reel 2 : à droite du visage, 270 px de large au plus par ligne ; un bloc de texte disparaît avant que le suivant, au même endroit, commence ; tester une image sur fond de couleur, c'est là qu'un mauvais détourage se voit.

### `film/` : le montage écrit à la main

Pour un reel où tout le dessin est créé pour lui (reel 1, 24/12/2026). Une page dessine l'instant demandé : vidéo, objets 3D, mots. Mode d'emploi en tête de `film/rendu.cjs`. Les mots de `BLOCS` doivent suivre la transcription dans l'ordre : au moindre mot différent, le rendu s'arrête. `anneau` demande en plus `f/cut/` (la personne détourée, en webp).

### `pub/` : une pub Instagram sans voix

Style envoyé le 24/12/2026 : le logo ne quitte pas le centre, le monde autour change à chaque temps, puis les vrais écrans de l'appli, puis la signature. `logo.json` est le tracé exact du logo, prêt pour la 3D. Tous les textes viennent de la page d'accueil du site : on n'en invente aucun, et on vérifie qu'ils y sont encore avant de refaire la pub (durée gratuite, bouton). `musique.py` fabrique la bande son à 120 battements par minute, calée sur `ORDRE` dans `film.js`.

### `piece/soustitres.js` : les sous-titres

Dans `film.js` : `const st = sousTitres(TEXTE, mots, contour, { accent })`, puis `st.derriere(t)` dans `#mur`, `st.devant(t)` dans `#dev`, `st.cadre(t)` pour la caméra. `TEXTE` reprend tout ce qui est dit : 1 ligne = 1 bloc, `/` empile, `>` passe sur la poitrine, `_italique`, `#énorme`, `*mot coloré`, `!` en tête = changement de plan. `rendu.cjs video [de] [a]` compte en images (30 par seconde), pas en secondes. Exemple : `! ton / #muscle > _sait juste que / *c'est lourd`. Police Inter Tight et Playfair Display, licences libres dans `fonts/`.
