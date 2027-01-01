---
name: monter-un-reel
description: Monter une vidéo qu'Emmanuel a filmée et envoyée (reel ou YouTube), au niveau des reels de son fil Instagram. Titre, sous-titres, dessins à la main, bande son, et ce qui part avec. À utiliser quand il envoie une vidéo.
---

Lis d'abord dans Notion « MONTAGE : ce que Claude fait d'une vidéo envoyée » : ce qu'on voit dans ses références, et ce qu'il a refusé. L'outil est décrit dans `scripts/montage-reel/plateau/`.

1. **Regarde sa vidéo en entier**, avec le son. Où est la phrase qui compte ? Qu'est-ce qu'il explique vraiment ?
2. **Rouvre 1 référence** qui parle de la même façon (image par image, 5 par seconde sur le passage utile) avant d'écrire quoi que ce soit.
3. **Le système du reel** : 1 chose qui tient de la 1re à la dernière image et qui bouge quand il parle d'elle. Les 2 réponses au-dessus de sa tête (`choix`), une liste qui se coche, 1 titre. Pas 2.
4. **Les 3 premières secondes** : ses premiers mots en 2 fois plus gros (`annonce`), là dès l'image 0.
   S'il dit un numéro à commenter, et seulement dans ce cas : `commente: "577"`, qui arrive à 3 s et reste jusqu'à la fin.
5. **Les dessins à la craie** (`craie`), aux moments où il explique. Entre 2 dessins, il parle seul, avec ses sous-titres.
6. **Le son**, puis **1 image à côté d'1 image de référence**. Si on devine laquelle vient de toi, recommence.

## Le dessin et le sous-titre ne se croisent jamais

Trouvé le 31/12/2026 dans les reels de Marvin Ndiaye (réfs 6242, 6243, 6244), après des dizaines de montages refusés : **quand le dessin arrive, les sous-titres s'en vont**. Ses mots passent dans le dessin, écrits à la main. On ne lit jamais 2 fois la même chose. Dans `film.js`, chaque dessin a donc sa plage dans `muets`.

Ce qui fait vrai, mesuré image par image :
- le dessin est posé **sur lui** : son pull sert de tableau. Jamais une page, jamais une carte. Habit clair : le trait passe en noir ;
- trait blanc épais (12 px), bouts ronds, bord un peu irrégulier, qui ne tremble pas ;
- chaque forme se trace en 0,3 à 0,5 s, le mot s'écrit en 0,2 s et il est fini **juste avant** sa voix : `dit: 8.2` à la place de `a` (l'instant où il dit le mot, lu dans `mots.json`), le moteur calcule le départ ;
- **1 seule chose en couleur**, au mot qui compte. Elle arrive en dernier ;
- il reste 2 à 4 s, puis part d'un coup ;
- 1 dessin déjà vu qui revient changé vaut mieux que 2 dessins différents : la courbe qui bute sur le plafond, puis la même qui le dépasse.

Le dessin explique ce que la voix ne peut pas montrer : une courbe, un ordre, un nombre qui monte, une liste rayée. Sinon, son visage suffit.

```js
import { craie, choix, annonce, batons } from "craie";
muets: [[7.1, 9.7]],                       // les sous-titres se taisent
monter(c) {
  choix(c, { a: 71, items: [{ texte: "À LA MAISON", x: 188 }, { texte: "EN SALLE", x: 884 }], etats: [[1.2, 0], [2.3, 1], [3.4, -1]] });
  craie(c, { de: 7, a: 9.7, traits: [{ a: 7.3, d: 0.5, p: "M262,1396 C372,1372 520,1132 838,1090" }, { a: 7.9, d: 0.28, fort: 1, p: "M278,1040 L850,1034" }], mots: [{ dit: 7.94, texte: "limité", x: 420, y: 970, taille: 150, fort: 1 }] });
}
```

## Qui parle se voit sans se lire

