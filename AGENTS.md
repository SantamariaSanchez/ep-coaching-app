<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Déploiement

Cette app est déployée sur Vercel, branché sur `origin/master` (auto-deploy à chaque push).
Après **toute** modification de code dans ce repo (fix, feature, refactor), il faut systématiquement :
1. `git add` des fichiers modifiés (jamais `-A` à l'aveugle, lister les fichiers concernés).
2. Créer un commit avec un message clair en français.
3. `git push origin master`.

Vercel accepte 100 mises en ligne par jour, tous envois confondus : regrouper plusieurs corrections dans un envoi, et vérifier que la mise en ligne est passée (`Deployment rate limited` = rien n'est en ligne, on attend le lendemain).

Ne jamais laisser des changements uniquement en local — l'utilisateur teste sur le site déployé
(`ep-coaching.vercel.app`), pas en local. Si une migration SQL est ajoutée dans `supabase/migrations/`,
le dire explicitement à l'utilisateur car elle doit être exécutée manuellement dans le Supabase SQL Editor
(ce n'est pas automatisé par le déploiement Vercel).

# Mastermind ThePrepDad : règles obligatoires

Avant toute modification de nutrition, entraînement, santé, personnalisation, prompts IA ou automatisations :
1. Lire dans Notion l'Index Mastermind (navigation et fiabilité), la Base de connaissances Mastermind et le cahier des charges « Mastermind, cahier des charges Claude Code », puis les sources originales du thème concerné.
2. Inspecter le code réel et tous les consommateurs. La source de vérité des règles est `lib/coaching-knowledge.ts` (valeurs, prompt IA partagé) ; ne jamais dupliquer un chiffre ailleurs.
3. Distinguer : fait scientifique vérifié, enseignement du mentor, décision produit d'Emmanuel, hypothèse. Le Mastermind dit ce qui a été enseigné, pas ce qui est prouvé. Aucune source n'est jamais affichée à un client.
4. Ajouter ou mettre à jour les tests (`npm test`, dossier `lib/__tests__`) et rapporter les résultats réels.
5. TCA, RED-S, pathologies, blessures : ne pas diagnostiquer, orienter vers un professionnel de santé (voir `lib/eating-safety.ts` : aucun déficit chiffré quand la relation à l'alimentation est signalée).

# Cible

Femmes de 18 ans et plus qui débutent la muscu (page Cible de Notion, 23/12/2026). Le repère d'âge est dans `lib/icp.ts`.

# Adaptation à la vraie vie

Un plan pas suivi se simplifie : moins de séances (`lib/lighter-program.ts`), suivi libre en une phrase (`lib/meal-text.ts`). L'appli propose, la personne valide, « Annuler » toujours possible. Jamais de reproche ni de score.
Une membre lit « Réponses » (`lib/member-questions.ts`) : la réponse courte, puis quoi faire. Les études (`components/science/LibraryView.tsx`) ne sont que pour les coachs.
Un repas pré-rempli par le plan ne compte pas comme suivi (`lib/food-adherence.ts`).
Emmanuel n'est plus coaché par Florian depuis décembre 2026 : ni Google Sheets, ni feuille Fondation. Tout se suit dans l'appli.
Créer un programme : sur mesure, de 0 ou un modèle, puis on touche un exercice pour le régler (`components/program-builder/ProgramSpace.tsx`).

# Exercices

Un exercice = un schéma de mouvement (`lib/exercise-catalogue.ts`) : « Tirage vertical », pas 15 tirages. On le renomme comme on veut, l'appli reconnaît le mouvement derrière (`movementOf`). Prise, coudes, 1 bras : des variantes choisies après.
Machines et poulies présentes dans la plupart des salles. Jamais d'exercice au poids du corps en salle, ni le développé couché haltères. La marque et les réglages s'écrivent en séance (`lib/machine-note.ts`), jamais dans la liste.
« Dos » contient grand dorsal et trapèzes, rhomboïdes. Repos de 3 à 6 minutes, fourchettes larges (`TRAINING_RULES`). Une séance peut se placer plusieurs jours.
Pendant qu'on crée, tout reste sous les yeux : mouvements qui manquent, séries par muscle, mes notes (`components/notes/NotesPeek.tsx`).

# Reels et vidéos YouTube d'Emmanuel

Écrire ou reprendre un reel : suivre `.claude/skills/ecrire-un-reel/SKILL.md`, un seul script à la fois, preuve avant d'enregistrer. Les règles sont dans `lib/claude-writing-policy.ts` et `lib/reel-series.ts`, jamais recopiées ailleurs.
Ce qu'Emmanuel dépose dans Notion est ce qu'il pense : un avis ou une valeur de ces transcriptions est le sien (« moi je pense »), jamais une scène vécue inventée. Jamais ses propres reels comme modèle.
Sur dix reels : quatre avis (« Ce que je pense »), quatre d'aide, deux histoires. Pas de détail mignon, pas de blague de fin de paragraphe : il parle brut.
Il filme tous les matins : ne jamais lui demander ni lui rappeler de filmer. Un script inchangé depuis 4 jours est à retravailler (`lib/script-staleness.ts`). Posts et stories : uniquement les textes.
Un choix business difficile à annuler passe par l'agent `jury-business`.
Montage : seulement quand il envoie un reel, avec `scripts/montage-reel/` (README d'abord). On pose des motion designs, on ne touche ni au son ni aux coupes.

# Guides (lead magnets)

Être inscrit n'ouvre aucun guide. On arrive par le lien d'un guide (reçu après un commentaire sous un reel), on laisse son email, on lit ce guide et lui seul.
Aucune liste, recherche, visite d'accueil ni email aux membres ne montre les guides. Seul le coach a la liste, pour copier un lien.
Le texte entier ne quitte jamais le serveur avant l'email (`lib/guide-access.ts`, test `guide-access.test.ts`).

# Interface

Un nombre s'écrit en chiffres (0, 2, 100), dans l'appli, le site et les scripts. « Un » et « une » devant un nom restent en lettres (`lib/digits.ts`). Jamais de tiret long.
Jamais de fenêtre du navigateur (`alert`, `confirm`, `prompt`) ni de `<select>` natif : `useConfirm` et `useToast` (`components/ui/ConfirmDialogProvider.tsx`), `components/ui/Select.tsx`.
Une action réversible se fait tout de suite, avec « Annuler » dans le message du bas, sans question avant.
Publier un script l'envoie à la corbeille du Studio (`lib/script-trash.ts`), effacée au bout de 5 jours.
Pas de stats réseaux dans l'appli (Instagram a déjà son tableau de bord) et pas d'onglet Idées : tout se note dans Notes.
Style (24/12/2026) : bord à bord comme Instagram, icônes sans nom, jamais deux fois la même information, textes fins et petits, tout compris sans défiler. Une couleur par sujet (`data-hue`), la même dans l'agenda, la nutrition et l'accueil. Le détail s'ouvre dans `components/ui/Sheet.tsx`, une image vient de `lib/pics.ts`. Un réglage n'est jamais un questionnaire.
Créer un programme ou une diète : l'espace plein écran `.ep-space`. Pas de mode tournage ni de prompteur.
Appui long : toute ligne d'une liste ouvre ses actions (modifier, copier, supprimer) avec `components/ui/useHoldMenu.tsx`. Une nouvelle liste l'a toujours. Au doigt, un appui long ne sélectionne jamais le texte (`@media (pointer: coarse)` dans `globals.css`) ; un texte à copier porte `.ep-selectable`.
Mental : une seule habitude pendant 14 jours et un journal (`lib/mindset-content.ts`), jamais de profil ni de questionnaire. « Ma semaine » est la même page pour une cliente et pour un coach (`lib/semaine-page.tsx`).
Une flamme compte les jours suivis, sans reproche quand elle s'arrête.
Vitesse : `components/ui/InstantNav.tsx` garde les pages en mémoire et la vide à chaque écriture. Une lecture au chargement passe par `lib/read-client.ts` (GET), jamais par une Server Action, qui viderait cette mémoire.
Logo changé : relancer `scripts/build-logo.py` et changer le `?v=` des icônes (`manifest.json`, `app/layout.tsx`, `sw.js`), sinon le téléphone garde l'ancien.
Appli Android : `native/twa`, fichier servi `public/ep-coaching.apk`.
Agenda : au téléphone, la journée est une liste (`components/agenda/DayList.tsx`), la grille sert à la semaine et à l'ordinateur. Un tap ouvre l'unique fiche, où tout se change ; appui long puis glisser pour déplacer. Un changement vaut « Tous les jours » (par défaut), « Chaque jeudi » ou « Ce jour », et le reste de la journée s'ajuste : le travail raccourcit, le reste se décale (`lib/agenda-flow.ts`).
Barre du bas : ovale en verre, flottante, qui se réduit quand on ne la touche pas. Sur ordinateur, les mêmes onglets dans un rail à gauche, nom au survol.
Ce qui passe par-dessus la page bloque le défilement avec `lib/scroll-lock.ts`, jamais avec `body.style.overflow`.
Avant de livrer un écran, le regarder avec Playwright sur mobile (390 px) et sur ordinateur (1440 px, à la souris et à la molette).

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
