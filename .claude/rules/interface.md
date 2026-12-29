---
paths:
  - "app/**/*.tsx"
  - "app/**/*.css"
  - "components/**"
  - "native/**"
---

# Interface

Un nombre s'écrit en chiffres (0, 2, 100), dans l'appli, le site et les scripts. « Un » et « une » devant un nom restent en lettres (`lib/digits.ts`). Jamais de tiret long.
Jamais de fenêtre du navigateur (`alert`, `confirm`, `prompt`) ni de `<select>` natif : `useConfirm` et `useToast` (`components/ui/ConfirmDialogProvider.tsx`), `components/ui/Select.tsx`.
Une action réversible se fait tout de suite, avec « Annuler » dans le message du bas, sans question avant.
Studio, où est quoi (29/12/2026) : en haut ce que c'est, en mots (Reels, YouTube, LinkedIn, Notes), dessous où ça en est (À tourner, Tournés, Postés), puis les catégories du coach (`lib/studio-cats.ts`). Une ligne par script ou par post : le titre, jamais le texte ni la durée, qui sont dans la fiche.
Une vidéo postée reste dans « Postés » pour toujours, un post écrit 30 jours (`lib/script-trash.ts`). Supprimer envoie à la corbeille (`lib/script-bin.ts`, dans « … ») : remettre, effacer ou « Tout supprimer », effacée seule après 30 jours.
Studio (29/12/2026) : aucun bouton copier ni valider sur une ligne. On glisse vers la droite (`components/ui/SwipeRow.tsx`, au survol sur ordinateur). « Publier » copie, ouvre le réseau et range d'un seul geste (`lib/post-to.ts`). Un texte se modifie en écrivant dedans, enregistré tout seul (`components/coach/LiveText.tsx`) : ni crayon, ni « Enregistrer ».
Pas de stats réseaux dans l'appli (Instagram a déjà son tableau de bord) et pas d'onglet Idées : tout se note dans Notes.
Style (24/12/2026) : bord à bord comme Instagram, icônes sans nom sauf la page ouverte, qui dit le sien, jamais deux fois la même information, textes fins et petits, tout compris sans défiler. Une couleur par sujet (`data-hue`), la même dans l'agenda, la nutrition et l'accueil. Le détail s'ouvre dans `components/ui/Sheet.tsx`, une image vient de `lib/pics.ts`. Un réglage n'est jamais un questionnaire.
Créer un programme ou une diète : l'espace plein écran `.ep-space`. Pas de mode tournage ni de prompteur.
Appui long : toute ligne d'une liste ouvre ses actions (modifier, copier, supprimer) avec `components/ui/useHoldMenu.tsx`. Une nouvelle liste l'a toujours. Au doigt, un appui long ne sélectionne jamais le texte (`@media (pointer: coarse)` dans `globals.css`) ; un texte à copier porte `.ep-selectable`.
Mental : une seule habitude pendant 14 jours et un journal (`lib/mindset-content.ts`), jamais de profil ni de questionnaire. « Ma semaine » est la même page pour une cliente et pour un coach (`lib/semaine-page.tsx`).
Une flamme compte les jours suivis, sans reproche quand elle s'arrête.
Vitesse : `components/ui/InstantNav.tsx` garde les pages en mémoire et la vide à chaque écriture. Une lecture au chargement passe par `lib/read-client.ts` (GET), jamais par une Server Action, qui viderait cette mémoire.
Logo changé : relancer `scripts/build-logo.py` et changer le `?v=` des icônes (`manifest.json`, `app/layout.tsx`, `sw.js`), sinon le téléphone garde l'ancien.
Appli Android : `native/twa`, fichier servi `public/ep-coaching.apk`.
Agenda : au téléphone, la journée est une liste (`components/agenda/DayList.tsx`), la grille sert à la semaine et à l'ordinateur. Un tap ouvre l'unique fiche, où tout se change ; appui long puis glisser pour déplacer. Un changement vaut « Tous les jours » (par défaut), « Chaque jeudi » ou « Ce jour », et le reste de la journée s'ajuste : le travail raccourcit, le reste se décale (`lib/agenda-flow.ts`).
Barre du bas : ovale en verre, flottante, qui se réduit quand on ne la touche pas. Sur ordinateur, les mêmes onglets dans un rail à gauche, nom au survol.
Boutons petits (29/12/2026) : rond 38 px, pastille 32 à 36, bouton flottant 48. La zone au doigt reste de 44 px (`::after` ou marge de la rangée).
Ce qui passe par-dessus la page bloque le défilement avec `lib/scroll-lock.ts`, jamais avec `body.style.overflow`.
Un chiffre montré à une membre dit ce qu'elle sait faire maintenant et pas avant (même exercice, plus lourd ou plus de répétitions). Jamais un total de kilos soulevés : ça sert à rien (Emmanuel, 26/12/2026).
Avant de livrer un écran, le regarder avec Playwright sur mobile (390 px) et sur ordinateur (1440 px, à la souris et à la molette).

<!-- BEGIN:nextjs-agent-upgrade -->
