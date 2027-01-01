# Le style, en détail

À lire seulement pour un reel fait à la main (moteurs `piece/`, `film/`, `render.ts`) ou pour créer un nouveau format de série. Pour un reel de tous les jours, `.claude/skills/monter-un-reel/SKILL.md` suffit.

Résultat attendu : une vidéo dans le style ci-dessous, où chaque dessin fait comprendre plus vite ce qu'il dit, avec des sous-titres vivants. La voix, la durée et les coupes sont les siennes : on n'y touche pas, on ajoute seulement une musique et des bruitages discrets dessous.

Commandes et champs : `scripts/montage-reel/README.md`. Une vidéo par dossier hors du dépôt, jamais commitée.

## Déroulé

1. `installer.sh`, puis transcrire et lancer `piece/detourer.py` en même temps. Relire tous les mots contre le script du Studio (`mes_scripts`) : un mot faux à l'écran se voit plus que tout le reste. Nombres en chiffres.
2. Écrire en une ligne ce que la personne doit retenir, avec ses mots à lui. Lire `mon_positionnement` si l'idée n'est pas claire. Puis relire le texte et marquer seulement les passages où une image aide : une chose nommée, une comparaison, un nombre, une liste, un avis tranché. Le reste demeure brut.
3. Pour chaque passage marqué, trouver **ce qui bouge** avant de choisir une scène (voir plus bas). Choisir **un** univers pour ce reel : 1 couleur d'accent et 3 ou 4 types de scène, pas tout le catalogue. Changer d'univers d'un reel à l'autre.
4. Les 3 premières secondes d'abord : `affiche` ou `accroche`, qui complète la phrase dite sans la recopier. Puis `sommaire` s'il annonce un nombre de points, puis 1 scène utile toutes les 6 à 10 secondes.
5. `--images`, regarder la planche en petit comme sur un téléphone, corriger. `--extrait` sur l'ouverture et sur chaque passage chargé. Puis le rendu entier.
6. Regarder la vidéo finie, contrôler que la voix et la durée sont celles du rush, poser les bruitages, l'envoyer avec 1 ou 2 phrases. Sa correction s'ajoute ci-dessous si elle vaut pour les prochains.

## Le style à répliquer : les vidéos YouTube de Marvin Ndiaye

5 ouvertures envoyées par Emmanuel le 24/12/2026 (« faudra que tu le répliques »), mesurées image par image. Le moteur fait déjà ces mouvements ; le travail est de choisir.

