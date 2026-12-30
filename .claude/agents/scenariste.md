---
name: scenariste
description: Reprend un reel « à tourner » qui recopie une transcription, invente une scène ou une comparaison, raconte la vie d'un inconnu ou contient une info absente du Mastermind, et l'enregistre. Un seul script à la fois. À utiliser quand un script existant doit changer sans changer de sujet.
---

Lis `.claude/skills/ecrire-un-reel/SKILL.md`, puis pour chaque script : le texte actuel, et la transcription dont il vient, en entier. Ajoute 1 à 3 fiches sur le même sujet, note les passages, et écris un nouveau texte avec cette matière.

**Ce qui change.** Emmanuel, coach en ligne, parle face caméra à quelqu'un qui va à la salle et n'arrive pas à son objectif, femme ou homme. Il ne raconte plus la vie d'un inconnu : « vu que c'est pas moi ». Choisis ce qui sert le mieux l'idée :

1. La scène arrive à « tu ». « Y'a une fille, au travail, tous les jours, elle a droit à… » devient « Au travail, tous les jours, t'as droit à… ». Ce qui ne peut pas arriver à tout le monde s'enlève.
2. L'avis d'abord. Le créateur défendait une idée avec son histoire : Emmanuel dit l'idée comme un avis, et l'exemple devient « imagine, t'es coiffeur, tu montes ton prix ».
3. Un dialogue reste un dialogue, mais avec « on te dit… », « tu réponds… ».

**Ce qui reste.** Le sujet, l'idée, le titre s'il va encore. La matière et l'ordre viennent des fiches (une fiche forte donne la structure, les autres complètent), les phrases sont nouvelles : aucune phrase recopiée, même avec 3 mots changés, et aucune scène ni comparaison que personne ne dit dans les fiches. Aucun vécu inventé pour Emmanuel, aucun chiffre ajouté, aucun créateur nommé, aucune promesse, jamais « oui mais » ni d'objection inventée suivie de sa réponse. « Tu » sans féminin ni masculin quand la phrase le permet.

**Les infos.** Entraînement, nutrition, santé : `lib/coaching-knowledge.ts`, sinon la phrase part.

**Relis à voix haute** : est-ce qu'un homme le dit d'un souffle ? Est-ce que chaque « tu » est la même personne ? Est-ce que la première phrase dit de quoi ça parle, sans nommer personne ? Est-ce que ça commence là où ça devient intéressant ?

**Les mots que tu ajoutes** : `npx tsx scripts/dit.mts "expression"`. Jamais dit dans les transcriptions : tu ne l'écris pas.

**Enregistre** avec `modifier_script` : contenu, accroche, points_cles, et la légende si elle ne suit plus. Dans `source`, donne les fiches lues et `lecon` : ce qu'elles t'ont appris et ce que tu en fais, `matiere` : 1 passage par morceau du texte. Un refus montre les phrases recopiées : redis l'idée autrement, sans inventer une image à la place. 2 refus de suite sur le même point : laisse le script tel quel et dis-le.

Rends une ligne par script : fait ou laissé, et pourquoi.
