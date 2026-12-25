# Vidéo IA dans les reels (Higgsfield)

Emmanuel l'a permis le 25/12/2026, dès que son compte Higgsfield est payant. Au 25/12/2026 il est gratuit : 3,7 crédits, donc rien à générer. Aucun clip n'a encore été fait : ce qui suit est la méthode prévue, à corriger après les premiers.

## Quand s'en servir

1 clip par reel au plus, 2 à 3 secondes à l'écran : pour l'accroche, ou pour LA phrase qu'un dessin ne peut pas jouer. Le reste vient du moteur, gratuit et immédiat. Avant de payer : `@ciel`, `@cadres`, `@autour`, `@horizon` donnent déjà ces univers.

Jamais : une personne présentée comme une cliente, un avant / après, un corps transformé, le visage ou la voix d'Emmanuel, une personne connue, une marque, du texte dans l'image (il sort faux : les mots viennent du moteur), un faux document. Pas un plan de banque d'images refait par IA : un monde irréel ou un objet, pas « une femme qui s'entraîne ».

## Prix relevés le 25/12/2026 (devis, sans rien lancer, 9:16)

| modèle | durée | qualité | crédits |
|---|---|---|---|
| `kling_4_5_preview` | 3 s | 1080p | 7,5 |
| `magi_2` | 4 s | par défaut | 10 |
| `seedance_2_5` | 4 s | 480p | 12 |
| `cinematic_studio_3_0` | 4 s | 720p | 20 |
| `seedance_2_6` (choisi par `auto`) | 4 s | 720p par défaut | 28 |

Commencer par `kling_4_5_preview` : le moins cher de la liste, en pleine qualité. Ne pas laisser `auto`. 20 reels par jour avec 1 clip chacun feraient 150 crédits par jour : d'où la réserve plus bas. Les prix bougent, refaire le devis.

## Faire un clip

1. `get_memory` 1 fois par conversation, `balance`, puis chercher dans `ia/index.json` si un clip déjà payé convient.
2. `estimate_video_cost` avec modèle, consigne, durée, `aspect_ratio: "9:16"`, et `generate_audio: false` si le modèle l'accepte (le son vient de `bande_son.py`).
3. 20 crédits ou plus en 1 appel : demander à Emmanuel, avec le prix. En dessous, seulement si le compte est payant et qu'il a envoyé un reel à monter.
4. `generate_video` avec la référence du devis, puis `jobs_wait`. Compter l'attente hors des 2 à 3 minutes de montage : lancer le clip en premier, écrire la fiche pendant ce temps.
5. `$P $M clip ciel-haltere "https://…mp4" "la consigne"` : range le clip dans la réserve (`~/.cache/ep-montage/ia/`), sans son, et note la consigne dans `ia/index.json`.
6. Dans la fiche : `@ia ciel-haltere` (plein écran), `@ia ciel-haltere haut` (lui en dessous), ou son nom dans `@cadres`, `@affiche`, `@tableau`.

La réserve n'est pas dans le dépôt (public, et trop lourd) et disparaît avec la machine. Les clips restent sur le compte Higgsfield (`show_generations`) : les reprendre là, ne pas les repayer.

## Consignes types

En anglais, dans cet ordre : le sujet et 1 seul geste, le décor, la caméra, la lumière, le rendu. Laisser le tiers bas calme, les mots s'y posent.

- **Décor irréel** : `A pink dumbbell resting on top of a tall white marble column above the clouds, small butterflies crossing. Slow push in. Bright midday sun, deep blue sky. Surreal collage, crisp detail. No people, no text, no logo.`
- **Peinture animée** : `An oil painting of a rough sea at dusk coming to life, waves rolling with visible brush strokes. Locked camera. Warm orange light. 19th century oil on canvas. No people, no text, no frame.`
- **Vu du dessus** : `Top-down view of a bowl of salad on a dark wooden table, steam drifting, a hand-woven napkin beside it. Very slow rotation. Soft window light. Photorealistic. No people, no text.`
- **Objet qui se transforme** : `A clay alarm clock slowly melting into a pillow on a plain cream background. Locked camera. Soft studio light. Stop-motion clay animation. No people, no text.`

Regarder le clip avant de le monter : objet déformé, lettres apparues, main ratée, on ne le met pas et on le dit.