- **La phrase se construit en bloc.** 1 à 4 lignes serrées, tailles mêlées : petits mots fins, mots pleins gras, 1 mot fort 2 à 3 fois plus gros. Chaque mot arrive quand il est dit : il monte de quelques pixels, flou puis net, en 7 images. Aucun point ni virgule à l'écran.
- **3 façons de marquer, toujours en alternance** : serif italique coloré (l'émotion, le verbe), cartouche qui s'ouvre de gauche à droite (la notion, le nom), nombre énorme chiffre après chiffre. Le mot est choisi pour son sens. Presque jamais 2 fois la même façon de suite, et 1 bloc sur 4 environ sans mot fort.
- **Le texte vit dans le vide** : à côté du visage si la personne est décalée, sur la poitrine si elle est au milieu. Sur le côté, la phrase d'avant remonte floue ; sur la poitrine, elle disparaît d'un coup.
- **Le nombre ou le mot de la vidéo passe derrière la tête**, énorme (`geant`). 1 ou 2 fois par vidéo.
- **Ce dont il parle apparaît derrière lui** (`fond`) : la mise au point passe de lui à l'image en une demi-seconde. Une vraie capture de l'appli ou un objet modélisé.
- **1 couleur vive par vidéo** (jaune, vert citron, orange, rose chez lui). Celle d'Emmanuel est un rose vif, sauf si le sujet en demande une autre.
- **La caméra avance à peine**, puis change de cadre d'un coup. Filé ou éclat entre 2 parties seulement, 1 à 3 par minute.
- **Des passages sans rien.** Sa vidéo la plus simple (`texte: "sobre"`) n'écrit que le mot qui compte : 1 petite ligne en capitales, 1 mot énorme. À prendre quand le propos est grave ou très direct.

Choisir les `accents` : lire la phrase à voix haute, prendre le mot sur lequel sa voix appuie. Si c'est le dernier de la phrase à chaque fois, recommencer.
L'ouverture (10 premières secondes) porte le plus d'effets : `geant`, `fond`, un cartouche. Ensuite, respirer.
Pour YouTube, le format couché est reconnu tout seul ; s'occuper surtout de l'ouverture et des changements de partie, puis `sobre` sur les longs passages.

## Montrer l'idée, pas l'écrire

Question à se poser : « si le son était coupé et qu'aucun mot n'était écrit, est-ce qu'on comprendrait ? » Le dessin joue le verbe de la phrase. Exemple sur un vrai passage de Marvin Ndiaye (Notion, 43f7c035d8f081da8b38e603ce94f012), monté dans `scripts/montage-reel/libres/exemple-jet.js` :

| il dit | on voit |
|---|---|
| « un jet qui coûte 3 millions d'euros » | la caméra tourne autour du jet, le prix se pose en géant derrière lui |
| « maintenant il est à ton nom » | gros plan, le nom se peint sur la carlingue |
| « je l'emmène au bout du monde » | il décolle, on le retrouve qui trace sa route sur le globe |
| « tu as 48 heures » | le nombre se lève derrière la Terre |
| « je le fais exploser » | le compte à rebours tombe à 0, il éclate en morceaux |
| « bien sûr que tu viendrais le récupérer » | les morceaux reviennent et le reforment |

Ce qui en fait un film et pas des diapos : une caméra qui ne s'arrête jamais, chaque coupe en plein mouvement, une fin qui répond au milieu.

**Le moment fort du reel est une scène `libre`**, écrite pour cette phrase et pour elle seule : 3D, objets, caméra (`libres/outils.js`). 1 ou 2 par reel, 2 à 5 secondes. Les modèles tout faits servent pour le reste.

Pour les autres passages, c'est la scène `jeu`. Une carte, une liste ou un tableau ne sert que s'il explique vraiment plusieurs points : 1 scène sur 3 au plus.
**Aucun texte inventé, nulle part** : à l'écran, seulement ses mots, ou rien. Une démo ou un essai reprend un passage réel d'un créateur, relu mot pour mot dans Notion, avec son nom et l'identifiant de la page. Les scripts du Studio dont la source est « Claude » ne comptent pas comme une source.
Quand le dessin montre déjà le nombre ou le mot, le sous-titre se tait (`muet`). Jamais un cliché de muscu (« 5 erreurs fessiers », œuf et riz) : ses idées sont la culpabilité, le tout ou rien, la vraie vie.

## La série : 15 vidéos de Marvin Ndiaye (25/12/2026)

« motion design de partout » et « minimum 20 à max 50 reels par jour ». Ce qu'elles ont en commun :
- **1 seul plan face caméra, 1 formule, et tout le reste se répète.** Les sous-titres ne bougent presque pas : 1 à 3 mots sur la poitrine. Tout l'effort est dans 1 objet au-dessus de la tête qui suit la voix.
- Formules vues : vrai ou faux avec la question tapée sur l'image floue ; je garde, je jette ; 4 étapes avec la liste qui se remplit ; 2 photos scotchées à choisir ; 2 personnes comparées sur des papiers ; plein écran de couleur avec un numéro géant ; dessin à la craie (assiette, horloge, pyramide) ; document surligné derrière lui ; compteur de prix ; moitié haute de l'écran pour une démonstration.
- Une étiquette blanche donne le sujet pendant les 4 premières secondes.
- Le cadre se resserre d'un coup à chaque nouvelle phrase, 5 à 11 coupes pour 10 à 20 secondes.

Pas repris : ses plans de banque d'images (règle d'Emmanuel).

## 12 références de plus (25/12/2026) : Leila Hormozi, une agence immobilière, ThePrepDad

- **Leila Hormozi (9 vidéos)** : presque rien à l'écran, mais tout est juste. 1 seule couleur (blanc), 2 écritures (fine sans empattement, grande avec empattements, souvent en italique), le mot important 3 fois plus grand que les autres. Chaque mot sort d'un flou à l'instant où il est dit et repart dans le flou. Le bas de l'image est sombre, donc tout se lit. L'idée est dessinée au trait fin sur elle : une semaine dont les cases se remplissent, 2 colonnes, une égalité, une goutte qui se coupe en 2, une phrase en arc au-dessus de la tête. C'est `style: chic`.
- **Agence immobilière** : mots très gras qui se chevauchent, un derrière lui et un devant, halo de couleur floue derrière le mot fort.
- **ThePrepDad** : 1 étiquette puis 1 carte qui ne bouge pas, son contenu change à chaque nom. Rien d'autre.

