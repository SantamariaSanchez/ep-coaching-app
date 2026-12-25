---
name: ecrire-un-reel
description: Écrire ou reprendre un reel du compte d'Emmanuel, du passage d'origine jusqu'à l'enregistrement dans le Studio. À utiliser pour tout nouveau script, toute réécriture et chaque passage de la routine reels.
---

Résultat attendu : un seul reel, qu'Emmanuel a envie de tourner demain matin parce qu'il pense vraiment ce qu'il dit, et qu'elle a envie d'envoyer à quelqu'un. Un script à la fois, jamais une série écrite d'un trait.

## 0. Ce qui marche déjà

Emmanuel envoie une capture Instagram par jour, notée dans « Résultats des reels » (Notion). C'est la seule source de vues, on n'en cherche pas ailleurs. Avant d'écrire, ouvre les 5 reels les plus vus et les 5 moins vus du même âge et compare une seule chose : ouverture, sujet, format ou fin. Un reel qui marche se reteste, 3 dans le même sens font une leçon.

## 1. Une transcription, suivie du début à la fin

Toutes les transcriptions qu'Emmanuel dépose dans Notion ont déjà marché : ne cherche pas leurs vues, ne les note pas. Prends-en UNE, lis-la en entier, et suis-la : son avis, son ordre, ses relances, ses mots exacts. Le début du reel est son début, la fin est sa fin, sauf quand la sienne vend autre chose.
Jamais de synonyme : « complications » ne devient pas « galères », « discipliné » ne devient pas « motivé ». Change seulement le monde autour (la salle, manger, son physique, sa vie de débutante) et passe au féminin. Un avis du créateur est aussi celui d'Emmanuel, il l'a déposé parce qu'il est d'accord : « moi je pense » est permis, une scène vécue inventée jamais. C'est un homme qui parle : jamais « on se trompe toutes » ni « moi la première ».

Avant d'écrire, relis à voix haute 2 textes de la même forme dans « Vrais reels démontés » (Notion). La page montre aussi une transposition ligne par ligne.

Écris 2 colonnes : à gauche ses phrases, à droite ce que chacune devient pour elle. À chaque ligne, demande-toi si c'est encore vrai à la salle : « une entreprise achète ta prévisibilité » devient faux, donc ce passage ne se transpose pas. Une phrase sans rien à gauche est de toi : 1 sur 3 au plus. Une transcription fait 150 à 200 mots et un reel 220 à 270 : tu gardes presque tout. Il en manque ? Une 2e fiche du même créateur sur le même sujet (`lien_2`), jamais tes phrases. Presque tous les défauts viennent des phrases ajoutées : à chaque correction, cherche d'abord si la source l'a déjà dit.
Le défaut le plus fréquent (6 reels sur 7) : un paragraphe d'exception de plus, « Et si t'as des enfants… », « Et si c'était ton jour de repos… ». C'est là qu'elle part. L'exception tient en une demi-phrase placée avant le conseil, jamais après, ou elle va dans la description. Le 2e (9 reels sur 18) : sa phrase la plus forte a disparu et une phrase à nous a pris sa place, souvent à la fin. Avant d'enregistrer, reprends ses 3 phrases les plus fortes dans la fiche, mots crus compris (« elle te ghoste », « éclaté au sol ») : elles sont dans le reel, et sa fin reste la fin.

Où la trouver : la « Banque de passages (mot pour mot) » dans Notion, lignes « Libre » dont « Servi pour » ne contient pas « Reel ». Lis « Attention », puis ouvre la fiche entière. Rien qui convient : le Dépôt rapide, fiches « À traiter » (surtout les créatrices), ou `chasseur-de-sujets`. Un bon passage trouvé en route va dans la Banque.

## 2. Quatre lignes avant le texte

