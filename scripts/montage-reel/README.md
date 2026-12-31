# Motion design des reels

## Le plateau : ce qu'on utilise

`plateau/` rejoue les mises en page de vrais reels, avec la vidéo, la voix et les mots d'Emmanuel. Il passe avant tout ce qui est plus bas (`render.ts`), gardé pour refaire un ancien reel.

1. `plateau/installer.sh`, 1 fois par machine.
2. Les mots : `transcrire.py` donne 1 temps par mot. Corriger à la main d'après le script du Studio.
3. `~/.cache/ep-montage/venv/bin/python scripts/montage-reel/plateau/preparer.py rush.mp4 dossier` : les images, sa silhouette, le son tel quel.
4. Écrire `film.js` à côté de la vidéo (jamais dans le dépôt : il contient ses mots). Le plus court possible, sur le modèle de `plateau/exemple.js`.
5. `node scripts/montage-reel/plateau/rendu.cjs film.js dossier vue.jpg --images 0 3 8 …` : regarder, corriger, regarder encore.
6. La même commande vers `reel.mp4`, sans `--images` : environ 4 minutes pour 1 minute de reel. `--de 0 --a 6` pour n'en rendre qu'un bout.

Les 9 mises en page sont dans `exemple.js`, chacune à sa seconde. `STYLES` (`plateau.js`) donne les sous-titres, `pieces.js` ce qu'on peut poser.

Le reel demande un numéro : `commente: "577"` dans `film.js`. « Commente 577 » arrive après l'accroche (3 secondes) et reste jusqu'à la fin, sous les sous-titres.

## L'ancien outil

Règle d'Emmanuel (22/12/2026) : il filme son reel face caméra et l'envoie. Claude pose **uniquement les motion designs**.
- On ne monte un reel que quand il en envoie un. Jamais de reel fabriqué sans lui.
- On ne touche pas au son : ni musique, ni bruitage, ni volume, ni voix. Il est recopié tel quel.
- On ne coupe rien, sauf s'il le demande (`gardes`).

Le but n'est jamais « des sous-titres sur une vidéo » : chaque idée dite se voit à l'écran, au standard de ses captures de référence (`lib/reel-visual-codes.ts`).

## Dans l'ordre

1. **Transcrire** avec `scripts/montage-reel/transcrire.py` : un temps par mot, pour caler chaque animation sur la parole. Corriger à la main les mots de la salle et la ponctuation, d'après le script du Studio.
2. **Repérer les blancs et les ratés** : d'après les temps des mots, lister les silences longs et les phrases recommencées, et les proposer à Emmanuel. Ne rien couper tant qu'il n'a pas dit oui.
3. **Découper en scènes** : choisir pour chaque phrase le type qui la rend plus claire (tableau). Le visage reste plein écran quand c'est personnel.
4. **Images d'abord** : `npx tsx scripts/montage-reel/render.ts montage.json --images`. Les regarder en petit, taille téléphone, et corriger.
5. **Vidéo** : la même commande sans `--images`. La vérifier en entier avant de l'envoyer à Emmanuel. Une retouche n'écrase rien : la version d'avant part dans `versions/` avec ses réglages.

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
Tous les temps sont ceux du rush . Une scène illisible ou mal placée est refusée avec la raison.

Titre : `styleTitre` = `mixte` (défaut), `papier` ou `cartouche`. Un seul style par reel, à varier d'un reel à l'autre.

## Le goût

- Une idée à la fois. Deux scènes fortes ne se suivent pas sans respirer : revenir au visage.
- 1 à 3 `motsCles` par reel, pas un par phrase.
- Pas de rebond, pas d'emoji, pas d'effet qui n'explique rien.
- Jamais de faux commentaire, de faux chiffre, ni d'image d'une cliente sans son accord.

## Exemple

```json
{
  "rush": "rush.mp4", "sortie": "reel.mp4", "titre": "Un kilo de plus en une nuit",
  "styleTitre": "mixte", "motsCles": ["eau"], "visageY": 32,
  "mots": [{ "texte": "Un", "debut": 4.1, "fin": 4.6 }],
  "scenes": [
    { "type": "schema", "debut": 4, "fin": 8, "titre": "D'où il *vient*",
      "elements": [{ "a": 4.3, "texte": "Le sel du resto" }, { "a": 6, "texte": "De l'eau, pas du gras" }] },
    { "type": "chiffre", "debut": 9, "fin": 11, "avant": "attends", "gros": "3", "apres": "jours" }
  ]
}
```

Polices (licence OFL) dans `fonts/` : Inter Tight, Instrument Serif, Caveat.