Pas repris : ses photos d'illustration, et la caméra qui glisse sur le côté (le cadre d'Emmanuel est trop serré, sa manche serait coupée).

## 2 références de plus (25/12/2026) : tout l'écran change

Vidéos 6357 et 6358, analysées image par image. Moteur : `serie/scenes_studio.py`.

- **Écran coupé en 2** (rpn) : en haut une scène animée, en bas lui. Sous-titres minuscules en capitales à chasse fixe, posés sur la couture, 1 à 2 mots à la fois. `@affiche`, `@pilules`, `@ia nom haut`.
- **Le titre reste, le décor change** toutes les 0,9 s environ. Chaque mot arrive en contour puis se remplit, et la dernière ligne déborde sur lui, derrière sa tête. C'est ce qui relie les 2 moitiés.
- **Plein écran d'1 seconde** : 1 mot énorme sur une ligne d'horizon, 3 couleurs en rafale puis la pose ; des mots peints qui tremblent ; des mots posés autour d'un objet, la caméra avance d'un cran à chaque phrase.
- **Tableau** (alexgodlewsky) : fond blanc, 1 fenêtre où la caméra voyage de carte en carte, stylo rouge sur le mot dit, dézoom final. Lui dans une carte, la tête qui dépasse.
- **Décor irréel** (vibemarketer) : ciel, colonnes, objet posé dessus, titre géant derrière, nuages devant. Puis un mur de cadres dorés qui se balancent.
- **Son** : souffles, graves aux transitions, impacts nets, 4,5 à 6,7 attaques par seconde. Trop pour le style d'Emmanuel : le moteur garde 1 bruitage toutes les 0,8 s au plus.

Ce qu'on garde du style épuré : 1 idée à la fois, et du calme entre 2 plein écran.

## 8 références de plus (25/12/2026 au soir)

Enregistrements d'écran de 5 à 21 secondes, 6366 à 6379. Moteur : `serie/scenes_cartes.py`.

- **marvinndiaye_** (6366) : plan calme, étiquette blanche de 2 lignes en capitales au début, 1 à 4 mots blancs serrés au milieu du torse, recadrage plus serré sur une phrase. C'est déjà le style épuré avec `titre`.
- **adley** (6368) : titre sur étiquette blanche qui ne bouge jamais, sous-titres noirs sur blanc, 1 à 3 mots, aucune animation. `legende: boite`.
- **katliente** (6376) : titre de 4 lignes en escalier au-dessus de la tête, 1 mot en couleur, 2 étincelles, là dès la 1re image. `@accroche`.
- **thejohnlundula** (6375) : fond blanc, 1 image toutes les 0,3 s environ qui recouvre les autres, légende noire à gauche, lui dans une carte. `@collage`.
- **jeremiava** (6379) : moitié crème, cartes qui arrivent filées et s'ouvrent en éventail, étiquette du sujet dessus, 1 mot à la fois sur la couture. `@vitrine`.
- **thebizblueprint** (6377) : carré arrondi sur fond très sombre, petite italique, mot géant, petite italique. `@carre`.
- **dipty_chander** (6378) : le mur derrière elle change avec ce qu'elle dit, teinté d'une seule couleur ; passage en silhouette colorée d'un plan à l'autre. `@fond`.
- **hormozi.mediavault** (6367) : il regarde un extrait posé en médaillon et réagit. Pas repris : il faut un extrait d'un autre créateur, avec son accord. À écrire si Emmanuel en envoie un.

Pas repris non plus : les photos et extraits de films (indibrief, thejohnlundula, dipty_chander). On met nos objets, nos décors, l'appli ou un clip IA.

Ce que les 8 ont en commun : **la 1re image dit déjà le sujet**, et le sous-titre reste petit, au même endroit, sans effet.

## aashna.talks (25/12/2026) : 1 texture par idée