- L'avis, en une phrase avec laquelle quelqu'un peut ne pas être d'accord.
- « À la fin, elle sait, elle sent ou elle peut faire… » : si la phrase ne se finit pas, change de passage. Et à qui elle l'enverrait.
- Ce qui change au milieu, pris dans la source (un fait, un cas où il donne raison à l'autre). Elle n'en a pas ? N'en invente pas.
- Le titre : jamais inventé. Recopie le vrai titre de la fiche (texte à l'écran, titre de la vidéo, légende), garde sa forme et ses mots, change seulement son monde à lui (`TITLE_ORIGIN_RULE`, `lib/title-origin.ts`). La fiche n'en a pas ? Un vrai titre du même créateur ou de « Vrais titres et débuts des créatrices ». Un titre proposé par un relecteur ne vaut rien sans son vrai titre.

Une phrase qui n'apporte ni info, ni émotion, ni question, ni preuve se coupe. Un rendez-vous du compte finit en ouvrant le suivant (`REEL_SERIES_RULE`).
Pour une histoire : qui veut quoi, ce que la personne perd si ça rate, les 2 choses qui changent la situation, ce qu'on garde pour la fin. S'il en manque une, ou si la source ne dit pas comment la personne a fini, ce n'est pas une histoire : garde 2 phrases pour un avis, ou change de sujet. Une comparaison avec une dette, une faute ou une maladie en fait une faute à elle : on la jette.
Les meilleures histoires sont celles qu'un créateur ou une créatrice raconte sur sa propre vie (ses débuts, son poids, ce qui lui faisait honte). Raconte-les à la 3e personne, sans nom et sans rien ajouter à sa vie, en gardant pour la fin ce qu'elle est devenue. Ce qui était dangereux dans son parcours (perte très rapide, privation) se dit comme une erreur ou se laisse.

## 3. La voix

Les règles : `REEL_OPENING_RULE`, `REEL_VOICE_RULE`, `REEL_LENGTH_RULE` dans `lib/claude-writing-policy.ts`.
Voilà comment ça sonne pour de vrai : « Je supporte pas les gens qui prennent un plaisir de fou à lire des concepts, lire des livres, perdre du temps, mais prennent pas un plaisir de fou à passer à l'action. » ; « Donc déjà je vais vérifier si c'est vrai. Donc déjà, c'est pas vrai. » ; « On fait pas les choses parce qu'on a envie de les faire, on fait les choses parce qu'il faut les faire. »
Ce qui a été refusé par Emmanuel : le riz le soir, tenir la salle après janvier, l'homme qui mange que des steaks, la lettre qui tombe d'un livre, le poulet au four. Trop scolaire, ou rien à voir avec elle.
Finis cette phrase avant d'écrire : « ce reel la défend contre… ». Le tout ou rien, et ceux qui le vendent. Jamais contre elle ni contre une autre fille.

## 4. Preuve avant d'enregistrer

1. `npx tsx scripts/check-reel.mts <fichier.json> <stock.json>` ne trouve rien (`[{ "id", "title", "content", "cta", "titre_origine": { "texte", "lien" }, "source": { "lien", "createur", "passages", "fichier" } }]`, où `fichier` est la transcription entière copiée hors du dépôt, les 2 à la suite avec un `lien_2` : chaque passage doit s'y trouver mot pour mot).
   Le contrôle affiche les phrases qui ne sont pas dans la transcription. Au-dessus de 35 %, reprends-les une par une : couper, ou remplacer par une phrase de la source. Un rendez-vous du compte (`REEL_RITUALS`) en a plus, c'est la forme qu'on reprend.
2. Posé à côté de 5 autres du stock, il n'a ni la même ouverture, ni le même plan, ni la même fin (sauf la première phrase d'un rendez-vous du compte). Le plan usé : constat, scène, conseil, « Oui mais », avis, consigne. Une réplique « Oui mais… » seule sur sa ligne est refusée : 14 de nos reels l'avaient, aucune vraie vidéo ne la pose comme ça.
   Son avis arrive dans les 3 premières phrases, sans « moi je » 1 fois sur 2. Une seule petite chute de fin de paragraphe par reel. Un seul détail daté ou cité par reel (la copine, mardi, 5 heures).
   Mesuré sur 485 vraies vidéos, ce qui nous trahit : phrases trop courtes (vise 16 mots en moyenne, colles-en 3 ou 4 avec « parce que », « du coup »), « Si tu » en début de phrase (« Quand tu » passe mieux), « Toi tu », « ce soir », et les phrases de coach qui comprend tout (« on est d'accord », « je vais pas te mentir »). La réponse se garde après 1 ou 2 exemples, sinon elle part dès qu'elle l'a. Le conseil ne commence pas par « Donc ».
   Un passage qui touche à une maladie se prend sans la maladie.
   Relis la première phrase comme si un homme la disait à une femme : « un 7 sur 10 », elle entend une note sur son physique. Dis de quoi tu parles dans la même phrase (« ta séance »). Un repère daté (« en septembre ») devient faux en un mois : « au début ».
3. L'agent `relecteur-oral` ne dit ni « à reprendre » ni « à jeter ». Au 2e essai raté, ne retouche plus : repars du passage source, ou change de passage.
4. Un chiffre ou une histoire vraie : `verificateur-de-faits` n'a laissé ni FAUX ni TROP FORT.

Enregistre avec `modifier_script`, avec `titre_origine`, `source` (`lib/script-source.ts` : sans elle, ou si le texte ne s'en sert pas, le Studio refuse) et `sujet` (la phrase qu'on taperait dans la recherche, jamais dite). Les points clés reprennent les mots du texte. La dernière phrase et la demande se lisent à la suite. Fini veut dire enregistré dans le Studio et relu là-bas. Dans la Banque, ajoute « Reel » dans « Servi pour » et le titre dans Script.
L'ordre de tournage se fait tout seul (`lib/reel-mix.ts` : jamais 2 de suite du même créateur, du même sujet ou vers le même guide). Titre et source justes suffisent.
Une erreur qui revient 2 fois se corrige ici ou dans le contrôle, pas seulement dans le script. Pour ajouter une règle, enlèves-en une.
