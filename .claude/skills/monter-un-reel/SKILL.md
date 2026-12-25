---
name: monter-un-reel
description: Monter un ou plusieurs reels face caméra qu'Emmanuel vient d'envoyer, du fichier reçu à la vidéo prête à poster. À utiliser dès qu'il envoie une vidéo de lui à monter, ou demande une retouche sur un reel monté.
---

Emmanuel veut poster de 20 à 50 reels par jour (25/12/2026) : du motion design partout, sans passer longtemps sur chacun. Le moteur fait le travail, on n'écrit que la fiche.

La voix, la durée et les coupes sont les siennes. Tous les mots à l'écran sont les siens, raccourcis au besoin, jamais inventés. Nombres en chiffres.

## Déroulé, pour 1 reel ou pour 30

```bash
scripts/montage-reel/installer.sh                       # 1 fois par machine
P=~/.cache/ep-montage/venv/bin/python; M=scripts/montage-reel/serie/monter.py
$P $M entendre a.mp4 b.mp4 …     # texte + fiche de départ (a.fiche.txt) ; script du Studio en .txt après la vidéo s'il existe
$P $M planche a.mp4              # tout le reel sur 1 image, en 4 secondes
$P $M rendre a.mp4 b.mp4 …       # les vidéos finies (a.monte.mp4), à la suite, en tâche de fond
```

1. Il demande 2 à 3 minutes par reel (25/12/2026). Copier les vidéos dans un dossier de travail hors du dépôt, lancer `entendre` sur toutes.
2. Réécrire chaque fiche (30 à 50 lignes). Corriger les mots mal entendus en relisant le sens. Ne pas toucher au moteur.
3. `planche`, 1 seule fois, la regarder. Corriger ce qui est faux ou illisible. Lire « À relire » et « Pas écrit » : ils signalent un mot différent de la voix.
4. `rendre` tout le lot pendant qu'on écrit les fiches suivantes. Envoyer chaque reel dès qu'il est prêt, 1 phrase. Pas d'autre vérification : le moteur contrôle déjà la durée et le nombre d'images.

## La fiche

```
titre: Machines ou haltères ?
accent: rose

_les / #machines                                1 ligne = 1 bloc derrière la tête, « / » empile (3 lignes au plus)
! ton / #muscle > _sait juste que / *c'est lourd        « ! » nouvelle idée, « > » suite sur la poitrine

@photos machine:machine | haltere:haltère        un format, jusqu'à la ligne vide
#machine ou *haltère pour lui c'est *pareil      dessous, ce qui est dit : petits sous-titres, mots marqués en couleur
```

`_petit italique`, `#énorme`, `*coloré`. `accent` : rose, orange, vert, bleu, jaune, violet, rouge. `mur: bleu` teinte le fond.
Un élément apparaît quand un de ses mots est dit : reprendre le mot exact de la phrase.

| ce qu'il dit | format |
|---|---|
| une affirmation à démonter | `@question sa phrase`, puis `*faux` · ou `@vraifaux faux` |
| une liste, des raisons | `@liste a \| b \| c` · `@etape 2/4 nom` à chaque point d'un reel en étapes |
| 2 choses comparées | `@versus a \| b : a1 / b1 \| a2 / b2` |
| garder ou jeter, bien ou mal | `@tri je garde \| je jette : poulet>1 \| glace>2` |
| des choses nommées | `@photos chocolat:le chocolat \| pates:les pâtes` · `@grille riz \| pain x` · `@objet haltere` |
| une phrase à retenir, un contexte | `@papier ligne \| ligne` |
| un nombre, un mot choc | `@plein 3 : mois` · `@geant 797` · `@compteur 8>12 kg : au squat` |
| la charge d'une machine, la goupille | `@pile sais>0 \| troisième>3 \| montes>5` (mot dit > numéro du trou, 0 : elle cherche) |
| avoir froid, être crevée | `@froid` (le mur gèle, il neige) · `@batterie 90>6` |
| un déficit trop grand, puis plus petit | `@ecart grand>.34 \| remontes>.62` (ce qu'on dépense, ce qu'on mange) |
| progresser, stagner, yoyo | `@courbe monte : texte` (`descend`, `plat`, `yoyo`) |
| une image simple | `@craie assiette : texte` (horloge, maison, lit, coeur, haltere, escalier, calendrier, balance, boucle, coche, croix, fleche, cerveau, bouteille) |
| des pensées, un échange | `@messages texte \| texte` |
| l'appli, le guide | `@ecran seance` (accueil, repas, semaine) |

