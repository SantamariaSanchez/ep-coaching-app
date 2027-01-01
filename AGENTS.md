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

L'équipe est en offre Pro depuis le 26/12/2026. Regrouper quand même plusieurs corrections dans un envoi, et vérifier que la mise en ligne est passée (READY).
Chaque minute de calcul se paie : l'offre gratuite a coupé tout le site le 25/12/2026 (4 heures par mois dépassées). Un cron n'appelle l'appli que s'il y a quelque chose à envoyer (`supabase/migrations/20261225_crons_seulement_si_utile.sql`), une page ne se recharge jamais en boucle dans un onglet caché, et les branches `ccr-*` et `claude/*` ne fabriquent pas d'aperçu.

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

Un débutant adulte, femme ou homme, qui se sent mal dans son corps et veut vraiment changer : un corps harmonieux et la confiance qui revient (sa bio, et sa décision du 30/12/2026). Une personne qui s'entraîne déjà est la bienvenue. On ne dit jamais que son corps est un problème. La marque, c'est Emmanuel Santamaria Sanchéz ; EP Coaching est le nom de l'entreprise et de l'appli. Le repère est dans `lib/icp.ts`.

# Adaptation à la vraie vie

Un plan pas suivi se simplifie : moins de séances (`lib/lighter-program.ts`), suivi libre en une phrase (`lib/meal-text.ts`). L'appli propose, la personne valide, « Annuler » toujours possible. Jamais de reproche ni de score.
Une membre lit « Réponses » (`lib/member-questions.ts`) : la réponse courte, puis quoi faire. Les études (`components/science/LibraryView.tsx`) ne sont que pour les coachs.
Un repas pré-rempli par le plan ne compte pas comme suivi (`lib/food-adherence.ts`).
Emmanuel n'est plus coaché par Florian depuis décembre 2026 : ni Google Sheets, ni feuille Fondation. Tout se suit dans l'appli.
Créer un programme : sur mesure, de 0 ou un modèle, puis on touche un exercice pour le régler (`components/program-builder/ProgramSpace.tsx`).

# Exercices

Avant de toucher à un exercice ou à un programme : lire `.claude/rules/exercices.md`. Un exercice est un schéma de mouvement (« Tirage vertical »), pas une machine.

# Contenu d'Emmanuel

Tout ce qui fait écrire bien est dans Notion, pas ici : « CERVEAU CLAUDE » (pour qui, pourquoi, par où commencer), « Mémoire » (ce qu'on a compris de milliers de vraies vidéos) et « La chaîne de travail » (comment faire chaque tâche). Les lire avant d'écrire, à chaque fois. Emmanuel, 30/12/2026 : « analyser, comprendre et apprendre des transcriptions », pas « des scripts avec des règles ». Ne pas ajouter de liste de mots refusés ni de règle de style dans le code : ce qu'on apprend va dans la Mémoire, raconté.
Les skills disent seulement l'ordre des gestes : `ecrire-un-reel`, `ecrire-une-video-youtube`, `controler-un-contenu`, `decliner-un-contenu`, `repondre-et-convertir`, `monter-un-reel`.
Ce qui reste vrai partout : l'idée, la situation et la structure viennent des transcriptions, les phrases sont à Emmanuel (`lib/copy-check.ts` refuse une copie), aucun vécu ni client inventé, jamais la vie d'un inconnu ou d'un créateur, une info d'entraînement, de nutrition ou de santé vient du Mastermind.
Ne jamais lui demander ni lui rappeler de filmer. Les objectifs, les durées et le maximum se règlent dans le Studio (« … » puis « Réglages », `lib/studio-rules.ts`, `lib/content-targets.ts`) : les lire avec `mes_objectifs_contenu`, jamais les recopier. Posts et stories : uniquement les textes.
Montage : seulement quand il envoie une vidéo, avec `monter-un-reel`. On ne touche ni à sa voix, ni à ses coupes, ni à son image ; la musique et les bruitages vont dessous. Quand un dessin arrive, les sous-titres s'en vont.
Les 2 seuls liens dans un contenu publié, partout (01/01/2027) : son site `https://coachingep.com` ou son Instagram (`lib/brand-links.ts`). Jamais l'appli, TikTok, Threads, un guide ni un lien `/s/`. Description YouTube : le site, la question, la réponse, puis Instagram.
Un choix business difficile à annuler passe par l'agent `jury-business`.

# Guides (lead magnets)

Un guide s'ouvre seulement avec le lien qu'Emmanuel envoie en DM à quelqu'un qui a commenté le numéro (25/12/2026). Le lien porte un code signé (`guideDmLink`) : le numéro seul, le site, l'appli, Google, LinkedIn, YouTube ou le diagnostic n'ouvrent rien. Ensuite elle lit le début, laisse son email (gardé tout de suite, même si elle ne paie pas), puis paie 10 € et lit ce guide, lui seul (Emmanuel, 29/12/2026 : « on prend l'email et ensuite c'est payant »). Une relance à quelqu'un qui n'a pas payé mène à la page de paiement, jamais au guide. Le prix est dans `lib/guide-price.ts`, le paiement relu chez Stripe dans `lib/guide-sale.ts` : lui seul ouvre le guide. Le prix se dit avant le lien (description du reel, DM, page). Le guide d'un autre coach s'ouvre encore avec l'email.
Aucune liste, recherche, visite d'accueil ni email aux membres ne montre les guides. Seul le coach a la liste, pour copier un lien.
Le texte entier ne quitte jamais le serveur avant le paiement (`lib/guide-access.ts`, test `guide-access.test.ts`).

# Interface

Avant de toucher à un écran : lire `.claude/rules/interface.md` en entier.
Un nombre s'écrit en chiffres (0, 2, 100), partout. « Un » et « une » devant un nom restent en lettres (`lib/digits.ts`). Jamais de tiret long.
Une action réversible se fait tout de suite, avec « Annuler » après. Jamais deux fois la même information, jamais de questionnaire pour un réglage.
Avant de livrer un écran, le regarder avec Playwright sur mobile (390 px) et sur ordinateur (1440 px).

# Fini, et accord

Fini veut dire : les tests passent, l'envoi est en ligne (READY), l'écran a été regardé. Un gros changement de l'appli : faire relire le plan une fois par un sous-agent qui n'a pas vu la discussion.
Attendent toujours l'accord d'Emmanuel : un message ou un email à une personne, un paiement, une suppression. Les envois déjà prévus par l'appli ou par une routine continuent. Tout le reste se décide et se livre fini.

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
