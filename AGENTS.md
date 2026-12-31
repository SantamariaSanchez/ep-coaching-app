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
Un repas pré-rempli par le plan ne compte pas comme suivi (`lib/food-adherence.ts`).
Emmanuel n'est plus coaché par Florian depuis décembre 2026 : ni Google Sheets, ni feuille Fondation. Tout se suit dans l'appli.
Créer un programme : sur mesure, de 0 ou un modèle, puis on touche un exercice pour le régler (`components/program-builder/ProgramSpace.tsx`).

# Exercices

Un exercice = un schéma de mouvement (`lib/exercise-catalogue.ts`) : « Tirage vertical », pas 15 tirages. On le renomme comme on veut, l'appli reconnaît le mouvement derrière (`movementOf`). Prise, coudes, 1 bras : des variantes choisies après.
Machines et poulies présentes dans la plupart des salles. Jamais d'exercice au poids du corps en salle, ni le développé couché haltères. La marque et les réglages s'écrivent en séance (`lib/machine-note.ts`), jamais dans la liste.
« Dos » contient grand dorsal et trapèzes, rhomboïdes. Repos de 3 à 6 minutes, fourchettes larges (`TRAINING_RULES`). Une séance peut se placer plusieurs jours.
Pendant qu'on crée, tout reste sous les yeux : mouvements qui manquent, séries par muscle, mes notes (`components/notes/NotesPeek.tsx`).

# Reels et vidéos YouTube d'Emmanuel

