---
name: ecrire-un-reel
description: Écrire ou reprendre un reel du compte d'Emmanuel, du passage d'origine jusqu'à l'enregistrement dans le Studio. À utiliser pour tout nouveau script, toute réécriture et chaque passage de la routine reels.
---

Résultat attendu : un seul reel, qu'on ne distingue pas d'une vraie transcription, et qui donne envie de l'envoyer à quelqu'un. Un script à la fois, jamais une série écrite d'un trait.

Avant d'écrire, lance les agents `mangeur-*` utiles au reel, en même temps (tableau « Qui appeler » de `EQUIPE.md`, à côté de ce fichier). Le texte se construit avec ce qu'ils rapportent, jamais avec des phrases ou des exemples inventés.

Avant d'écrire, quatre choses doivent être claires en une ligne chacune : le passage réel d'où il vient (agent `chasseur-de-sujets`), le format du compte (`lib/reel-series.ts`), la question que la personne se pose jusqu'à la fin, et à qui elle l'enverrait (ça lui rappelle quelqu'un, ça sert tout de suite, ou ça divise). Pas de destinataire, pas de reel.

Le défaut du 24/12 : des titres qui cachent le sujet (« Il a mis un poulet au four ») et des anecdotes que n'importe quel compte pourrait poster. Écris le titre AVANT le texte, à partir d'un vrai titre de créatrice (page Notion « Vrais titres et débuts des créatrices »). Lis-le seul : une femme qui veut commencer la muscu sait-elle en une seconde que c'est pour elle ? Sinon, change de sujet, pas de mots (`REEL_TITLE_RULE`).

Pour une histoire, réponds en une ligne chacune, et change de sujet s'il en manque une :
- Qui veut quoi, et qu'est-ce que cette personne perd si ça rate ?
- Quelles sont les deux choses qui changent la situation en route ?
- Quelle information est gardée pour le dernier quart ?
Six reels sur dix sont des reels d'aide : un problème précis, ton avis, des étapes faisables ce soir. Pas de personnage, mais une position avec laquelle on peut être en désaccord, défendue du début à la fin. La règle complète est `REEL_STAKES_RULE` dans `lib/claude-writing-policy.ts`. 

Un reel dure entre 1 et 2 minutes : 220 à 440 mots à son débit, le plus souvent 260 à 340 (`REEL_LENGTH_RULE`). Une étude au plus, et dans un reel sur trois au plus : 30 reels sur 36 en citaient une le 24/12, on ne voyait plus que ça. À 45 secondes, il manque de la matière, jamais des phrases : retourne lire la source et garde un fait, une objection ou un moment de plus. Quelque chose change toutes les 60 à 80 mots. Relis chaque paragraphe en cachant les autres : s'il dit la même chose qu'un autre, il part. Si la source ne tient pas une minute, prends-en une autre.

Les nombres s'écrivent en chiffres (« 2 kilos », « 100 euros »), « un » reste « un ».

Écris-le comme on le dirait à une copine. Lis deux ou trois vraies transcriptions du même créateur juste avant : c'est la voix, pas une liste de règles. La première phrase fait 5 à 8 mots et dit de quoi on parle (`REEL_OPENING_RULE`, même fichier) ; le titre dit la même chose. Aucune mise en place derrière : ce que tout le monde croit, puis ton avis, ou directement le moment où ça se gâte. Chaque reel finit à sa façon, et souvent sans blague ni conseil : la dernière information suffit. Le contrôle laisse passer « donc du coup », « tout simplement parce que », « il n'y a pas de problème », et une fois « sauf que » ou « résultat » : ce sont leurs mots, garde-les. Une vraie personne redit son idée importante et donne son avis (« moi je trouve que ») ; elle ne place pas une petite phrase qui claque après chaque explication, et elle n'invente pas une tante ou une grand-mère pour décorer.

La fin fait partie du texte lu : le prompteur montre seulement le texte. Le Studio y ajoute `cta` s'il manque (`lib/reel-ending.ts`), donc relis la dernière phrase et la question à la suite, à voix haute. Les points clés reprennent les mots du texte, jamais ceux d'une ancienne version.
Dans une liste ou un classement avec un guide, la demande peut passer juste avant le dernier point (« Avant de te donner la quatrième, commente 798… ») : celles qui partent à la dernière phrase l'ont entendue. Réservé aux listes dont on attend la fin, jamais deux reels de suite.

Preuve avant d'enregistrer :
1. `npx tsx scripts/check-reel.mts <fichier.json>` ne trouve rien. Le fichier contient `[{ "id", "title", "content", "cta" }]`.
2. Le reel posé à côté de cinq autres du stock n'a ni la même ouverture, ni la même fin, ni la même famille de détails (« deux minutes », « vraiment, vraiment »). Le défaut ne se voit jamais sur un reel seul.
3. L'agent `relecteur-oral` ne dit ni « à reprendre » ni « à jeter ».
4. Avec un chiffre ou une histoire vraie : l'agent `verificateur-de-faits` n'a laissé ni FAUX ni TROP FORT. Lis la source en entier : le meilleur détail y est souvent, plus que dans la vidéo d'origine.

Enregistre ensuite avec `modifier_script` (ou `ajouter_script` si le stock le permet), avec `sujet` : une phrase qui dit de quoi parle le reel, avec les mots qu'on taperait dans la recherche Instagram. Elle va dans la description, jamais dans le texte dit. Si une erreur revient deux fois, corrige ce fichier ou le contrôle, pas seulement le script. Pour ajouter une règle, enlèves-en une.
