---
name: ecrire-une-video-youtube
description: Écrire une vidéo YouTube du compte d'Emmanuel : promesse, titre, miniature, ouverture, parties, fin, description, reel décliné. À utiliser pour tout script long et pour refaire un plan qui perd les gens au milieu.
---

La matière vient des transcriptions de Notion (3 à 6 fiches, dont au moins 1 vidéo longue), les infos du Mastermind, les phrases sont à Emmanuel. Aucun exemple inventé. Règles communes : `.claude/skills/ecrire-un-reel/SKILL.md`, parties 2 et 3.

1. **La promesse** : « À la fin, tu sauras… ». Un savoir ou une décision, jamais un corps ni un délai. Si la phrase ne vient pas, le sujet n'est pas prêt.
2. **Le titre** : un vrai titre qui a marché, avec le problème et la situation exacte. Il promet seulement ce que la vidéo donne. **La miniature** : 2 à 4 mots qui complètent le titre sans le répéter, 1 geste ou 1 objet réel, lisible sur un petit écran.
3. **De 0 à 30 secondes** : la situation à « tu » ou la croyance qui casse, puis ce que la vidéo règle et pour qui. Présentation en 1 phrase (« Moi c'est Emmanuel, coach en ligne »). Ni « salut » long, ni « aujourd'hui on va parler de ».
4. **3 à 5 parties**, 1 idée chacune : l'idée, pourquoi, « concrètement » (le geste exact, avec les nombres vérifiés), un moment de la vie. Une partie qui répète la précédente se coupe.
5. **D'une partie à l'autre** : répondre, puis rouvrir (« Ça règle le réglage. Reste la charge. »). Une boucle ouverte se ferme. La phrase centrale revient au milieu et avant la fin, avec les mêmes mots.
6. **Montrer tôt**, pas à la fin : le geste, le réglage, le logbook, un écran vrai. Avec sa limite en 1 phrase.
7. **L'appli 1 seule fois**, entre 35 et 70 %, juste après le conseil qu'elle règle, pour une fonction qui existe.
8. **La fin** : « Si tu ne retiens que 2 choses », dans l'ordre où les faire, puis 1 geste à faire maintenant. 1 seule demande.
9. **Longueur** : 1 000 à 2 200 mots, environ 220 mots par minute. On ne rallonge jamais. Trop long : on coupe une partie, jamais la promesse ni la limite.
10. **Description** : le lien de l'appli en premier (`lib/brand-links.ts`), 2 phrases, les chapitres. Jamais de lien de guide : un guide s'ouvre par DM.
11. **Le reel décliné** : 1 seule idée, réécrite, utile sans la vidéo.

Preuve avant d'enregistrer : `npx tsx scripts/check-reel.mts` avec `platform: "youtube"`, l'agent `relecteur-oral`, puis `verificateur-de-faits`. `source.matiere` : 6 passages au moins.
