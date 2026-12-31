---
name: monter-un-reel
description: Monter un ou plusieurs reels face caméra qu'Emmanuel vient d'envoyer, du fichier reçu à la vidéo prête à poster. À utiliser dès qu'il envoie une vidéo de lui à monter, ou demande une retouche sur un reel monté.
---

Emmanuel veut poster de 20 à 50 reels par jour (25/12/2026) : du motion design partout, sans passer longtemps sur chacun. Le moteur fait le travail, on n'écrit que la fiche.

Le plus important, dans l'ordre : l'accroche, le son, les sous-titres. Et peu de choses, mais belles (25/12/2026 : « pas plein de trucs, vraiment des belles choses, Leila Hormozi c'est minimaliste et parfait »).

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

## Les mots en bas, les images en haut (31/12/2026 au soir, passe avant tout le reste)

Emmanuel : « dissocie les sous-titres dynamiques et bien construits des motion design, des visuels et des transitions. Tu dois pas être trop verbeux dans les motion design, sinon ça fait des répétitions nulles. Arrête de faire simple avec des cards blanches, fais du vrai travail. »

- **Les sous-titres portent les mots.** Eux seuls. Même écriture, même place, sur tout le reel.
- **Le visuel montre, sans un mot.** Son coupé, sans lire, on comprend l'idée. Texte permis à l'écran en dehors des sous-titres : le titre de l'accroche, et le mot à commenter. Rien d'autre, sauf 1 seul `@relief` ou `@paroi` par reel, sur LA phrase.
- **Le passage d'une image à l'autre est un geste** : le disque de la barre devient l'assiette, elle pousse la scène d'avant hors de l'écran, les carreaux de verre tombent. Pas un fondu, pas une carte qui surgit.

C'est `@tableau` (`serie/scenes_tableau.py`) : de vraies scènes dessinées, dans les teintes de la marque, avec la fille qui s'entraîne (`serie/perso.py`, articulée, le vrai mouvement).

```
@tableau jours > assiette > friction : regarder=, _, _, calories, beaucoup=    les scènes s'enchaînent ; « mot= » : passer à la suivante à ce mot ; « _ » : cet état ne vient pas
@tableau elle~flou : regard        une vitre dépolie se pose carreau par carreau au dernier mot ; `~net` : elle tombe
@tableau plein bandes : data, peser, séance      tout l'écran, le sous-titre continue en bas
@tableau buste cible : résultats, hasard         posé sur son image, sans page
```

| Il dit | Scène | Ses mots, dans l'ordre |
|---|---|---|
| le temps passe, rien ne change (accroche, titre dedans) | `jours` | |
| manger, les aliments, les protéines, les calories | `assiette` | les aliments, les protéines, les calories |
| c'est dur, ça bloque, un frein | `friction` (après une autre scène, qu'elle pousse dehors) | |
| noter, peser, s'entraîner : 3 corvées | `plein bandes` | 1 par bande |
| un programme, des exercices précis, des séries | `seance` | l'arrivée, les séries |
| tout est prévu avant, puis ça s'enchaîne | `dominos` | poser, pousser |
| avancer, construire un chemin, un plan | `route` | construire, le programme, la diète |
| des données, un suivi, du désordre à l'ordre | `buste donnees` | le mot où tout s'aligne |
| ce n'est pas un hasard, viser juste | `buste cible` | 1 fléchette par mot, 5 au plus |
| je te réponds, je t'aide | `buste reponses` | 1 médaillon par mot, 3 au plus |
| commente tel mot | `buste commentaire : mot` | |
| flou, pas clair, puis net | `elle~flou`, `elle~net` | |
| maison ou salle, 2 façons de faire (accroche) | `maisonsalle`, et la réponse à la fin : `maisonsalle2` | la barre se charge, 1 cran par mot |
| la charge, la tension, le muscle qui répond | `tension`, puis la suite `tension2` | 1 disque par mot · le muscle grossit, puis les disques |
| une machine, plus lourd, progresser | `pile` | la goupille descend, 1 fois par mot |
| aller à l'échec, les dernières répétitions | `echec` | celle qui ne passe pas |
| ça n'en finit plus, ça brûle, elle s'arrête | `plein pompes` | ça brûle, elle s'écroule |
| passer de la maison à la salle | `traverse` | elle est à la porte |
| hésiter, ne pas oser, puis y aller | `porte`, puis `porte2` | elle recule · la porte s'ouvre |
| ceci pèse plus que cela | `buste bascule` | le disque tombe |

**Il manque une scène ? La dessiner** (30 à 60 lignes dans `scenes_tableau.py`), c'est ça le travail. Partir de ce que la phrase fait voir (une vraie action de la vie ou de la salle), jamais d'un mot. Un fond plein de la palette, jamais une carte blanche. Des formes pleines avec leur ombre, la tranche rose sur 1 objet, un mouvement qui raconte. L'essayer seule avec un petit script qui la dessine à 4 instants, puis sur la vidéo. Elle resservira.

