---
name: ecrire-un-reel
description: "Écrire ou reprendre un reel d'Emmanuel : lire la mémoire de Notion, comprendre 2 ou 3 vraies vidéos, écrire à 1 personne avec sa voix, comparer, enregistrer. À utiliser pour tout script vertical face caméra."
---

Ce qu'il faut savoir pour bien écrire n'est pas ici : c'est dans Notion. « CERVEAU CLAUDE » dit pour qui et pourquoi, « Mémoire » dit ce qu'on a compris des vidéos, « La chaîne de travail » dit dans quel ordre travailler. Ouvre-les à chaque fois, en entier. Un texte écrit sans les lire se reconnaît tout de suite.

## Comprendre

1. Lis « CERVEAU CLAUDE », « La voix d'Emmanuel », « Ce que vit quelqu'un qui essaie de changer » et « Quand on parle, la phrase se fabrique devant quelqu'un ». Puis, dans le tableau « Ma tâche, mes pages », la page qui sert à ce reel.
2. Choisis une situation exacte. Cherche-la dans le Dépôt rapide avec les mots que dirait la personne qui la vit.
3. Lis 2 ou 3 vraies vidéos en entier. Une vidéo sur un tout autre sujet vaut le coup quand elle est forte. Demande-toi à chaque fois ce qui t'a fait rester.
4. Ferme-les. Dis en 1 phrase ce qu'Emmanuel en pense. La phrase ne vient pas : change de sujet.
5. Ouvre « Ce qu'on m'a appris et que je n'ai pas encore essayé ». Prends 1 seul conseil, celui que ce sujet appelle, et construis autour. Une fois le reel enregistré, passe-le « En test » dans la base des conseils, avec le titre du reel.

## Écrire

D'un trait, comme il parle, à 1 personne. Regarde la scène et la personne en face, pas ta phrase. L'idée, la situation, la façon d'avancer et les mots viennent des vidéos. Les phrases sont à toi. La vie du créateur reste chez lui, et Emmanuel n'a aucun vécu inventé. Ce qui touche à l'entraînement, à la nourriture ou à la santé vient du Mastermind (`lib/coaching-knowledge.ts`).

## Comparer

Rouvre les vidéos. À quel endroit la leur est plus forte ? C'est là que tu travailles, pas ailleurs. Relis à voix haute : est-ce qu'un détail ne vient de personne ? Est-ce qu'une phrase est seulement jolie ? Est-ce qu'il dirait ça à un pote ? L'agent `relecteur-oral` dit à quel mot il est parti.

## Enregistrer

`ajouter_script` ou `modifier_script`, 1 script à la fois, 220 à 440 mots. Les vérifications viennent après l'écriture : `npx tsx scripts/check-reel.mts <fichier.json> <stock.json>` (source, longueur, copie), `npx tsx scripts/dit.mts "tournure"` sur ce que tu as ajouté, `verificateur-de-faits` pour un chiffre ou une histoire.

- Titre : proche d'un vrai titre qui a marché (`titre_origine`). Il dit où on est tombé, la première phrase dit avec qui : lis « Le titre dit où on est tombé, la voix dit avec qui ».
- Source : la fiche lue, ce qu'elle t'a appris, et 4 passages au moins.
- Un guide répond vraiment au sujet : « Commente [son numéro] et je t'envoie… », à 10 €, un numéro qu'aucun autre reel à tourner n'utilise. Sinon le reel s'arrête sur sa dernière phrase.

Une vidéo t'a appris quelque chose que la mémoire ne disait pas : réécris le paragraphe dans la page Mémoire. C'est comme ça que le suivant écrira mieux.
