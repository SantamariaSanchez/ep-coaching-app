---
name: decliner-un-contenu
description: Passer une même idée d'une plateforme à l'autre (reel, YouTube, LinkedIn, mail) et tenir les rendez-vous qui reviennent. À utiliser quand un contenu a marché ou quand il manque des sujets.
---

Le même avis partout, un texte nouveau à chaque fois : on ne lit pas un post comme on écoute un reel. Relis d'abord « La voix d'Emmanuel » et « On redit la même idée à quelqu'un d'autre, à un autre moment » dans la mémoire de Notion : ce qui change d'une version à l'autre, c'est la personne en face ou le moment, pas les mots.

- **YouTube vers reel** : 1 seule idée de la vidéo, sa situation, sa chose à faire. Il tient tout seul.
- **Reel vers LinkedIn** : 120 à 160 mots, 1 idée, la première ligne se lit seule. Le lien : page « LinkedIn : ce qui amène des inscrits » dans Notion.
- **Reel vers mail** : la question d'une personne, la réponse, 1 chose à faire.
- **Ce qui a marché revient** : même sujet, même format, une autre situation. C'est à ça qu'on reconnaît un compte.

## Les rendez-vous

Ils gardent leur première phrase mot pour mot (`REEL_RITUALS`, `lib/reel-series.ts`). Un rendez-vous s'arrête après 3 essais qui ne donnent rien, pas après 1. On en écrit 1 à la fois.

La phrase du compte (`lib/account-phrase.ts`) se place avant la dernière phrase, quand l'idée est de s'y mettre ou d'arrêter d'attendre.
