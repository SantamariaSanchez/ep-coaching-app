---
name: ecrire-un-reel
description: Écrire ou reprendre un reel du compte d'Emmanuel, du passage d'origine jusqu'à l'enregistrement dans le Studio. À utiliser pour tout nouveau script, toute réécriture et chaque passage de la routine reels.
---

Résultat attendu : un seul reel, qu'Emmanuel a envie de tourner demain matin parce qu'il pense vraiment ce qu'il dit, et qu'elle a envie d'envoyer à quelqu'un. Un script à la fois, jamais une série écrite d'un trait.

## 0. Ce qui marche déjà

Emmanuel envoie une capture Instagram par jour, notée dans « Résultats des reels » (Notion, sous le PROCESS MAÎTRE). C'est la seule source de vues, on n'en cherche pas ailleurs. Avant d'écrire, ouvre les 5 reels les plus vus et les 5 moins vus du même âge et compare une seule chose : ouverture, sujet, format ou fin. Un reel qui marche se reteste, 3 dans le même sens font une leçon.

## 1. Le passage

Lis en entier, juste avant d'écrire, une ou deux transcriptions du même créateur (Notion, Dépôt rapide). Choisis UN passage et garde ce qui a marché : son avis, son ordre, ses relances, ses mots exacts. Jamais de synonyme : un mot qui marche chez lui reste ce mot (« complications » ne devient pas « galères », « bon nulle part » ne devient pas « tu sais rien faire »). Change seulement le monde autour : la salle, manger, son corps, sa vie de débutante.
Un business man qui parle d'argent sert autant qu'une coach : « La majorité des gens qui font pas de vidéos, c'est pour 5 ou 6 personnes autour d'eux » devient « La majorité des filles qui osent pas s'inscrire à la salle, c'est pour 5 ou 6 personnes ».
Si le passage est un avis, c'est aussi celui d'Emmanuel : il l'a déposé parce qu'il est d'accord. « Moi je pense » est permis, une scène vécue inventée jamais.

Où le trouver : la « Banque de passages (mot pour mot) » dans Notion, sous le PROCESS MAÎTRE, lignes à l'état « Libre » dont « Servi pour » ne contient pas « Reel ». Lis la colonne « Attention », puis ouvre la fiche entière. Rien qui convient : `chasseur-de-sujets`, ou 4 à 6 agents `mangeur-*` par petits groupes (`EQUIPE.md`). Un bon passage trouvé en route va dans la banque.
Copie d'abord le passage tel quel, puis remplace seulement les mots de son monde à lui et passe au féminin. Relis les 2 côte à côte : tout autre mot changé se remet. Demande-toi à chaque phrase si c'est encore vrai à la salle : « une entreprise achète ta prévisibilité » devient faux avec une salle de sport, donc ce passage ne se transpose pas. Pour ça, 2 colonnes : à gauche les phrases exactes du passage, à droite ce que chacune devient pour elle. Le reel se construit avec la colonne de droite. Une phrase sans rien à gauche est de toi : garde-la seulement si le texte ne tient pas sans elle, et relis-la avec le reste : c'est là que naissent les contradictions.

## 2. Quatre lignes avant le texte

- L'avis, en une phrase avec laquelle quelqu'un peut ne pas être d'accord.
- À qui elle l'enverrait, et pourquoi.
- Ce qui change au milieu (une objection, un fait, un cas où il donne raison à l'autre).
- Le titre : ce qu'elle veut ou ce qu'elle vit, avec les mots qu'elle taperait (`REEL_TITLE_RULE`).

Pour une histoire : qui veut quoi, ce que la personne perd si ça rate, les 2 choses qui changent la situation, ce qu'on garde pour la fin. S'il en manque une, change de sujet.

## 3. La voix

Les règles : `REEL_OPENING_RULE`, `REEL_VOICE_RULE`, `REEL_LENGTH_RULE` dans `lib/claude-writing-policy.ts`.
Voilà comment ça sonne pour de vrai : « Je supporte pas les gens qui prennent un plaisir de fou à lire des concepts, lire des livres, perdre du temps, mais prennent pas un plaisir de fou à passer à l'action. » ; « Donc déjà je vais vérifier si c'est vrai. Donc déjà, c'est pas vrai. » ; « On fait pas les choses parce qu'on a envie de les faire, on fait les choses parce qu'il faut les faire. »
Ce qui a été refusé par Emmanuel : le riz le soir, tenir la salle après janvier, l'homme qui mange que des steaks, la lettre qui tombe d'un livre, le poulet au four. Trop scolaire, ou rien à voir avec elle.

## 4. Preuve avant d'enregistrer

1. `npx tsx scripts/check-reel.mts <fichier.json> <stock.json>` ne trouve rien (`[{ "id", "title", "content", "cta", "source": { "lien", "createur", "passages", "fichier" } }]`, où `fichier` est la transcription entière copiée hors du dépôt : chaque passage doit s'y trouver mot pour mot).
2. Posé à côté de 5 autres du stock, il n'a ni la même ouverture, ni le même plan, ni la même fin. Le plan usé : constat, scène, conseil, « Oui mais », avis, consigne.
   Son avis arrive dans les 3 premières phrases, sans « moi je » 1 fois sur 2. Une seule petite chute de fin de paragraphe par reel. Un seul détail daté ou cité par reel (la copine, mardi, 5 heures).
   Mesuré sur 485 vraies vidéos, ce qui nous trahit : phrases trop courtes (vise 16 mots en moyenne, colles-en 3 ou 4 avec « parce que », « du coup »), « Si tu » en début de phrase (« Quand tu » passe mieux), « Toi tu », « ce soir », et les phrases de coach qui comprend tout (« on est d'accord », « je vais pas te mentir »). La réponse se garde après 1 ou 2 exemples, sinon elle part dès qu'elle l'a. Le conseil ne commence pas par « Donc ».
   Un passage qui touche à une maladie se prend sans la maladie, et on ne la remplace pas par un mot plus doux.
3. L'agent `relecteur-oral` ne dit ni « à reprendre » ni « à jeter ». Au 2e essai raté, ne retouche plus : repars du passage source, ou change de passage.
4. Un chiffre ou une histoire vraie : `verificateur-de-faits` n'a laissé ni FAUX ni TROP FORT.

Enregistre avec `modifier_script`, avec `source` (`lib/script-source.ts` : sans elle, ou si le texte ne s'en sert pas, le Studio refuse) et `sujet` (la phrase qu'on taperait dans la recherche, jamais dite). Les points clés reprennent les mots du texte. La dernière phrase et la demande se lisent à la suite. Fini veut dire enregistré dans le Studio et relu là-bas. Dans la Banque, ajoute « Reel » dans « Servi pour » et le titre dans Script.
À reprendre en premier : `mes_scripts` avec `sans_source: true`.
Une erreur qui revient 2 fois se corrige ici ou dans le contrôle, pas seulement dans le script. Pour ajouter une règle, enlèves-en une.