2 tableaux collés s'enchaînent tout seuls : la page reste, une scène pousse l'autre. La page et son image suivent le même trajet : sa tête n'est jamais coupée. Un objet ne passe jamais devant son visage. Le vérifier avec `planche` sur l'entrée, la sortie et le milieu de chaque passage (3 instants à 0,1 s d'écart).

Mouvements de la fille (`perso.py`) : `squat`, `pont` (hip thrust), `tirage`, `pompe`, `marche`, `pousse`, `debout`. Un nouveau mouvement = 1 fonction qui place ses articulations, avec la bonne technique.

Jamais 2 reels de suite avec les mêmes scènes : regarder la fiche d'avant, prendre ou dessiner autre chose pour l'accroche et pour au moins la moitié du reel.

## La marque : ce qui compte sort du mur (31/12/2026, à lire avant tout le reste)

Emmanuel : « pas rester statique dans un style, vraiment développer une vraie marque et une vraie identité visuelle ». Tout nouveau reel a `style: epure` et `univers: …`. Sans `univers`, le moteur refait un ancien reel à l'identique, rien d'autre.

**L'idée.** Son logo, ce sont des lettres blanc rosé, noires et italiques, qui sortent d'un mur de plâtre. Donc à l'écran tout est à plat, et **1 seule chose à la fois est en relief** : celle qu'il faut retenir. Le mot arrive à plat, puis il sort du mur avec un « toc ». C'est ce geste qu'on reconnaît, sans voir son visage ni son nom.

**Ne change jamais** : la lettre du logo pour LE mot, le gras serré pour le reste, les sous-titres, les teintes (blanc rosé, rose, rouge rosé, noir chaud, plâtre), le relief vers le bas à droite, le « toc » (fabriqué ici, `toc()` dans `bande_son.py`).

**Change à chaque reel** : l'univers. 1 par format du compte (`lib/reel-series.ts`), jamais 3 reels de suite dans le même.

| Format du compte | `univers:` | Ce qu'on voit | Son format, qui porte le reel |
|---|---|---|---|
| Histoire vraie | `mur` | que des mots, énormes, qui sortent du mur. Aucune carte | `@relief haut // *mot / bas` |
| On fait le point | `carnet` | sa page de notes, 1 idée dessinée par page, la page s'arrache | `@carnet geste:nom *fort=mot \| …` |
| Ce qu'on te vend | `ticket` | un ticket de caisse sort ligne par ligne, le vrai total tombe en relief | `@ticket ligne=mot \| -rayée=mot \| *total=mot` |
| Ça t'est arrivé | `bulles` | ce qu'elle se dit, puis ce qu'il lui répond | `@bulles - elle=mot \| > lui=mot` |
| Sous tes yeux | `loupe` | 1 grande loupe sur le détail que personne ne regarde | `@loupe geste:nom *fort=mot \| …` |

Dans tous les univers : `@relief` (LE mot en grand), `@paroi l1 / l2 / *mot` (la phrase du reel, seule sur le mur, 1 ou 2 fois), et `@geste`, `@fiche`, `@pastilles`, `@programme`, `@duplex`, `@autour`, qui prennent la matière de l'univers. Les gestes sont la liste plus bas. Les autres formats de ce fichier datent d'avant : le moteur les refuse dans un univers.

```
style: epure
univers: ticket
titre: 5 séances, plus de *muscle ?     il s'écrit dans la 1re scène, plus dans une boîte blanche
jusque: vendu

@ticket 5 séances=5 | -2 fois plus de muscle=muscle | *faux=faux
! On t'a vendu 5 séances / par semaine
```

**L'accroche** : le reel ouvre à 0 s sur un `@tableau` (ou, plus rare, le format de son univers), avec le titre dedans. C'est ce qui fait que 2 reels ne commencent jamais pareil. `@relief` sans rien écrire à 0 s : le titre tout seul, énorme.

**Le rythme**, mesuré sur 15 de ses références contre nos 4 derniers reels :

| | Références | Nous avant |
|---|---|---|
| grands changements (toute l'image bouge), par 10 s | 2,5 | 0,8 |
| moments à nu, lui et ses sous-titres | 23 % du temps | 17 % |
| couleur vive à l'écran, en pointe | 4 % | 14 % |

Donc : moins de petites cartes, plus de grands gestes, et entre 2 grands gestes on le laisse parler 1,5 à 3 s. Un grand changement toutes les 5 s environ. `planche` écrit « Marque » (univers, part à nu) puis « Rythme » : corriger la fiche jusqu'à « rien à redire ».

**Ce que disent les vidéos sur le montage rangées dans Notion** :
- C'est la répétition qui crée la signature : 2 ou 3 couleurs, 2 ou 3 lettres, toujours les mêmes (marion.bertorello). 2 lettres très différentes, 1 épaisse et 1 fine (kalylsfilms, coachtijoux).
- Les étages d'une marque en vidéo, du plus fort au plus faible : lui, son décor, les images choisies, les mises en page et leur alternance, les lettres et couleurs, le mouvement (Kallaway). On ne mise pas tout sur le dernier.
- Chaque dessin colle exactement au mot dit, du plus large au plus précis (Kallaway).
- Agrandir ou déplacer ce qui est là plutôt que le remplacer. 1 seul endroit où regarder (matteocourquin). Jamais 2 mots qui se croisent en transparence.
- Une entrée va vite puis freine, une sortie part doucement puis s'échappe (ugoki.ai) : `sort()`, `part()` dans `marque.py`.
- 1 temps fort, puis on respire juste après la phrase à retenir (Montage visuel avancé 02).
- Ce qui trahit une IA : toujours le dernier mot en italique, des dégradés en fond, des filtres, le visage suivi, pas 1 seconde sans effet (melvynxdev), des bruitages partout (0xloucash). Le mot en relief est donc parfois au début ou au milieu de la phrase.
- 1 phrase = 1 plan, et des séries qu'on reconnaît (videobyjo).

**Ajouter un univers** : quand un même univers revient trop ou qu'un sujet n'entre dans aucun. Partir d'un objet que la personne touche dans sa vraie vie (un ticket, un carnet), le construire avec `bloc()`, `platre()`, `relief()` de `marque.py`, garder tout ce qui ne change jamais, l'essayer sur une vidéo assise et une filmée de près. Jamais un effet pris au hasard, jamais une nouvelle lettre.

## Style épuré : la base de tous les reels

(À partir d'ici, ce fichier raconte aussi d'où l'on vient. Quand un passage contredit « La marque », c'est « La marque » qui gagne : plus de boîte blanche, plus de `@mur` de cartes, plus de rose fluo ni de jaune partout.)

`style: epure`. Sa vraie image, nette, entière (29/12/2026 : ni flou, ni mur retiré, ni contour détouré ; `lumiere` dans `monter.py` baisse seulement la lumière en haut quand un dessin s'y pose). Un titre se pose au-dessus de ses cheveux, il ne passe pas derrière. 1 seul objet au trait fin joue ce qu'il dit au-dessus de sa tête, petits sous-titres blancs, 1 mot en italique de temps en temps. Pas de carte, pas de gros mot, pas d'étiquette de titre.

```
style: epure
accent: #F5C37B                      1 couleur douce, seulement dans les dessins
musique: malice                      l'ambiance de la scène, voir « La bande son »
silence: au gratin                   la musique se coupe juste avant ces mots
etouffe: ce matin-là                 le problème : la musique passe derrière une porte
ouvre: avant de mettre               la solution : elle se rouvre

@heure 26 décembre | 8:59 > 9:00
! Le 26 décembre sur le tapis à 9h

et t'y es / *quand même
```

| ce qu'il dit | format épuré |
|---|---|
| une date, une heure, un lieu | `@heure 26 décembre \| 8:59 > 9:00` (`> 0:00=décompte` : bascule à ce mot ; l'écran verrouillé, sa tête passe devant) |
| payer, compenser, une addition | `@ticket gratin = ×2 \| à payer = tapis` |
| un plat, un objet nommé | `@dessin gratin \| salade` (`gratin=irais` : arrive à ce mot-là) |
| si oui, sinon ; une question à commenter | `@choix oui : ta séance normale \| sinon : pyjama` · `@choix arrêté \| pas du tout` |
| un emballage, une étiquette | `@pot riche en protéines > derrière` (tourne au mot dit) · `@pot riche en protéines *` (souligné) |
| un pourcentage | `@part 20 : 20%` · `@part 20 > 46 : largement : fromage blanc nature` (dépasse le repère, sans chiffre) |
| comparer 2 produits | `@deux protéiné \| normal : compares \| vraie \| 2 g` |
| « commente 770 » | `@commente 770` |
| une œuvre, un prix qui change | `@toile 60 $` · `@toile 60 $ > 200 000 $ : plus` (le mot juste avant le nombre, pour laisser le temps de lire) · `@toile 60 $ + Banksy : signés` |
| un nom qu'on révèle | `@signature Banksy` |
| des gens qui passent, qui s'arrêtent | `@stand passent \| 2>2 \| 4>4` |
| une phrase à arrêter, une autre à la place | `@dire 1 \| j'ai craqué > j'ai mangé un gâteau` |
| « 4 phrases », 4 choses à choisir | `@quatre a \| b \| c \| d : arrêter` (barrées au mot) · sans mot : un curseur les parcourt (la fin, « mets le numéro ») |
| « 4 raisons, 3 sont fausses » | `@cartes 4 : 3` · plus tard `@cartes 4 > cacher` |
| une excuse qui revient toujours | `@roue exams \| vacances \| rentrée \| exams` |
| une liste de signes, de cases | `@signes sucré : envie de sucré \| dors : tu dors mal` |
| une vidéo qu'on voit passer | `@apercu ventre à cortisol > vidéo` |
| ce que les gens demandent, répondent | `@bulle tu fais quoi dans la vie ? > change` · `@bulles a \| b \| c` |
| ça parle à tout le monde | `@constellation horoscope \| reconnaît` |
| des moments de la journée, des hausses | `@pics stressé : stress \| matins : réveil` |
| un lien faible entre 2 choses | `@lien cortisol \| poids : petit` |
| garder son argent | `@piece garde` |
| des gens chacun dans son coin | `@seuls presque` |
| écrire son plan dans le téléphone | `@noter choisis \| écris \| rentres` |
| un métier dehors, des foyers | `@maison pluie` · `@maison rentrent \| voient` |
| se préparer pour rien | `@piscine nager` |
| « 5 notes à garder dans ton téléphone » | `@note 1/5 texte` · `@note 2/5 c'est foutu > tu reprends : suivante` (barré au mot dit, la suite s'écrit dessous) |
| tout ou rien, un nombre entre 0 et 100 | `@curseur 0 \| 100 \| 50 \| 60` (1 arrêt par nombre dit) |
| un endroit bondé, puis calme | `@serres 15` · `@serres 15 > calme` |
| un poids qui bouge de jour en jour | `@pesees 5e jour / son poids *remonte : remonte` (titre d'ouverture) · `@pesees < plus vite : réaugmenté` (attendu, puis réel) · `@pesees > moyenne` |
| l'inverse de ce qu'on attendait | `@sens inverse` (la flèche se retourne au mot dit) |
| tenir 1 jour, 2 semaines, 3 semaines | `@jours -1=jour \| -7=semaine` puis `@jours 14=2 \| 21=3` (« - » : en blanc, trop court) |
| tout est prêt, on peut y aller | `@feux verts` |
| de l'eau, une compétition | `@dessin goutte=eau` · `@dessin coupe=compétition` |
| quelque chose qui traîne de mois en mois | `@traine fêtes \| janvier \| février : traîner` · `< reviens` : ça se rétracte (bonne fin en boucle) |

- **La 1re image est déjà composée** : l'objet du sujet est là à 0 s, puis il bouge dans les 2 premières secondes (l'heure bascule, le pot tourne). C'est l'accroche.
- **La fin répond au début** : même objet, changé. La vidéo tourne en boucle sans qu'on le voie.
- 1 objet toutes les 4 à 6 secondes, et des passages sans rien entre 2.
- Une idée n'a pas son dessin : l'ajouter dans `serie/scenes_trait.py`, au trait, 20 lignes.
- Dans `@sommaire` et `@dechire`, « ton retour=prévois » : le texte affiché, puis le mot qui le déclenche.
- `200~000~$` : le « ~ » empêche de couper un nombre en 2 sous-titres.

### L'image de base ne se touche jamais (30/12/2026)

Demande d'Emmanuel : le travail, c'est les sous-titres ultra dynamiques, les bruitages et les motion design en plusieurs styles, pas l'image de base (un reel rendu en noir et blanc avait perdu en qualité). En `style: epure`, son image passe donc au pixel près : ni noir et blanc, ni correction de couleur, ni netteté, ni assombrissement, ni recadrage, ni zoom. Un texte ou un dessin porte sa propre ombre. Ne jamais remettre un de ces effets sans sa demande.

### 1 seule écriture, 1 accroche travaillée (30/12/2026, remplace « un style différent par reel »)

Emmanuel : « tu dois pas changer de sous-titres tous les 4 matins, Marvin varie le montage mais pas du grand changement, laisse les polices qui fonctionnent et copie les références. À chaque fois il y a un hook bien travaillé, texte et visuel. » Relevé sur 14 reels de Marvin Ndiaye :

- **Sous-titres, toujours les mêmes** (`serie/legendes.py`, rien à régler) : 2 à 5 mots blancs en gras serré, même place sous le menton, chaque mot apparaît quand il est dit. Le moteur coupe où il respire et ne laisse jamais « du » ou « qui » tout seul ; ` / ` dans une ligne force une coupe quand le sens le demande. `*mot` : italique fine à empattements, sur la même ligne. `#mot` : noir dans une boîte blanche, 3 par reel au plus. Jamais `lettres:`, jamais d'autre police. Les couleurs viennent de l'univers.
- **L'accroche, sur chaque reel sans univers** : `titre: Comment *prendre / ou *perdre du poids ?` (2 lignes au plus, tiré de ce qu’il dit, jamais une durée que la vidéo ne tient pas), au-dessus de sa tête dès l'image 0, jusqu'au mot de `jusque:` (5 s sinon). En même temps, un dessin sous les mots, là aussi à 0 s, qui bouge dans les 2 secondes : `@geste`.
- **Ensuite, les dessins au-dessus de sa tête**, 1 idée à la fois. Un même objet revient quand il reparle de la même chose (la balance de 7189).
- **1 fil par reel, qui revient et se conclut** (relevé du début à la fin sur 19 références) : une série numérotée 1, 2, 3 (`@page`), des cartes que l'on juge à la fin (`@cartes … : mot`), une balance qui revient. Pas 10 dessins sans lien.
- **1 ou 2 ruptures plein écran** (`@rupture`), sur LA phrase du reel. Les mots sont les siens, raccourcis.
- Ce qui varie d'un reel à l'autre : l'accroche, le fil, les dessins, les ruptures, la musique. Jamais l'écriture.

| Il dit | Format |
|---|---|
| une liste de 2 à 4 choses | `@cartes flamme:métabolisme=métabolisme \| haltere:la salle=salle` (cartes « ? » qui se retournent au mot dit) |
| une liste, puis son avis dessus | `@cartes … : bullshit` (croix rouge au mot dit) · `@cartes … : +réel` (coche verte). Garder 1 s de texte après le mot, sinon les croix partent aussitôt |
| 1 phrase forte, un avis tranché | `@plaque × : C'est / complètement / *faux` (signe ou chiffre géant ton sur ton) |
| une étape, une méthode | `@page ce qui marche \| 1/3 \| construis / *ton plan \| logbook` · `@etapes 2/3 : tu appliques` (petit, au-dessus de la tête) |
| 1 phrase courte à faire tomber fort (1 ou 2 par reel) | `@compose s'il y a un / *problème` (3 tailles décalées, remplace le sous-titre) |
| un mot clé qu'il explique ensuite | `@chapitre tu dois le / *maximiser \| curseur=vraiment,maximiser` · outils : `curseur`, `cadran`, `choix trop,juste=…`, `feutre=…` |
| plusieurs étapes, où on en est | `@maillons applique=applique \| les bases=bases \| l'optimisation=ensuite` |
| ne fais pas ça, fais ça | `@verdict machine:+le remplacer=remplacer \| logbook:tout changer=changer` (`+` : la bonne) |
| de plus en plus | `@paliers la marche=marche \| la salle=salle` |
| la régularité, le yo-yo, avancer vers un objectif | `@allure regulier=régulier \| yoyo=yo-yo \| monte=montant \| descend=descendant` (une ligne tracée en direct sous une cible : régulière, elle l'atteint) |
| des choses qui se remplacent, l'accroche | `@photo logbook:ton programme=programme \| dejeuner:ta diète=diète` (1 carte blanche) |
| l'un contre l'autre, plus que | `@plateaux bol:tu manges=apportes,manges \| flamme:tu dépenses=dépense,dépense` (balance : vérifier que le côté lourd est le bon ; `=-` : ce côté ne descend jamais ; `\| egal=mot` : elle revient droite) |

`objet:étiquette=mot dit`. Filmé de près (menton sous 1000), le moteur place tout seul au-dessus de la tête ou sous les mots.

Autres motions en couleur, avec les autocollants d'`objets/` (`objet=mot dit`) :

| Il dit | Format |
|---|---|
| 2 à 4 choses à la suite | `@lancer poulet=poulet \| legume=brocoli` |
| 1 chose, puis elle devient une autre | `@tourne diamant=rare` · `@tourne loupe=regardes \| bilan=calories` |
| non, inutile, trop | `@refus chocolat=gâteau : non` |
| l'un ou l'autre | `@duel diner=restos \| fromage=pizzas` |
| plein, partout | `@pluie avocat \| pates : énormément` |
| le cœur, l'important | `@bat coeur=normal` |
| du temps, des jours | `@pages semaines` · `@minuteur temps` |
| arrêter quelque chose | `@bascule culpabiliser` |
| les gens, les autres | `@reseau proximité \| gens` · `@foule plupart` |
| cocher, automatiser, augmenter | `@series combien` (`*` : toutes) · `@monte évoluer` |

| Il dit | Format |
|---|---|
| la cellulite, la peau | `@peau attaches \| pousse \| bosses` · `@peau croise \| garçons` · `@peau muscle` |
| un mot à enlever | `@corrige je fais [que] 2 séances : enlèves` |
| une phrase à remplacer | `@corrige je recommence à zéro > je continue : simplement` (le mot après `:` lance la réponse, assez tôt pour la lire ; sans sous-titre dessous) |
| l'envie gardée pour le samedi, puis répartie | `@envies samedi` · `@envies > petits` |
| beaucoup de volume, peu de calories, puis l'inverse | `@volume volume \| calories` · `@volume > simples \| hauts` |
| 1 chose rare parmi les autres | `@rare rare` |
| les tâches qui se font seules, celle qui reste | `@taches tâches \| valeur` |

**Relevé sur les 6 références du 30/12/2026** (Marvin Ndiaye en pub, artzenmedia, realskytan, alexgodlewsky, longevitypenguin, angelique.ecomads) :

- **Le dessin explique, il ne décore pas.** Leur objet fait ce que dit la phrase : la réglette monte quand il dit « augmenter », le bouton bascule quand il dit « plutôt ». Si on coupe le son, on comprend encore. Sinon, pas de dessin.
- **2 ou 3 effets forts par reel, pas tous.** Chaque créateur a 1 système (un titre et son outil, des tuiles, une chaîne) et le répète. On choisit le système d'après la structure du texte : méthode → `@maillons` ou `@page` ; erreur puis correction → `@cartes : …` ou `@verdict` ; notion → `@chapitre` ; opposition → `@plateaux`.
- **Le son suit l'objet** : clic ou pop pour un texte qui surgit, souffle pour un mouvement, clavier pour des mots tapés, feutre pour un trait à la main, déclencheur pour une photo, montée de 1 s qui s'arrête pile sur une rupture. Déjà branché dans chaque format.
- **Les 4 premières secondes portent le plus de travail**, ensuite ça se calme : chez Marvin Ndiaye, tout le reste n'est que des sous-titres. L'accroche est surlignée toute seule à 0,2 s.
- **Le mouvement, mesuré image par image** : un mot apparaît en 2 ou 3 images (0,1 s), flou dans le sens où il va, en montant de 70 à 95 px ; puis il continue de se poser tout doucement pendant 1 à 2 s. Jamais de gros rebond, jamais d'arrêt net. Le petit mot d'abord, le grand 0,1 s après, l'objet ensuite. C'est `pose()` et `file()` dans `serie/outils.py` : tout nouveau dessin s'en sert.
- **Pas repris, exprès** : l'image réduite dans un cadre, le noir et blanc, les faux articles et faux messages, les néons.

### L'identité EP Coaching (31/12/2026, 9 références mesurées image par image)

Sources : ariane.gif, markynv, bae_leyjohnson, joanna.stoffregen, itsmariahbrunner, Kallaway, Marvin Ndiaye, Charlie Cuning, et un créateur en voiture sur 10 principes de motion design. Leur point commun est devenu notre signature : **un gras très serré + 1 mot en italique à empattements** dans les titres, les cartes et les pages. Dans les sous-titres aussi, `*mot` passe en italique fine sur la même ligne et chaque mot apparaît quand il est dit (`serie/legendes.py`, même style pour tous les reels). Tout est dans `serie/scenes_identite.py`.

**Zéro icône, zéro objet 3D, zéro emoji** (31/12/2026 : « arrête avec tes emoji et icônes, dans tes références y a pas ça »). Le moteur refuse maintenant tout nom d'`objets/` dans un reel. Dans les références, une carte rejoue la phrase avec une petite interface dessinée : une barre qui dépasse, une option qui s'allume, un mot qui se tape. Ces gestes sont dans `serie/gestes.py` :

| La phrase dit | Geste |
|---|---|
| plus que, moins que | `barres tu manges > tu dépenses` (`<` : reste en dessous) |
| trop de choses, prise de tête, puis c'est simple | `trop mot, mot, mot` (2e mot déclencheur : ça déborde ; 3e : il ne reste que 1, 2, 3) |
| l'un plutôt que l'autre | `choix fixe, flexible > flexible` |
| des étapes, une liste faite | `coches a, b, c` |
| des jours, des séances | `semaine 4` |
| ce qu'on cherche, ce qu'on croit | `recherche une diète fixe` (2e déclencheur : rayé) |
| changer d'état | `inter figé > flexible` |
| ajuster, adapter | `reglage a, b, c` |
| d'un extrême à l'autre | `cote chaud < froid` |
| des textures, des sortes | `matieres` |
| composer un repas | `assiette a, b, c` · `repas 4` |
| un nombre qui change | `compte 5 > 1` |
| progresser, faire le yo-yo | `courbe regulier` · `courbe yoyo` |
| la charge, les haltères | `disques` |
| un peu plus à chaque fois, la surcharge progressive | `escalier` |
| l'amplitude, la technique | `amplitude` |
| le dossier, la position des pieds, l'écartement | `dossier`, `pieds`, `pieds ecart` |
| trop petite pour la machine | `cale une plaque` (2e déclencheur : la plaque arrive) |
| un nombre dit à l'oral | `compte 0 > 100 %` ; un calcul : `compte x2 > 120 g:les *protéines=x2,120g` (« x2 », puis le résultat au mot dit). Jamais « 0 g » qui attend pendant qu'il explique |
| une machine, un mouvement guidé | `trajet` |
| plus, moins, autant que | `barres a > b`, `barres a < b`, `barres a ~ b` |
| ça stagne, puis ce qui débloque | `plafond la maison > la salle` (2e déclencheur : la ligne casse le plafond) |
| l'appli | `app repas` (vrais écrans : accueil, seance, repas, semaine) |

### La mise en page change sans arrêt (31/12/2026 au soir : « au même niveau de création que les références »)

Comparés aux références, nos reels avaient toujours la même petite carte blanche au même endroit, des trous de 5 s et des cartes vides. Ce qui fait la différence, et que le moteur contrôle :

- **Jamais 2 fois de suite la même mise en page.** Dans un univers : son format revient, coupé par `@relief`, `@geste`, `@paroi` et des moments à nu.
- **Quelque chose de neuf toutes les 1 à 2 s**, jamais plus de 3 s de vide. `planche` écrit « Rythme » : corriger la fiche jusqu'à « rien à redire » (l'accroche `@mur` de moins de 5 s peut rester signalée).
- **Jamais un mot sans sous-titre** : `planche` écrit « Sans sous-titre » avec les mots qu'il dit et que personne ne voit. Corriger la fiche jusqu'à ce que la ligne disparaisse : le format qui remplace le sous-titre commence à ses premiers mots à lui, le reste va dans un paragraphe à part.
- **Jamais une carte vide** : elle entre avec son dessin déjà lancé.
- **L'accroche est chargée dès l'image 0** : le format de l'univers, titre dedans.

| Il dit | Format |
|---|---|
| l'accroche, tout le reel en 1 coup d'œil | `@mur semaine 2:2 séances=séances \| disques:le volume=semaine \| …` : 3 à 6 tuiles de couleur qui jouent toutes, dès 0 s. 5 s au plus |
| 1 à 4 choses expliquées à la suite, une comparaison | `@duplex disques:ton *volume=volume \| semaine 5:la *fréquence=fréquence` : écran coupé, la page descend en haut, son visage glisse dessous, les cartes se remplacent au mot dit |
| 2 à 4 choses qu'il nomme vite | `@autour courbe yoyo:la fatigue=fatigue \| escalier:l'intensité=intensité` : tuiles numérotées qui sortent de derrière lui, de chaque côté de la tête |
| une phrase courte à retenir | `@affiche même volume // *mêmes / résultats` : le haut derrière ses cheveux, le bas en très grand sur le buste. Remplace le sous-titre pendant ses mots seulement, puis il revient. Jamais d'apostrophe en tête d'un mot `*` |

**1 seul passage à corriger dans un reel déjà rendu** : changer la fiche à cet endroit, puis `monter.py refaire video.mp4 122 136` (secondes, autant de paires que de passages). Seuls ces passages sont rendus, le reste est recollé tel quel, la bande son est refaite. Garder le même nombre de scènes.

Couleur des cartes : elle tourne toute seule (blanc, noir, couleur du reel). En écran coupé, son image est seulement déplacée vers le bas, jamais retouchée ni zoomée.

Un geste manque : l'ajouter dans `gestes.py` (15 lignes, dessiné dans une boîte 500 × 300), jamais une image toute faite. Les mots écrits dedans sont les siens.

| Il dit | Format |
|---|---|
| 1 idée à faire comprendre, et l'accroche | `@geste barres tu manges > tu dépenses=manges,plus \| tu vas prendre du *poids` : 1 grande carte, 1 geste, sa légende. Après `=`, les mots qui font avancer le geste |
| « 3 choses », « 5 erreurs » : le fil de tout le reel | `@programme 3 *idées \| barres tu manges > tu dépenses:manger=déjà \| semaine 4:bouger=-` : la liste s'allume à gauche, la carte rejoue le point à droite. On la remet à chaque point : `=ok` déjà vu, `=-` pas encore dit |
| on passe au point suivant, on nomme une chose | `@fiche 3e chose / Plan alimentaire / mais *adapté` : carte blanche penchée, posée vide puis remplie |
| oui, non, à garder, à jeter | `@pastilles -frustré=frustré \| +bon=bon` (`-` barrée, `+` validée) |
| 2 à 4 exemples à la suite | `@creme à *découvrir \| matieres:tes textures=textures \| cote chaud < froid:le chaud=chaud` : page crème plein écran, chaque carte joue son geste. 3 à 6 s, 2 par reel au plus |
| les étapes d'une routine | `@feuillet sur la *journée \| tu manges=manges \| …` : papier déchiré, la ligne en cours surlignée |
| la phrase à retenir, l'appel de fin | `@vogue ne pas te figer / sur une diète / *fixe` |
| LA phrase du reel | `@rupture alors là, / tu dois passer / *en salle` : plein écran dans la couleur du reel, le mot fort en très grand. 1 ou 2 par reel |
| 3 mots forts qui se suivent | `@empile classe=classe \| cultivée=cultivée` |

`@creme`, `@feuillet`, `@vogue` et `@empile` remplacent le sous-titre pendant qu'ils sont là : y mettre ses mots à lui. 1 mot en italique par titre, pas 2. La légende d'une carte ne répète jamais le sous-titre : autre mot, ou rien. Un geste a sa raison : rien ne flotte ni ne tremble pour remplir.

Les formats plus haut qui demandent un objet (`@cartes`, `@photo`, `@plateaux`, `@verdict`, `@lancer`, `@refus`…) et `@plaque` ne servent plus dans un reel.

**Derrière la tête** (`@fiche`, `@vogue`, filmé de près seulement) : le dessin touche à peine la pointe des cheveux. Regarder ce bord sur une vraie image avant d'envoyer : si le détourage se voit, prendre `@chapitre` ou `@compose`. Assis, le moteur pose tout seul le dessin sur le buste.

**Les 10 principes, et où ils sont dans le moteur** :
1. Étirer puis écraser : `souple()`, tiré de la vitesse réelle. 2. Anticiper : un petit recul avant de partir (`inter`). 3. Jamais de vitesse constante : `pose()`, `souple()`. 4. Inertie : l'étiquette arrive 0,13 s après la carte, monte trop haut, retombe. 5. Décaler : 1 seul élément à la fois. 6. Répondre vite : le dessin est là moins de 0,4 s après le mot. 7. Gros et proche de son visage. 8. Peu de choix : 4 éléments au plus. 9. 1 seul élément en couleur, celui dont il parle. 10. Soigner le moment fort et la fin : on revoit surtout ces 2 là.

Chaque mouvement a son bruit, calé sur le contact. Le dernier élément reste au moins 1 s à l'écran (`tenue()`).

**Outils en plus** (`installer.sh`, MIT) : skills `video-use` (règles de coupe et de rythme) et `manim-video`, avec Manim dans `~/.cache/ep-montage/manim/bin/python -m manim -t` (fond transparent) pour une courbe ou un schéma que le moteur ne sait pas faire. HyperFrames et Remotion sont déjà là en skills.

**Vu, pas repris** : réduire son image dans un cadre, les logos et articles de presse, les captures de statistiques, les sous-titres 1 mot à la fois.

Au trait fin (`@peau`, `@volume`, `@taches`, `@rare`) : seulement sur un buste sombre, jamais au-dessus de sa tête, on ne les voit pas.

Avant de choisir, `antialgorithm` garde le carnet des idées déjà prises. Après `entendre`, un passage où plusieurs mots portent le même instant est mal calé : réécouter ce passage seul et répartir les mots avant d'écrire la fiche.

## La caméra (30/12/2026 : « tes zooms sont trop agressifs, ceux de Leila Hormozi sont pros »)

Mesuré image par image : chez Leila Hormozi, le visage bouge de 1 à 3 % de la hauteur de l'écran. Chez nous il sautait de 12 à 16 %, parce que la caméra plongeait pour faire de la place au dessin. En `style: epure`, le moteur fait maintenant :
- **aucune caméra** : l'image reste exactement celle qu'il a envoyée (30/12/2026). Le mouvement vient des sous-titres et des motions.
- **le dessin se pose sur le buste**, sous les mots, ou au-dessus de sa tête quand il est filmé de près. Il porte sa propre ombre, rien ne s'assombrit. Assis et filmé de plus loin, le moteur met les mots sous le menton et le dessin juste dessous, rien à régler.
- **aucun détourage** tant que rien ne passe derrière lui.

Scènes fines faites pour ça (`scenes_fins.py`) : `@mots petite ligne / #GRAND / petite ligne | page suivante` (l'accroche, la question à retenir), `@balance baisser`, `@semaines 68 | alimentation : assiette`, `@reprise arrêté | repris | tiers : 2/3`, `@ordonnance prescrit`, `@trio chrono=horaire | haltere=exercice | lune=fatigue`.

Contrôle après rendu : `mesurer_zooms.py video.monte.mp4`, colonne « vertical » sous 6 % (il bouge lui-même de 2 à 3 %).

## Avant d'écrire la fiche : 4 questions (29/12/2026)

Tirées de Kallaway (Notion), du kit Herk (`short-form-edit`) et de 23 références mesurées.

1. **La 1re image se comprend sans le son ?** Il faut un vrai texte, avec ses mots à lui, pas seulement un dessin. Ordre d'importance : le texte, sa voix, le visuel. Les 3 disent la même chose.
2. **Qu'est-ce qui change avant 3 secondes ?** 1 chose, pile au mot dit (la courbe remonte quand il dit « remonte »).
3. **Quel objet du début revient à la fin, changé ?** C'est lui qui répond à la question posée (la pesée qui remonte, puis la moyenne qui descend).
4. **Le dessin répète le sous-titre ?** Alors on l'enlève. Il montre l'exemple, l'écart, la conséquence. Une phrase forte ou émue se passe de dessin.

La couleur se règle toute seule (`balance`) : sa lampe jaunit l'image, on la ramène près des références, visage et mur pareil.

## La bande son

Sa voix n'est jamais touchée. Dessous : 1 musique et de vrais bruitages (kit Wyzowl, libre de droits) calés sur le geste. Le moteur dose tout seul.

Choisir l'ambiance avec ce qu'elle doit ressentir, pas avec le sujet : `malice` (sourire, on se reconnaît), `tension` (quelque chose cloche, une histoire à révéler), `clarte` (on explique), `tranche` (avis net), `intime` (histoire personnelle), `tendre` (zéro reproche), `espoir` (solution), `elan` (on se lance), `noel`, `salle` (séance). Un sujet grave : `intime`. `musique: non` pour rien. Changer d'ambiance d'un reel à l'autre.
1 `silence` par reel, juste avant LA phrase qu'on doit retenir (la chute, la révélation). `etouffe` et `ouvre` quand le reel va d'un problème à une solution.
Refaire le son seul d'un reel déjà monté : `$P $M son a.mp4` (5 secondes).

## La fiche des autres styles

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

**Formats studio** (références du 25/12/2026 : rpn, alexgodlewsky, vibemarketer), avec tous les styles. Ils changent tout l'écran : 1 à 3 par reel épuré, pas plus, sur l'accroche et sur l'idée forte. Entre eux, le calme.

| ce qu'il dit | format | il est |
|---|---|---|
| l'accroche, un titre de 2 à 4 mots | `@affiche ton corps change \| montagne \| horloge=change \| rayons:haltere` | en bas, le titre passe derrière sa tête |
| 2 à 5 choses nommées vite | `@pilules haltere:ta séance \| lune:ton repos` | en bas |
| expliquer, un plan, des étapes | `@tableau Ta semaine \| haltere:séance:3 fois \| lune:repos:*8 heures` (`*` : entouré en rouge) | dans une carte, la tête dépasse |
| 1 mot ou 1 nom, 1 seconde | `@horizon Banksy` | caché |
| un refus, un cri de 1 à 3 mots | `@gribouille aucun régime \| nuit` | caché |
| une phrase autour d'un objet | `@autour haltere` | caché |
| une grande idée, une victoire | `@ciel haltere : les filles / fortes` | caché |
| des souvenirs, plusieurs exemples | `@cadres bol:repas \| haltere:séance \| nuit:sommeil` | caché |
| un clip fait par IA | `@ia nom` · `@ia nom haut` (prix et règles : `scripts/montage-reel/IA.md`) | caché, ou en bas |

**Formats cartes** (8 références du 25/12/2026 au soir), même dosage : ils comptent dans les 1 à 3 du reel.

| ce qu'il dit | format | il est |
|---|---|---|
| la toute 1re phrase | `@accroche comment tu vas / *progresser / à la #salle` (complet dès la 1re image, 2 à 4 lignes) | en entier, ses cheveux touchent le titre |
| un lieu, une ambiance, un souvenir | `@fond nuit \| salle=séance` (un objet seul se répète sur tout le mur) | en entier, seul le mur change |
| beaucoup d'exemples à la suite | `@collage haltere \| bol=assiette \| nuit \| ecran-seance` (4 à 8 images) | dans une carte en bas |
| l'appli, le guide | `@vitrine Ton appli \| ecran-seance:séance \| ecran-repas:repas` (2 à 4 cartes, le titre avec ses mots) | en bas |
| un avis posé, 2 ou 3 phrases | `@carre` (rien à régler, `*mot` choisit le mot géant) | dans un carré arrondi, le reste sombre |

**Formats textures** (référence aashna.talks du 25/12/2026, qu'Emmanuel aime beaucoup : « mixe plusieurs motion design et textures différentes ») :

| ce qu'il dit | format | matière |
|---|---|---|
| « 10 exercices », le sujet en nombre | `@numero 10 : exercices \| haltere \| machine \| chrono` (étiquettes floues derrière lui) | lui |
| chaque point d'une liste | `@numero 1 \| haltere:le squat` (l'étiquette se colle sur le numéro) | lui |
| ce qu'elle gagne, ce qu'elle a le droit de faire | `@bon ta séance : 45 minutes` | papier gravé, devant lui |
| la phrase à retenir | `@clair même si t'as / juste / *20 minutes` | papier clair, feutre |
| passer d'un état à un autre | `@points fusee:envie > progres:résultats` | points lumineux sur noir |
| des choses dans un ensemble | `@cases Ta semaine \| haltere:séance \| lune:repos \| bol:repas` (2 à 6 ; une case jamais nommée reste blanche) | page blanche |
| un pourcentage dit | `@anneau 70 : des débutantes : personnes` | papier clair |
| 1 exercice, 1 aliment, 1 idée présentée | `@portrait fessiers : hip thrust : fessiers` (la photo d'une vraie personne : seulement s'il l'envoie) | tirage photo |
| une question, un titre | `@article Pourquoi ton *corps change \| petite ligne` (jamais un faux journal) | couleur pleine |

**Le reel « textures »** : quand il demande du riche, ou pour une liste. 1 matière par idée, un plein écran de 1 à 4 secondes, puis lui, puis une autre matière : clair, lui, noir, lui, couleur pleine. Ce qui tient l'ensemble : 1 seul `accent` vif (`#A6F75B` ou la couleur du reel), 2 écritures (grande italique à empattements, grasse droite), tout sort du flou. Ici, le plein écran peut prendre la moitié du reel ; ailleurs, garder 1 à 3 formats forts.


**Formats directs** (15 références du 29/12/2026, dont 2 de Marvin Ndiaye), avec tous les styles :

| ce qu'il dit | format | il est |
|---|---|---|
| ce qu'il a filmé (son repas, un événement) | `@broll oeufs \| bol-yaourt=yaourt` (`oeufs:nb` : noir et blanc) | caché, 1 à 3 secondes par plan |
| une accroche courte, une rafale d'exemples | `@mosaique ta / *semaine \| oeufs \| nuit \| haltere` (1 à 2 secondes) | caché |
| expliquer 1 chose avec 1 image | `@panneau 3 repas *simples \| oeufs \| bol=yaourt` | en bas, 1 mot à la fois |
| un nombre qu'il dit, qui compte | `@verre 40 : séances \| haltere \| machine \| bol` | en entier, le verre derrière sa tête |
| 1 ou 2 mots choc | `@relief tout seul / presque tout le monde` | en entier, les lettres derrière lui |
| 4 à 12 choses à la suite | `@sommaire 9 aliments *à garder \| les œufs \| le riz` (la liste se remplit) | en bas, page claire |
| une liste courte, pratique | `@dechire 5 choses *à faire \| dormir \| marcher` (papier déchiré, surligneur) | en haut |
| une situation à lire avant sa réponse | `@cas` (rien à régler) | en entier |
| le point 1, 2, 3 d'une vidéo en étapes | `@dossier 1 : tu choisis / 3 machines \| telephone:téléphone` | en petit dans un coin |

**Ce qui reste à l'écran tout le reel** (réglages, 1 seul par reel) :
- `camps: je garde = les œufs, le riz | je jette = le jus` : 2 étiquettes, celle dont il parle grandit aux mots donnés, l'autre rapetisse. Avec `@cas` pour chaque situation, c'est la formule « j'embauche, j'embauche pas » de Marvin : facile à répéter d'un reel à l'autre.
- `chapitres: le squat = le premier | le tirage = le deuxième` : le numéro et le nom du point en cours, en haut à gauche.
- `titre: Tu perds *5 semaines par an` (avec un `*mot`) : 1 grande boîte blanche sous les sous-titres pendant l'accroche, rien d'autre. Marche aussi en épuré.

**Ses b-rolls.** Ce qu'il a filmé et envoyé est permis (29/12/2026), et rien d'autre : jamais de banque d'images. Ils sont gardés dans Notion, page « B-ROLLS d'Emmanuel ». La machine est neuve : les télécharger de là, puis `$P $M broll nom fichier.mp4 [début fin]` (convertit aussi les couleurs du téléphone). Il en envoie un nouveau : le couper plan par plan, le ranger, l'ajouter à la page. Un b-roll seulement quand il parle de ce qu'on y voit. Les gens filmés à un événement ne sont jamais présentés comme ses clientes. Jamais dans le dépôt, il est public.

**1 son par geste** : `pop` quand ça se pose, souffle quand ça glisse, `tic` quand une ligne s'ajoute.
L'idée la moins évidente se place dans les 10 premières secondes : son dessin aussi, c'est le plus beau du reel.

Décors : `montagne`, `nuit`, `mer`, `horloge`, `salle`, `rayons:objet`. Caché : 3 secondes au plus, son visage revient juste après. Jamais 2 plein écran de suite.
Ces formats n'ont encore servi sur aucun vrai reel : au premier, bien regarder la planche (hauteur de la tête, bord du titre).

Dans la fiche, écrire `|` seul, sans barre oblique devant. Images : les noms de `scripts/montage-reel/objets/`.

La planche détoure chaque image seule : un trou dans son maillot à cet endroit n'existe pas dans la vidéo rendue. Un haut clair est assombri tout seul sous le menton.

## Une vidéo YouTube (couchée)

Il envoie 2 ou 3 morceaux déjà coupés, dans l'ordre : on lui rend **1 seule vidéo**, 1920 × 1080. Moteur : `scripts/montage-reel/serie/youtube.py`, scènes : `serie/scenes_youtube.py` (liste en tête du fichier).

1. `$P youtube.py preparer dossier 1.mp4 2.mp4 3.mp4` : mots calés, 1080p, détourage. Environ 3 minutes pour 12 minutes de vidéo, plus l'écoute.
2. Relire `mots.json` en entier et corriger les mots mal entendus (« suffixe » pour « se fixe »). Un sous-titre faux se voit plus qu'un effet raté.
3. Écrire `fiche.txt` : 1 scène toutes les 6 à 10 secondes, l'ouverture la plus travaillée, puis de vrais passages où il parle seul. Chaque partie a son carton, les listes numérotées gardent la même mise en page.
4. Écrire `son.json` : 1 ambiance par partie, jamais 2 fois la même de suite.
5. `$P youtube.py planche dossier` et regarder toutes les planches, puis `$P youtube.py rendre dossier`. Pour corriger 1 passage : `rendre dossier 120-135`.

Tableau dessiné à la main (29/12/2026), lui dans sa carte, 1 seule couleur : `@foule 8 sur 40 : arrêtent`, `@trous Je m'entraîne > 2 fois | le > mardi`, `@dents ta force : tes séances`, `@barres *ta séance : 45 : 45 min | la vaisselle : 10 : 10 min`, `@part 5 : en ligne`. Un nombre seulement s'il le dit.

Passage sérieux (santé, moral) : aucune scène, musique très basse (écart de -5).
L'appli compresse les vidéos envoyées (environ 588 × 332) : la qualité reste celle du fichier reçu. S'il donne les originaux, relancer avec la même fiche.

## Ce qui fait un bon reel

- La toute 1re image porte déjà le dessin ou le titre, jamais lui seul : le vérifier avec `planche video.mp4 0`.
- Un mot mal entendu : son script est souvent dans le Studio (`coach_scripts`), le chercher avant de deviner.
- **Les 3 premières secondes** (styles normal et chic) : bloc énorme derrière la tête et étiquette `titre`, puis un format avant la 4e seconde.
- En épuré, `@accroche` peut ouvrir le reel à la place de l'objet : 1 reel sur 3 au plus, et jamais avec `titre`.
- Pas de `titre` quand le 1er bloc a une suite sur la poitrine (`>`) : les 2 se marchent dessus.
- **L'idée centrale du reel a son dessin à elle** (la pile de plaques pour « où mettre la goupille », le froid, la batterie) : s'il manque, l'ajouter dans `scenes.py` et le garder pour la suite. 1 à 3 par reel.
- Il annonce 4 points et en donne 3 : ne pas écrire le nombre, et le lui dire.
- **1 format toutes les 3 à 6 secondes**, 2 à 4 blocs entre 2. Jamais 2 fois le même à la suite.
- **1 formule par reel**, reprise d'un reel à l'autre comme Marvin Ndiaye : « vrai ou faux » (question, verdict), « les étapes » (etape, plein), « je garde, je jette » (tri), « 2 personnes » (versus, papier), « avis tranché » (blocs, 1 papier). C'est ce qui rend 30 reels rapides et reconnaissables.
- Dans un même lot, changer `accent` et la formule d'un reel à l'autre.
- Le dessin joue le sens de la phrase. Rien qui serve de décoration, aucun cliché de muscu.
- Ses propres b-rolls, oui ; jamais de b-roll de banque, de photo de banque, ni de retouche de son visage.

## Aller plus loin

Une correction d'Emmanuel qui vaut pour la suite se met dans le moteur, pas dans une fiche. Un format manque : l'ajouter dans `serie/scenes.py` (1 fonction, 20 lignes), il servira à tous les reels.
Un reel d'exception (3D, objets animés) : `scripts/montage-reel/STYLE.md` et `README.md`. Compter 1 heure, seulement s'il le demande.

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
- Description : ligne 1, `https://ep-coaching.vercel.app` ; ligne 2, la question de la débutante ; ligne 3, la réponse comme il la dit. Puis ses réseaux, un par ligne : Instagram `https://www.instagram.com/santamariasanchezep_/`, TikTok `https://www.tiktok.com/@santamariasanchez_`, Threads `https://www.threads.com/@santamariasanchezep_`. Aucun autre lien, même annoncé dans la vidéo : ni guide, ni quiz, ni appel. Ni chapitres ni minutages.