Il est passé au plan Max le 24/12/2026 : le montage par Claude commence quand il envoie ses vidéos.
Ne jamais lui demander ni lui rappeler de filmer : un script mis dans l'appli sera filmé. Toujours là après 4 jours sans changement (`lib/script-staleness.ts`), il est à retravailler.
Un contenu marche quand il est posté puis que des leads entrent dans l'appli. Posté sans trafic : changer l'angle, ne pas refaire pareil.
Modèles : un passage réel d'un autre créateur, lu en entier dans Notion (reels, vidéos YouTube, podcasts). Jamais les reels d'Emmanuel, jamais un script inventé, jamais un calcul de calories (`REAL_SOURCE_RULE` et `REEL_MIX_RULE` dans `lib/claude-writing-policy.ts`).
Chaque reel est dans un des cinq formats du compte (`lib/reel-series.ts`, rangé dans `pillar`). On répète la forme, jamais une phrase.
Un reel dure de 1 à 2 minutes à l'oral, 220 à 440 mots à son débit (`REEL_LENGTH_RULE`) : on garde plus de la source, on ne répète pas. 1 étude au plus par reel, dans 1 reel sur 3 au plus. Les nombres passent en chiffres tout seuls (`lib/digits.ts`).
Sur dix reels : six d'aide concrète pour la débutante, deux avis tranchés, deux histoires de quelqu'un qui vit la même chose qu'elle. Première phrase de 5 à 8 mots (`REEL_OPENING_RULE`).
Le titre dit ce qu'elle veut ou ce qu'elle vit (gras, ventre, fessiers, salle, manger), jamais un détail de l'histoire ni une énigme (`REEL_TITLE_RULE`, 24/12/2026). Aucun sujet de culture générale.
Écrire ou reprendre un reel : suivre `.claude/skills/ecrire-un-reel/SKILL.md` (un seul script à la fois, preuve avant d'enregistrer). Un choix business difficile à annuler passe par l'agent `jury-business`.
Posts et stories : uniquement les textes, jamais de design.
Il filme face caméra et envoie son reel ou sa vidéo YouTube déjà coupés ; on pose uniquement motion design et sous-titres, dans le style des vidéos YouTube de Marvin Ndiaye : suivre `.claude/skills/monter-un-reel/SKILL.md`.
Même une démo ou un essai reprend un passage réel d'un créateur, mot pour mot : jamais une phrase écrite par Claude (24/12/2026).
Il vise 20 à 50 reels par jour (25/12/2026) : le montage passe par le moteur de série (`scripts/montage-reel/serie/`), 1 fiche courte par reel, des formats répétés. Pas de montage à la main sauf demande.
Style par défaut depuis le 25/12/2026 : `style: epure`, minimaliste comme Leila Hormozi (vraie image nette, 1 dessin au trait fin, sous-titres dynamiques). Peu de choses, mais belles. Le bloc empilé derrière la tête sert quand il demande de l'énergie. Plus aucun flou d'arrière-plan ni détourage qui se voit (29/12/2026) : c'est sa vraie image, nette et claire, comme dans les références. Le détourage ne sert que si un dessin passe derrière sa tête : il touche à peine les cheveux, et le mot reste lisible.
L'image de base ne se touche jamais (30/12/2026) : ni noir et blanc, ni couleur, ni netteté, ni assombrissement, ni recadrage, ni zoom. Le travail, c'est les sous-titres ultra dynamiques, les bruitages et les motions.
Les sous-titres sont les mêmes sur tous les reels : blancs, gras serré, même place, chaque mot quand il est dit, le mot clé en italique fine sur la même ligne (`serie/legendes.py`, 31/12/2026). Chaque reel ouvre sur une accroche travaillée dès l'image 0, dans son univers. Un dessin fait ce que dit la phrase, sinon on l'enlève ; 1 système visuel par reel, répété et conclu ; 2 ou 3 effets forts, pas plus.
Les mots vont dans les sous-titres, les visuels montrent sans un mot (31/12/2026 : « dissocie les sous-titres des motion design, pas trop verbeux, arrête les cards blanches »). Donc `@tableau` (`serie/scenes_tableau.py`, `serie/perso.py`) : de vraies scènes animées, et un geste pour passer de l'une à l'autre. Il manque une scène : la dessiner, c'est le travail. Texte permis en dehors des sous-titres : le titre et le mot à commenter.
La marque en vidéo (31/12/2026, `serie/marque.py`, SKILL.md « La marque ») : ce qui compte sort du mur, comme les lettres de son logo. Tout est à plat, 1 seule chose à la fois est en relief. Lettres, teintes, relief, sous-titres et son « toc » ne changent jamais ; l'univers change à chaque reel, 1 par format du compte : `mur`, `carnet`, `ticket`, `bulles`, `loupe`. Tout nouveau reel a son `univers:`, jamais 3 de suite le même. Rester dans 1 seul style ou en changer au hasard : les 2 ont été refusés.
Identité visuelle (`serie/scenes_identite.py`) : un gras très serré + 1 mot en italique dans les titres, cartes et pages. Jamais d'icône, d'emoji ni d'objet 3D : une carte rejoue la phrase avec une petite interface dessinée (`serie/gestes.py`), le moteur refuse le reste. Une liste (`@programme`) tient le reel et s'allume point par point.
La mise en page change sans arrêt, comme dans ses références (31/12/2026, `serie/scenes_compo.py`) : le format de l'univers à l'image 0 avec le titre dedans, puis des grands gestes et des moments où il parle seul (20 à 35 % du temps). `planche` écrit « Marque » et « Rythme » : les lire avant de rendre.
Le plus important : l'accroche, le son, les sous-titres. Sa voix n'est jamais retraitée ; dessous, une musique d'ambiance et de vrais bruitages, peu (`scripts/montage-reel/bande_son.py`). Jamais de banque d'images ; ses propres b-rolls sont permis depuis le 29/12/2026, rangés dans Notion (« B-ROLLS d'Emmanuel »), jamais dans le dépôt. La vidéo IA (Higgsfield) est permise depuis le 25/12/2026 une fois son compte payant : 1 clip par reel au plus, jamais de fausse cliente (`scripts/montage-reel/IA.md`). Ne rien couper sans demande, ne monter un reel que quand il en envoie un.

Livraison (26/12/2026) : un reel monté part toujours avec sa description, une vidéo YouTube avec sa miniature, son titre et sa description. Le titre reprend un vrai titre rangé dans Notion, jamais vidIQ. Un code dit à l'oral se recopie tel quel, sans chercher quel guide il ouvre. YouTube sert à éduquer et à gagner la confiance, c'est elle qui convertit : le lead magnet n'est jamais au centre. Seuls liens d'une description YouTube : l'appli (`https://ep-coaching.vercel.app`) et ses réseaux. Jamais de lien suivi `/s/youtube`. Détail : `.claude/skills/monter-un-reel/SKILL.md`, « Ce qui part avec la vidéo ».

# Guides (lead magnets)

Être inscrit n'ouvre aucun guide. On arrive par le lien d'un guide (reçu après un commentaire sous un reel), on laisse son email, on lit ce guide et lui seul.
Aucune liste, recherche, visite d'accueil ni email aux membres ne montre les guides. Seul le coach a la liste, pour copier un lien.
Le texte entier ne quitte jamais le serveur avant l'email (`lib/guide-access.ts`, test `guide-access.test.ts`).

# Interface

Un nombre s'écrit toujours en chiffres (0, 2, 100), dans l'appli, le site et les scripts. Jamais de tiret long.
Jamais de fenêtre du navigateur (`alert`, `confirm`, `prompt`) ni de `<select>` natif : `useConfirm` et `useToast` (`components/ui/ConfirmDialogProvider.tsx`), `components/ui/Select.tsx`.
Une action réversible se fait tout de suite, avec « Annuler » dans le message du bas, sans question avant.
Publier un script l'envoie à la corbeille du Studio (`lib/script-trash.ts`), effacée au bout de 5 jours.
Pas de stats réseaux dans l'appli (Instagram a déjà son tableau de bord) et pas d'onglet Idées : tout se note dans Notes.
Style (24/12/2026) : bord à bord comme Instagram, icônes sans nom, jamais deux fois la même information, textes fins et petits, tout compris sans défiler. Une couleur par sujet (`data-hue`), la même dans l'agenda, la nutrition et l'accueil. Le détail s'ouvre dans `components/ui/Sheet.tsx`, une image vient de `lib/pics.ts`. Un réglage n'est jamais un questionnaire.
Créer un programme ou une diète : l'espace plein écran `.ep-space`. Pas de mode tournage ni de prompteur.
Appui long : toute ligne d'une liste ouvre ses actions (modifier, copier, supprimer) avec `components/ui/useHoldMenu.tsx`. Une nouvelle liste l'a toujours. Au doigt, un appui long ne sélectionne jamais le texte (`@media (pointer: coarse)` dans `globals.css`) ; un texte à copier porte `.ep-selectable`.
Une flamme compte les jours suivis, sans reproche quand elle s'arrête.
Vitesse : `components/ui/InstantNav.tsx` garde les pages en mémoire et la vide à chaque écriture. Une lecture au chargement passe par `lib/read-client.ts` (GET), jamais par une Server Action, qui viderait cette mémoire.
Logo changé : relancer `scripts/build-logo.py` et changer le `?v=` des icônes (`manifest.json`, `app/layout.tsx`, `sw.js`), sinon le téléphone garde l'ancien.
Appli Android : `native/twa`, fichier servi `public/ep-coaching.apk`.
Agenda : glisser un bloc le déplace, appui long le sélectionne (clic droit sur ordinateur), plusieurs à la fois. Un changement vaut pour ce jour, « Semaine type » le fait valoir chaque semaine (`lib/agenda-bulk.ts`).
Barre du bas : ovale en verre, flottante, qui se réduit quand on ne la touche pas. Sur ordinateur, les mêmes onglets dans un rail à gauche, nom au survol.
Ce qui passe par-dessus la page bloque le défilement avec `lib/scroll-lock.ts`, jamais avec `body.style.overflow`.
Avant de livrer un écran, le regarder avec Playwright sur mobile (390 px) et sur ordinateur (1440 px, à la souris et à la molette).

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