**Style chic** (`style: chic` dans les réglages, références Leila Hormozi du 25/12/2026) : tout en blanc, grandes lettres à empattements sur la poitrine, chaque mot sort du flou, bas de l'image assombri. Sans `mur`. À prendre pour une histoire, un avis posé, un passage calme. Le style normal (bloc derrière la tête) reste celui des reels d'énergie. En chic, 2 lignes par bloc au plus : à 3, tout rétrécit pour ne pas toucher sa bouche.

| ce qu'il dit | format (va aussi sans `style: chic`) |
|---|---|
| une phrase d'histoire | `@arc on était toutes perdues` |
| une phrase qu'on retient, ce que quelqu'un dit | `@citation la phrase` |
| une semaine, des séances | `@semaine haltere:séance>1,3,5 \| lune:repos>7` (1 = lundi, 9 lettres au plus par case) |
| 2 personnes, 2 cas, au calme | `@colonnes elle \| toi : 3 séances / 1 séance` |
| ceci vaut cela | `@egal 2 séances = 1 habitude` |
| 2 choses qu'on confond | `@separe la faim \| l'envie` (1 ou 2 mots) |
| 3 à 6 exercices ou aliments d'affilée | `@carte haltere:hip thrust:fessiers \| …` |
| montrer un repas, l'appli | `@moitie bol:ton assiette \| ecran-seance:séance` |
| un tour de taille, une mesure qui ne bouge pas | `@ruban bougé` (1 mètre ruban autour de lui, bloqué au mot dit) |
| ce que veut dire tonique, muscle et gras | `@couches un peu de muscle \| un peu moins de gras` |
| à quel point c'est lourd | `@ralenti ralentissent` (les 3 dernières répétitions ralentissent au mot dit) |
| une phrase qu'elle se répète | `@repete ce soir je vais encore craquer` (elle envahit tout le mur) |
| compter ce qu'on mange (jamais de calories) | `@amuses compter` |
| Noël, le débat de fin | `@buches bûche glacée \| bûche pâtissière` |
| une étude, une phrase à surligner | `@document la phrase avec *mots *surlignés` |
| 1 mot qui explose | `@halo mercredi` |
| une phrase choc de 4 à 8 mots | `@blanc c'est pas ton corps` (1 fois par reel au plus) |

Dans la fiche, écrire `|` seul, sans barre oblique devant. Images : les noms de `scripts/montage-reel/objets/`.

La planche détoure chaque image seule : un trou dans son maillot à cet endroit n'existe pas dans la vidéo rendue. Un haut clair est assombri tout seul sous le menton.

## Ce qui fait un bon reel

- **Les 3 premières secondes** : bloc énorme derrière la tête et étiquette `titre`, puis un format avant la 4e seconde.
- Pas de `titre` quand le 1er bloc a une suite sur la poitrine (`>`) : les 2 se marchent dessus.
- **L'idée centrale du reel a son dessin à elle** (la pile de plaques pour « où mettre la goupille », le froid, la batterie) : s'il manque, l'ajouter dans `scenes.py` et le garder pour la suite. 1 à 3 par reel.
- Il annonce 4 points et en donne 3 : ne pas écrire le nombre, et le lui dire.
- **1 format toutes les 3 à 6 secondes**, 2 à 4 blocs entre 2. Jamais 2 fois le même à la suite.
- **1 formule par reel**, reprise d'un reel à l'autre comme Marvin Ndiaye : « vrai ou faux » (question, verdict), « les étapes » (etape, plein), « je garde, je jette » (tri), « 2 personnes » (versus, papier), « avis tranché » (blocs, 1 papier). C'est ce qui rend 30 reels rapides et reconnaissables.
- Dans un même lot, changer `accent` et la formule d'un reel à l'autre.
- Le dessin joue le sens de la phrase. Rien qui serve de décoration, aucun cliché de muscu.
- Jamais de b-roll, de photo de banque, de musique (sauf demande), ni de retouche de son visage.

## Aller plus loin

Une correction d'Emmanuel qui vaut pour la suite se met dans le moteur, pas dans une fiche. Un format manque : l'ajouter dans `serie/scenes.py` (1 fonction, 20 lignes), il servira à tous les reels.
Un reel d'exception (3D, objets animés) ou une vidéo YouTube couchée : `scripts/montage-reel/STYLE.md` et `README.md`. Compter 1 heure, seulement s'il le demande.
