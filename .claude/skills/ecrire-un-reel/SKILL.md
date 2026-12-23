---
name: ecrire-un-reel
description: Écrire ou reprendre un reel du compte d'Emmanuel, du passage d'origine jusqu'à l'enregistrement dans le Studio. À utiliser pour tout nouveau script, toute réécriture et chaque passage de la routine reels.
---

Résultat attendu : un seul reel, qu'on ne distingue pas d'une vraie transcription, et qui donne envie de l'envoyer à quelqu'un. Un script à la fois, jamais une série écrite d'un trait.

Avant d'écrire, trois choses doivent être claires en une ligne chacune : le passage réel d'où il vient (agent `chasseur-de-sujets`), le format du compte (`lib/reel-series.ts`), et la question que la personne se pose jusqu'à la fin.

Écris-le comme on le dirait à une copine. Lis deux ou trois vraies transcriptions du même créateur juste avant : c'est la voix, pas une liste de règles. Chaque reel finit à sa façon : une chute, une question courte, une opinion, un geste.

Preuve avant d'enregistrer :
1. `npx tsx scripts/check-reel.mts <fichier.json>` ne trouve rien. Le fichier contient `[{ "id", "title", "content", "cta" }]`.
2. L'agent `relecteur-oral` ne dit ni « à reprendre » ni « à jeter ».
3. Avec un chiffre ou une histoire vraie : l'agent `verificateur-de-faits` n'a laissé ni FAUX ni TROP FORT.

Enregistre ensuite avec `modifier_script` (ou `ajouter_script` si le stock le permet). Si une erreur revient deux fois, corrige ce fichier ou le contrôle, pas seulement le script. Pour ajouter une règle, enlèves-en une.