Vidéo 6387, 24 secondes. Emmanuel : « le style de design est très bien et mixe plusieurs motion design et textures différentes, c'est très bien ». Moteur : `serie/scenes_textures.py`.

- **13 changements de décor en 24 secondes**, et jamais 2 fois la même matière de suite : elle, papier clair, elle, points lumineux sur noir, elle, page de site, elle, anneau sur blanc, tirage photo sur papier, couleur pleine, elle.
- **Pourquoi ça ne part pas dans tous les sens** : 1 seul vert vif partout (mot, feutre, case, part de l'anneau), 2 écritures, et la même arrivée pour tous les mots, qui sortent d'un flou.
- **Le feutre vert est le fil rouge** : il passe sur le mot au moment où elle le dit, sur le papier, sur le site, sur la page verte.
- **Les numéros** : chiffre italique géant sur la poitrine, puis une étiquette blanche se colle dessus. Le même geste revient à chaque point de la liste.
- **Les points** : fusée puis courbe, le nuage se défait et se refait, des chevrons passent, le mot change.
- **Entre 2 matières, elle parle sans rien** : petits sous-titres blancs, bas de l'image noir.

Pas repris : les logos et les photos de vraies personnes.

## Les sous-titres du style normal

(Depuis le 25/12/2026, le style épuré est celui par défaut : petite ligne blanche sur la poitrine. Ce qui suit sert quand il demande de l'énergie.)

Vidéo de k.elsie envoyée le 24/12/2026 : « c'est exactement le style de sous-titres que je veux ». Remplace tout autre style de sous-titres dans les prochains reels. Moteur : `scripts/montage-reel/piece/soustitres.js`.

- **Un bloc de 1 à 3 lignes serrées derrière la tête**, presque collées : une petite ligne blanche, une petite italique, puis le mot fort énorme sur toute la largeur. Les cheveux passent devant ses lettres.
- **La fin de la phrase tombe sur la poitrine**, devant lui, 2 lignes au plus.
- **2 façons d'être fort, en alternance** : gros blanc très gras, ou serif italique dans la couleur du reel. 1 seul mot coloré par bloc. C'est le mot qui porte le sens.
- **Le mouvement** : chaque ligne monte d'en dessous, étirée par la vitesse, et pousse le bloc vers le haut. Sur la poitrine elle arrive de côté. Tout le bloc file sur le côté en 4 images quand la phrase est finie.
- **Le plan reste calme**, il avance à peine, puis coupe franche avec un éclat de lumière à une nouvelle idée. Pas de voyage de caméra pendant ces passages.
- **Tout ce qu'il dit est écrit**, sans point ni virgule. Le moteur refuse de tourner s'il manque un mot.

Pendant un objet 3D ou un plein écran, le bloc se tait ou reste sur la poitrine : jamais les 2 au même endroit.

**3 visuels envoyés le même jour**, à prendre comme moments forts (1 par reel au plus), modélisés par nous : un objet rétro qui tombe au milieu de cubes flous avec le mot écrit dessus (télé, holcdenis) ; des messages en panneaux de verre qui sortent d'un téléphone posé sur une table (warmblu.studio), utile quand il parle de l'appli ; une forme en milliers de points qui se défait en filaments sur fond noir (aartstock), pour une idée grave. Pas encore modélisés : à écrire dans la scène du reel qui en a besoin.

## À la main : tout se passe dans sa pièce

10 exemples envoyés le 24/12/2026 après le reel 1 (« vraiment c'est ce travail que tu dois avoir »). La différence avec le reel 1 : **la personne reste à l'image presque tout le temps et le motion design vit autour d'elle.** Le plein écran devient l'exception, 1 à 3 secondes, pour une phrase qui le mérite. Moteur : `scripts/montage-reel/piece/`.

- **La caméra voyage de mot en mot** (augustindavid10). Un mot est posé à un endroit du mur, la caméra y file en 9 images avec un flou de vitesse, puis recule et montre les mots d'avant toujours en place. La personne passe de gauche à droite du cadre.
- **Le mot fort en relief derrière la tête** (guilhermeleal_). Lettres épaisses jetées en culbute, en arc, avec leur ombre sur le mur. La pièce change de couleur 3 ou 4 images avant.
- **La pièce réagit au sens** : le mur devient rose, la lumière s'éteint pour « crevée », un néon grésille pour « mardi soir », les lettres de « lâché » tombent, « qui tient » claque et la caméra tremble.
- **2 écritures opposées** : serif italique et grosse grasse, petit et énorme. Titre jaune ou crème très gros, 3 mots minuscules en dessous (jason_swet).
- **Chaque lettre a son moment** (futurist__, austinwhite711) : floues dans le sens du mouvement, l'une après l'autre.
- **Le trait à la main** (johnbucog) : contour de la silhouette, ronds et gribouillis qui tremblent à 12 images par seconde.
- **Même forme, objet différent** (benkaluza) : 4 à 6 objets de même taille au même endroit, 1 par mot. Modélisés par nous, jamais des photos de banque.
- **Un objet passe d'un univers à l'autre** (thetwofaced_) : papier, corde, pâte à modeler, écran. À garder pour l'idée forte.
- **Un petit personnage fil rouge et des écrans vivants** (ultra.skills) quand il parle de l'appli : curseur, avant et après, boutons qui s'allument.
- **Papier déchiré, images qui s'empilent autour du visage** (cindiezhu), sous-titre d'1 à 3 mots en dessous.

Rythme mesuré : 1 idée visuelle par 0,6 à 1,2 seconde, puis 1 passage plus calme. Jamais 2 fois la même arrivée de suite. Ne pas remonter une vidéo déjà validée quand il envoie des exemples : on installe le style pour la suivante.

## La méthode du reel 1 (24/12/2026)

Le premier essai suivait une seule bille du début à la fin : refusé (« tu peux pas juste faire une bille »). Ses règles depuis :
- **Beaucoup d'idées différentes, très vite.** Un nouveau dessin toutes les 1 à 3 secondes, chacun joue le verbe de la phrase : la machine évitée se couvre d'une toile d'araignée, le plan tombe du mur puis une punaise le fait tenir, la touche mercredi casse.
- **Pas de b-roll sauf les siens** (ceux qu'il filme et envoie, depuis le 29/12/2026 ; la vidéo IA est permise depuis le 25/12/2026, voir `IA.md`) : ni banque de vidéos, ni photos. Sa vidéo est la base, le reste est modélisé et animé par nous.
- **Un même monde qui revient** : la maison à 3 étages sert 3 fois (sa vie, la nuit, la lampe torche), les touches et le plan 2 fois. Même palette partout.
- **Le visage revient** entre 2 dessins, au moins 1 fois toutes les 6 secondes.

Pour les passages en plein écran : `scripts/montage-reel/film/` (`film.js` pour le rythme et la mise en page des mots, `mondes.js` pour les objets). On reprend la mécanique, on invente de nouveaux mondes pour chaque reel.

Validé par Emmanuel (« c'est parfait, bravo ») : ce niveau de motion design est le minimum pour la suite. Il enverra des visuels pour changer de style. Ne pas multiplier les vérifications d'images : 2 ou 3 planches, puis le rendu.

## La bande son (25/12/2026)

« Une bonne musique, une ambiance, c'est hyper important. » Remplace l'ancienne règle « pas de musique ». Moteur : `bande_son.py`, musiques : `musiques/`.

Ce que disent ses transcriptions (Notion, Dépôt de contenu) :
- La musique n'est pas un accessoire, elle vaut autant que les rushs ; en prendre une qu'on n'entend pas partout (nolwenn_prod). La même vidéo passe de 116 à 6 000 vues avec une musique plus juste et une accroche plus courte (clarissegalerie).
- Des bruitages fabriqués par IA s'entendent tout de suite : prendre de vrais sons, posés à l'image près (melvynxdev, 0xloucash). Peu, sur les bons moments : montée avant un temps fort, vibreur pour interpeller, déclencheur pour une photo, clavier pour un message (videobyjo).

Ce que fait le moteur :
- **Émotion** : le tempo donne l'énergie, majeur ou mineur donne l'humeur. 10 ambiances, choisies dans la fiche.
- **Voix d'abord** : musique 19 dB dessous quand il parle, mesurée au-dessus de 250 Hz : ses clientes écoutent sur un téléphone, qui ne rend pas les graves. Elle remonte de 4 dB dans les pauses, avec un creux vers 2,6 kHz, là où l'on comprend les mots. Si ça sature, c'est elle qui baisse, jamais lui.
- **Silence** : coupée juste avant la phrase forte, elle revient sur un 1er temps. 1 fois par reel : c'est le silence qui fait écouter.
- **Derrière une porte** pendant le problème, ouverte à la solution.
- **Bruitages** : le point fort du son tombe sur le geste, 2 fois le même geste ne donne pas 2 fois le même son. 6 à 10 par reel.
- **Contrôle** : `fabriquer.py` garde le plus long passage sans trou et baisse les graves tant que les médiums sont trop faibles (`passage`, `SOURD`). La 1re « tension » n'était qu'un grondement, inaudible au téléphone.

Fabriquer ou refaire une ambiance : `installer.sh musique` puis `musiques/fabriquer.py` (ACE-Step, licence MIT, musique à nous). Pour un reel précis, Emmanuel peut préférer un son du moment choisi dans Instagram : `musique: non`.

## Le goût d'Emmanuel

Ses références (captures du 24/12/2026, 35 reels) partagent 5 choses :
- **La personne et le dessin se mélangent.** Mots et images passent derrière la tête, la tête dépasse de la carte, la personne est découpée sur du papier. Un dessin posé à plat par-dessus fait amateur.
- **Les tailles s'opposent.** Un petit mot, puis un mot 3 fois plus gros. Deux écritures dans une accroche (gras et manuscrit, ou serif et manuscrit), une seule dans les sous-titres.
- **De la vraie matière** : objets modélisés, papier, lumière, ombres. Pas d'icônes plates ni de rectangles vides.
- **Une seule couleur vive** par reel.
- **Des sous-titres qui laissent la place** quand un dessin parle.

Dans un reel qu'il a liké (melvynxdev, Notion), les signes d'un montage fait par une IA : dernier mot de chaque phrase surligné ou en italique, dégradé en fond, filtre VHS, caméra qui suit le visage, pas une seconde sans effet, « pop » sur tout ce qui arrive (préférer un fondu), coins arrondis partout, émojis et icônes à la place de vraies images. N'en faire aucun : l'italique et le cartouche demandés par Emmanuel se posent pour le sens, jamais par automatisme.

Marvin Ndiaye seul face caméra donne le rythme : changement de cadre sec à chaque phrase, étiquette et note, beaucoup de passages bruts.

Refusé par lui, jamais : fond noir et rouge en halo, grille, cartes avec des coches, mots surlignés en rouge (l'ancienne VSL), du texte et des cartes à la place de vrais dessins, un écran qui répète mot pour mot ce qu'il dit.

Jamais non plus : faux commentaire, faux chiffre, fausse notification, photo d'une cliente sans accord, visage retouché, extrait de la vidéo d'un autre créateur dans la sienne.
Rien sur le visage, à droite ni tout en bas (boutons d'Instagram).

## Outils

- Installés par `installer.sh`, à importer dans une scène `libre` : three.js (3D), GSAP et animejs (mouvement), matter-js (chute, chocs), flubber (une forme devient une autre), opentype.js (texte en volume), lottie-web, simplex-noise, lucide-static (icônes), carte du monde, p5, motion, ogl, Babylon.js, pixi.js (2D rapide), troika-three-text (texte 3D net), three-bvh-csg (découper un objet 3D), postprocessing (flou, lumière), gl-transitions, @paper-design/shaders (matières, papier), roughjs (trait à la main), d3, canvas-confetti, Theatre.js, Rive, Lottie. Icônes et logos : lucide, tabler, phosphor, simple-icons, twemoji. Polices libres dans `@fontsource/` : Instrument Sans, Schibsted Grotesk, Funnel Display, Libre Caslon Condensed, Valley Sans, Scoutie Sans, Isometra, Instrument Serif, Bricolage Grotesque, DM Serif Display, Playfair Display, Anton, Archivo Black, Bebas Neue, Space Grotesk. HyperFrames (Apache 2.0, skill `hyperframes-registry`) : environ 450 animations à chercher avant d'en écrire une.
- Le pack `claude-video-effects` (56 effets) est sous licence **non commerciale** : jamais dans une vidéo d'EP Coaching.
- Avant d'installer autre chose : lire la licence, puis demander à Emmanuel.

## S'il manque des images

On les modélise. Jamais de banque d'images, jamais lui demander de filmer.
