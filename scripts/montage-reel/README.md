# Monter un reel

Un rush vertical d'Emmanuel entre, un reel animé au standard visuel sort (`lib/reel-visual-codes.ts`).
Le but n'est jamais « des sous-titres sur une vidéo » : chaque idée dite se voit à l'écran.

## Dans l'ordre

1. **Transcrire** le rush avec un temps par mot. Corriger à la main les noms d'exercices.
2. **Couper** : garder les phrases, enlever les reprises, les « euh » et les blancs (`gardes`). Montrer la liste des coupes à Emmanuel. Garder les pauses qui servent la phrase.
3. **Découper en scènes** : choisir pour chaque phrase le type qui la rend plus claire (tableau). Le visage reste plein écran quand c'est personnel.
4. **Images d'abord** : `npx tsx scripts/montage-reel/render.ts montage.json --images`. Les regarder en petit, taille téléphone, et corriger.
5. **Vidéo** : la même commande sans `--images`. La regarder en entier avec le son avant de l'envoyer.

## Scènes

| type | quand | champs |
|---|---|---|
| `visage` | phrase forte ou personnelle, la caméra se rapproche | aucun |
| `schema` | une explication en 2 à 4 points | `titre`, `elements: [{a, texte, image?}]` |
| `classement` | un verdict entre plusieurs exercices | `rangs?`, `elements: [{a, rang, texte}]` |
| `cartes` | on nomme un objet, un aliment, un écran de l'appli | `elements: [{a, image, texte?}]` (4 au plus) |
| `chiffre` | un nombre ou un mot à retenir | `avant?`, `gros`, `apres?` |
| `commentaires` | on répond à de vrais commentaires | `elements: [{a, auteur, texte}]` (4 au plus) |

`a` est l'instant du rush où la chose est **dite** : elle apparaît à ce moment, ni avant ni après. `*mot*` passe en italique rose.
Tous les temps sont ceux du rush ; les coupes sont recalées toutes seules. Une scène illisible ou mal placée est refusée avec la raison.

Titre : `styleTitre` = `mixte` (défaut), `papier` ou `cartouche`. Un seul style par reel, à varier d'un reel à l'autre.

## Le goût

- Une idée à la fois. Deux scènes fortes ne se suivent pas sans respirer : revenir au visage.
- 1 à 3 `motsCles` par reel, pas un par phrase.
- Pas de rebond, pas d'emoji, pas d'effet qui n'explique rien.
- Jamais de faux commentaire, de faux chiffre, ni d'image d'une cliente sans son accord.

## Exemple

```json
{
  "rush": "rush.mp4", "sortie": "reel.mp4", "titre": "Leg curl assis ou allongé",
  "styleTitre": "mixte", "motsCles": ["ischios"], "visageY": 32,
  "gardes": [[0, 3], [4, 12]],
  "mots": [{ "texte": "Assis,", "debut": 4.1, "fin": 4.6 }],
  "scenes": [
    { "type": "schema", "debut": 4, "fin": 8, "titre": "Pourquoi *assis*",
      "elements": [{ "a": 4.3, "texte": "Ton bassin est calé" }, { "a": 6, "texte": "Tu montes en charge" }] },
    { "type": "chiffre", "debut": 9, "fin": 11, "avant": "tu fais", "gros": "3", "apres": "séries" }
  ]
}
```

Polices (licence OFL) dans `fonts/` : Inter Tight, Instrument Serif, Caveat.
