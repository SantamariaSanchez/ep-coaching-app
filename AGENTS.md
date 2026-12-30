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

Toute personne qui va à la salle et n'arrive pas à son objectif, femme ou homme, quel que soit l'objectif (Emmanuel, 29/12/2026, page « Nouvelle direction » de Notion). On parle d'abord à un débutant adulte : un corps harmonieux et la confiance qui revient (sa bio). La marque, c'est Emmanuel Santamaria Sanchéz ; EP Coaching est le nom de l'entreprise et de l'appli. Le repère est dans `lib/icp.ts`.

# Adaptation à la vraie vie

Un plan pas suivi se simplifie : moins de séances (`lib/lighter-program.ts`), suivi libre en une phrase (`lib/meal-text.ts`). L'appli propose, la personne valide, « Annuler » toujours possible. Jamais de reproche ni de score.
Une membre lit « Réponses » (`lib/member-questions.ts`) : la réponse courte, puis quoi faire. Les études (`components/science/LibraryView.tsx`) ne sont que pour les coachs.
Un repas pré-rempli par le plan ne compte pas comme suivi (`lib/food-adherence.ts`).
Emmanuel n'est plus coaché par Florian depuis décembre 2026 : ni Google Sheets, ni feuille Fondation. Tout se suit dans l'appli.
Créer un programme : sur mesure, de 0 ou un modèle, puis on touche un exercice pour le régler (`components/program-builder/ProgramSpace.tsx`).

# Exercices

Avant de toucher à un exercice ou à un programme : lire `.claude/rules/exercices.md`. Un exercice est un schéma de mouvement (« Tirage vertical »), pas une machine.

# Reels et vidéos YouTube d'Emmanuel

Écrire ou reprendre un reel : suivre `.claude/skills/ecrire-un-reel/SKILL.md`, un seul script à la fois, preuve avant d'enregistrer. Les règles sont dans `lib/claude-writing-policy.ts` et `lib/reel-series.ts`, jamais recopiées ailleurs.
Une info d'entraînement, de nutrition ou de santé vient du Mastermind, sinon on ne la dit pas. Jamais l'anecdote d'un inconnu ou d'un créateur : on parle à « tu », on donne un avis, ou on raconte une histoire connue de tous (`REEL_TRUTH_RULE`, 29/12/2026).
Ce qu'Emmanuel dépose dans Notion est ce qu'il pense : un avis ou une valeur de ces transcriptions est le sien (« moi je pense »), jamais une scène vécue inventée. Jamais ses propres reels comme modèle.
Sur dix reels : quatre avis (« Ce que je pense »), quatre d'aide, un raconté, un « Argent et travail » vu par un coach sportif (`MONEY_RULE`, jamais une promesse de gain). Le client d'un autre créateur, même changé en « tu », ne s'écrit pas. Il parle brut, avec les mots que disent les créateurs (`lib/creator-words.ts`).
Un mot ou une tournure que personne ne dit dans les transcriptions ne s'écrit nulle part (« pas de jus », 29/12/2026) : `npx tsx scripts/dit.mts "tournure"` ou l'outil `verifier_tournures` (`lib/spoken-index.ts`).
La matière vient des transcriptions, les phrases sont à Emmanuel (30/12/2026) : chaque situation, argument, exemple ou comparaison a un vrai passage derrière (`matiere` dans `lib/script-source.ts`), rien d'inventé pour décorer (« il pleut le mardi » a été refusé). Aucune phrase reprise, même avec 3 mots changés : `lib/copy-check.ts` refuse un texte recopié.
La structure vient aussi des transcriptions : on suit l'ordre d'une vraie vidéo, jamais un squelette à nous. « Oui mais » et toute objection inventée suivie de sa réponse sont refusés partout (Emmanuel, 30/12/2026, `lib/invented-objection.ts`).
Un reel vise un résultat (être reconnu, faire commenter, convertir, aider, raconter) avec des mécanismes sortis des transcriptions qui enseignent (base Notion « Mécanismes qui donnent des résultats »). Un bon créateur se répète : pas de liste d'interdits, le style ne bloque plus un script (`lib/script-notes.ts`).
Il filme tous les matins : ne jamais lui demander ni lui rappeler de filmer. Objectif : 20 à 50 reels, 20 posts LinkedIn et 1 vidéo YouTube par jour. Objectifs, jours avant de corriger, jours avant la corbeille et maximum se règlent dans le Studio, « … » puis « Réglages » (`lib/studio-rules.ts`, `lib/content-targets.ts`) : les lire avec `mes_objectifs_contenu`, jamais les recopier. Posts et stories : uniquement les textes.
Une vidéo YouTube : skill `ecrire-une-video-youtube`. Avant d'enregistrer et après avoir posté : `controler-un-contenu`. D'une plateforme à l'autre : `decliner-un-contenu`. Une réponse à quelqu'un : `repondre-et-convertir`.
Un choix business difficile à annuler passe par l'agent `jury-business`.
Montage : seulement quand il envoie un reel, skill `monter-un-reel`. On pose des motion designs, on ne touche ni au son ni aux coupes.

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
