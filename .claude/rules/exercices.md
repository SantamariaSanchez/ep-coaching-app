---
paths:
  - "lib/exercise*"
  - "lib/machine-note.ts"
  - "lib/coaching-knowledge.ts"
  - "components/program-builder/**"
  - "components/notes/**"
  - "app/dashboard/**/programs/**"
---

# Exercices

Un exercice = un schéma de mouvement (`lib/exercise-catalogue.ts`) : « Tirage vertical », pas 15 tirages. On le renomme comme on veut, l'appli reconnaît le mouvement derrière (`movementOf`). Prise, coudes, 1 bras : des variantes choisies après.
Machines et poulies présentes dans la plupart des salles. Jamais d'exercice au poids du corps en salle, ni le développé couché haltères. La marque et les réglages s'écrivent en séance (`lib/machine-note.ts`), jamais dans la liste.
« Dos » contient grand dorsal et trapèzes, rhomboïdes. Repos de 3 à 6 minutes, fourchettes larges (`TRAINING_RULES`). Une séance peut se placer plusieurs jours.
Pendant qu'on crée, tout reste sous les yeux : mouvements qui manquent, séries par muscle, mes notes (`components/notes/NotesPeek.tsx`).
