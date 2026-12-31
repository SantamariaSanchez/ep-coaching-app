// Les surprises cachées de l'appli (29/12/2026) : on ne les annonce pas, on tombe
// dessus. Chacune rapporte quelques points, une seule fois. La liste ne se montre
// dans le profil qu'après la première, avec un indice pour les autres.

import type { PicName } from "@/lib/pics";

export interface Surprise { id: string; label: string; hint: string; pic: PicName; points: number }

export const SURPRISE_POINTS = 5;
export const SURPRISES: Surprise[] = [
  { id: "photo", label: "Pile ou face", hint: "Ta photo n'est pas aussi sage qu'elle en a l'air.", pic: "or", points: SURPRISE_POINTS },
  { id: "chemin", label: "Le chemin parcouru", hint: "Sur l'accueil, reste appuyé sur la date.", pic: "pousse", points: SURPRISE_POINTS },
  { id: "salle_de_jeux", label: "La salle de jeux", hint: "Cherche un mot de 3 lettres, celui des enfants.", pic: "fete", points: SURPRISE_POINTS },
  { id: "dix_disques", label: "10 disques", hint: "Pendant un repos, empile sans trembler.", pic: "haltere", points: SURPRISE_POINTS },
  { id: "eclair", label: "Plus vite que l'éclair", hint: "Sous 280 millisecondes, ton pouce entre dans l'histoire.", pic: "etoile", points: SURPRISE_POINTS },
  { id: "elephant", label: "Mémoire d'éléphant", hint: "Une suite de 8, sans te tromper.", pic: "idee", points: SURPRISE_POINTS },
];
export const surpriseOf = (id: unknown): Surprise | null => SURPRISES.find((s) => s.id === id) ?? null;
/** Jours depuis l'inscription, le premier compris. */
export const daysHere = (createdAt: string, now: Date): number => Math.max(1, Math.floor((now.getTime() - (Date.parse(createdAt) || now.getTime())) / 86400000) + 1);