Trouvé le 01/01/2027 sur le reel 7337 (« T'as de la chance, toi »). Une seule idée a porté tout le montage : **2 endroits dans l'image, 2 voix**.

- Ce que les autres disent est au-dessus de lui, derrière ses cheveux, dans une bande bordeaux : `voix(c, { de, a, texte: "« T'as de la _chance_ »", raye: 7.1 })`. Une phrase qu'on entend tout le temps devient des rubans qui s'empilent : `ruban(c, { de, a, texte, y, r, sens, clair })`.
- Ce que lui explique est dessiné sur ce qu'il a devant lui (son pull, un coussin, une table), en suivant sa pente : `craie(c, { tourne: -11, … })`.
- La phrase du début revient à la fin, rayée. Un même objet revient 3 fois, changé : le bol qui déborde, le bol où on ajoute, le bol immense rayé.
- 3 couleurs pour tout le reel, celles du logo : bordeaux `#3A1218`, blanc rosé `#F8EDEE`, rouge rosé `#E8566B`. Un dessin tout blanc fait vide : une forme pleine (`fond`) et 1 chose en couleur (`couleur`), comme la part d'assiette de Marvin.

Avant d'écrire un mot à la craie, mesurer sa largeur : à la taille 100, « énorme salade » prend 509 px, « beurre de cacahuètes » 781. Un mot qui touche un trait ou un autre mot se voit tout de suite.

## Une phrase qui devient un petit logo

Vu le 01/01/2027 dans ses 16 références YouTube, puis posé sur 5 reels : les petits mots en gras serré, et LE mot en grande italique qui mord dessus. Il arrive en 1 à 3 images, 0,2 s avant la voix, et s'en va d'un coup. 1 phrase sur 2 reste sans texte.

```js
import { bloc, tours, voix } from "pieces";
bloc(c, { a: 31.68, lignes: [{ de: 30.25, t: "tu leur as pas laissé", g: "petit" }, { de: 31.21, t: "assez de temps", g: "fort", s: 190 }] });
tours(c, { a: 24.86, fixe: { de: 22.8, t: "c'est" }, mots: [{ de: 22.96, t: "moins cher" }, { de: 24.48, t: "meilleur" }], taille: 200 }); // 1 ligne reste, 1 mot change
voix(c, { de: 21.7, a: 23.06, texte: "ton exercice il est _nul_", y: 158 }); // bande sombre : ce que les autres disent ou gardent pour eux. clair: 1 : ce qu'on dit vraiment
```

Où le poser se décide en regardant sa vidéo. Du vide au-dessus de sa tête : derrière ses cheveux, comme dans 7403. La tête est haute, comme dans 7406 : les mots disparaissent dans ses cheveux, alors ils descendent sur ce qu'il a devant lui (`couche: "devant"`, en blanc), et le haut ne garde qu'1 ligne.
Un dessin qui suit l'idée du début à la fin se retient mieux que 5 dessins : dans 7409, la même ligne monte pour les jambes, retombe à chaque changement pour les bras, puis remonte à la fin. Le blanc seul se lit sur une matière foncée : le bordeaux y disparaît.

## Le bon moment vient de lui, pas de l'horloge

Vu le 31/12/2026 en regardant 11 références avec le mot prononcé écrit sous chaque image. L'histoire est dans Notion, « Filmer, monter, et ce qu'on voit » : la relire avant de monter.

- **L'œil avant l'oreille** : sur 34 mots importants, aucun n'arrive en retard, 0,23 s d'avance en médiane. Les sous-titres et `annonce` le font tout seuls (`AVANCE`).
- **Une phrase forte** : le bloc entier dès le 1er mot, puis le dernier mot, celui qu'on attend, à part (réf 6200, « le style de sous-titre que je veux »).
- **Un choix** : l'image attend au milieu tant qu'il n'a pas tranché. Quand il choisit, l'autre s'en va. Il hésite, elles restent (6238, 6242).
- **Il explique pourquoi** : tout s'efface, il reste seul (6238, 6811).
- **La même phrase qui revient** : la réponse change de forme à chaque fois, et elle arrive au milieu de la phrase, quand on passe du problème à la réponse (6244).
- **Un vrai blanc** reste vide. Seule une question peut rester écrite pendant qu'on y répond (6243). On n'allonge jamais ses blancs.

Pour étudier une référence : `montage-reel/etude/mot_image.py` écrit le mot dit sous chaque image. Une mesure automatique qui ne fait pas mieux que le hasard ne devient pas une règle.

## Ce qui ne bouge pas

- Sa voix, ses coupes, la durée. Aucun mot, chiffre, message ou client inventé : ce qui est écrit, il le dit.
- Son image : ni couleur, ni netteté, ni détourage. L'avance lente du plateau reste sous 5 %, et l'échelle ne change que sur ses vraies coupes (`camera`).
- Les sous-titres : style `ep`, blancs, gras serré, le mot fort en italique fine, à la même place sur tous ses reels. Le bloc se pose d'un coup, le mot fort arrive à part. Si sa bouche est à cette hauteur (il est allongé, filmé de près), ils descendent avec `mots`.
- Jamais : icône, emoji, corps dessiné, objet 3D qui flotte, carte blanche, dégradé, noir et blanc.
- Rien d'important dans les 220 px du haut, les 420 du bas, les 180 de droite.

3 passages sur la vidéo exportée : sans le son, avec le son, puis à la taille d'un téléphone. `ffmpeg-skill check reel.mp4 --platform reels` vérifie le fichier.

## La bande son

Sa voix n'est jamais touchée. D'abord : faut-il une musique ? 14 références sur 37 n'ont presque rien sous la voix, surtout quand quelqu'un explique, assis, le micro tout près. Elle sert dans les jeux, les listes, les histoires. Sinon `musique: non`, et les bruitages seuls. Dessous : 1 musique et de vrais bruitages (kit Wyzowl, libre de droits) calés sur le geste. Le moteur dose tout seul : `bande_son.poser(rush, sons, mots, {"musique": "elan"}, sortie, image)`, où `image` est la vidéo muette du plateau et `sons` une liste `(instant, nom, force)`.

Choisir l'ambiance avec ce qu'elle doit ressentir, pas avec le sujet : `malice` (sourire, on se reconnaît), `tension` (quelque chose cloche, une histoire à révéler), `clarte` (on explique), `tranche` (avis net), `intime` (histoire personnelle), `tendre` (zéro reproche), `espoir` (solution), `elan` (on se lance), `noel`, `salle` (séance). Un sujet grave : `intime`. `musique: non` pour rien. Changer d'ambiance d'un reel à l'autre.
1 `silence` par reel, juste avant LA phrase qu'on doit retenir (la chute, la révélation). `etouffe` et `ouvre` quand le reel va d'un problème à une solution.

## Une vidéo YouTube (couchée)

Lire d'abord dans Notion « YOUTUBE : l'intro est un film, la suite est lui ». Il envoie 1 à 3 morceaux déjà coupés, dans l'ordre : on lui rend **1 seule vidéo**, 1920 × 1080.

**Rien qui ne se voie dans ses références** (01/01/2027, après une maison dessinée qu'il a refusée). Dans `youtube.js`, chaque pièce porte le numéro de la vidéo et la seconde d'où elle vient. Une nouvelle idée sans source n'entre pas.

1. `$P serie/youtube.py preparer dossier 1.mp4 2.mp4` : base.mp4, voix.wav, mots.json. Relire `mots.json` en entier et corriger les mots mal entendus. Une phrase sortie en anglais se réécoute seule, par bouts de 3 à 5 s : elle revient juste.
2. Lire l'intro à voix haute. Où change-t-il d'idée ? C'est là qu'on coupe (`plans`). Quel est LE mot de chaque phrase ? Une phrase sur 2 n'a pas besoin de texte.
3. Écrire `film.js`, regarder des images (`--images`) à côté d'une image de référence, corriger, rendre. `son.json` : 1 musique pour l'intro, puis `non`.

```js
import { phrase, tours, geant, question, frise, lumiere, ROUGE } from "youtube";
const PULL = { clair: 1, large: 860 };          // mots posés sur un habit clair : ils passent en bordeaux
export default {
  calme: 53, rythme: 6.5,                       // après 53 s, 2 cadres alternent seuls là où « plans » ne dit rien ; une pièce peut toujours revenir
  visage: [0.515, 0.04, 0.6],                   // milieu de la tête, haut des cheveux, creux du col ; plusieurs morceaux : [[0, [...]], [292.2, [...]]]
  plans: [["Mercredi", 1, 0], ["ton sac", 1.24, 1], ["je mange", 1.3, -1]], // ses mots, serré, où il est (1 : à droite)
  monter(c) {
    phrase(c, { du: "je mange", au: "j'y vais", ou: "droite", lignes: ["« je mange", "_2 minutes_", "et j'y vais »"] });
    phrase(c, { du: "L'envie", au: "a disparu", ...PULL, lignes: ["L'envie d'aller", "à la salle a", "_disparu_"], entree: "trace" });
    geant(c, { du: "volonté", mot: "volonté", couleur: ROUGE });
    frise(c, { du: "On va faire", au: "un mauvais jour", titre: "On va faire _3 choses_", points: [{ t: "la volonté", du: "D'abord" }, { t: "7 questions", du: "Ensuite" }, { t: "reprendre", du: "Et enfin" }] });
    question(c, { du: "Pourquoi la volonté est", au: "mauvaise question", texte: "Pourquoi la volonté est _la mauvaise question_" });
  },
};
```

`node scripts/montage-reel/plateau/rendu-youtube.cjs film.js dossier sortie.mp4 [--images 2.5 7] [--de 0 --a 60] [--son]`. L'intro demande environ 2 min 30 par minute, la suite est recadrée par ffmpeg. `--son` refait seulement le son. Pour 1 passage corrigé : `--de` et `--a` posés sur 2 images clés de la vidéo sortie, puis recoller sans réencoder (`-f segment -segment_frames`, `concat`), au lieu de refaire les 9 minutes.
Relire la vidéo sortie avant de l'envoyer : l'intro à 3 images par seconde, le reste à 1. Un mot fort reste 0,6 s au moins (décaler la coupe d'après), et jamais plus de 7 s environ sans rien à l'écran, sauf passage sérieux.

- `du` et `au` sont ses mots : le moteur trouve l'instant. Un mot écrit qu'il ne dit pas arrête le rendu. Chercher plus loin : `apres: 100`.
- Le mot rouge touche la ligne du dessus sans la cacher : « fois » se lisait « tois ».
- **Le texte appartient à son plan** : il arrive avec la coupe et part avec elle. Texte à gauche, lui à droite, et l'inverse.
- `entree` : `flou` (par défaut), `net`, `bond` : 1 à 4 images. `lettres`, `trace`, `frappe` : seulement quand sa voix étire le mot.
- `{ n: "20 minutes" }` compte jusqu'à sa valeur. Une heure ou une date s'écrit en mots, elle ne compte pas.
- `tours` : une ligne reste, 1 mot change. `raye` : 2 traits barrent la phrase. `ombre: 1` : le côté s'assombrit sous une pile de lignes.
- `feuille` : 1 page qui revient du début à la fin et se remplit (`deja`, `ecrit`, `vue`). Seulement quand la vidéo construit quelque chose : un plan, une liste, une méthode. Elle fait aussi le récapitulatif.
- Une phrase posée sur lui (`torse`) : cadre de 1,1 au plus, sinon elle sort en bas. De près, le texte va à côté (`large: 690` si sa tête prend la place).
- La phrase qu'il répète garde la même mise en page à chaque fois : on la reconnaît.
- `geant` : 1 ou 2 fois par intro. 1 mot seul passe derrière sa tête et se lit mal s'il est court : 2 mots, 1 de chaque côté. `lumiere` : pour partir ailleurs (un extrait, une autre partie), jamais entre 2 phrases.

On recadre son image, on ne touche ni à ses couleurs, ni à sa netteté, ni à ses coupes. Des extraits au début déplaceraient ses coupes : le lui proposer, ne pas le faire seul.
Passage sérieux (santé, moral) : rien. L'appli compresse les vidéos envoyées : s'il donne les originaux, relancer avec le même `film.js`.

## La miniature YouTube

Emmanuel préfère de loin `tableau` (26/12/2026). `fleche` et `phrase` font « juste une capture de la vidéo » : une miniature est dessinée, avec un geste, un fond créé et des croquis du sujet. Ne livrer que des miniatures de ce niveau.

Tiré de 72 miniatures de 4 chaînes rangées dans Notion, les plus vues contre les moins vues (26/12/2026) : 2 ou 3 mots, un ordre ou une phrase choc qui ne répète pas le titre ; visage grand, regard caméra, expression calme ; fond sobre, 1 seule couleur d'accent ; 3 croquis au plus, chacun raconte le sujet. Jamais de collage, de visage paniqué ni de capture brute. Pour un nouveau sujet, en regarder quelques-unes : `https://i.ytimg.com/vi/ID/hqdefault.jpg`, les ID sont dans les pages « Lot 01 à 07 ». On prend la forme, jamais leur visage ni leur image.

Exemples choisis par Emmanuel le 26/12/2026 : la chaîne d'Alex Hormozi. On prend la forme, jamais son visage ni ses images.

1. Choisir une image de sa vidéo : regard caméra, cheveux entiers dans le cadre, main nette. `$P portrait.py video.mp4 NUMERO personne.png` l'agrandit et la détoure.
2. `$P miniature.py personne.png dossier` : modèles `tableau` (fond blanc, croquis au feutre), `fleche` (1 objet, 1 flèche, 1 autre objet), `phrase` (la phrase qu'elle se répète, mot barré). Changer les mots et les croquis dans le modèle selon la vidéo.
3. 2 à 4 mots, tirés de sa vidéo, que le titre ne répète pas. 1 accent rose. Coin en bas à droite vide : YouTube y met la durée.
4. La regarder en grand et à 320 px de large. Jamais de faux chiffre, son visage reste le sien.

## Ce qui part avec la vidéo

Demandé par Emmanuel le 26/12/2026, sans qu'il ait à le redire. Tout se copie d'un bloc.

**Un reel** : la vidéo et sa description.
- Il annonce un code à l'oral : 1 seule ligne, « Commente [code] pour [ce qu'il promet] ».
- Pas de code : 1 ou 2 lignes tirées de ce qu'il dit.
- Ni hashtag, ni émoji, ni point final, ni 2e demande.
- Recopier le numéro dit à l'oral, c'est tout. Ne pas chercher quel guide il ouvre (26/12/2026).

**Une vidéo YouTube** : la vidéo, sa miniature, 1 titre conseillé (2 autres au plus) et sa description.
- Titre : jamais inventé, jamais cherché dans vidIQ (26/12/2026). Ouvrir dans Notion « Vrais titres et débuts des créatrices », les 7 pages « Lot 01 à 07, Titres et miniatures YouTube » (1 480 titres avec vues et miniatures), puis les fiches du Dépôt sur le même sujet. Prendre 1 vrai titre, garder sa forme et ses mots, changer seulement le sujet. Donner à Emmanuel le vrai titre d'origine, son créateur et ses vues si elles sont connues. Fidèle à la vidéo, sans répéter les mots de la miniature.
- Description : ligne 1, `https://ep-coaching.vercel.app` ; ligne 2, la question d'un débutant ; ligne 3, la réponse comme il la dit. Puis ses réseaux, un par ligne : Instagram `https://www.instagram.com/santamariasanchezep_/`, TikTok `https://www.tiktok.com/@santamariasanchez_`, Threads `https://www.threads.com/@santamariasanchezep_`. Aucun autre lien, même annoncé dans la vidéo : ni guide, ni quiz, ni appel. Ni chapitres ni minutages.
