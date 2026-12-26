import test from "node:test";
import assert from "node:assert/strict";
import { filmedAtGym } from "../shoot-place";

const at = (opening: string) => filmedAtGym({ opening });

test("à la salle : une machine, un banc, la porte de la salle", () => {
  for (const o of [
    "Tu arrives devant la porte de la salle, tu regardes la caméra et tu repars",
    "Tu poses un pot de miel sur un banc de muscu, sans rien dire",
    "Assis sur une machine, tu lèves la tête comme si quelqu'un venait de te parler",
    "Toi à côté d'une presse encore chargée",
    "Tu es entre le tapis et les haltères, tu regardes l'un, puis l'autre",
    "Toi, assis à côté d'une barre vide",
  ]) assert.equal(at(o), true, o);
});

test("chez soi : un objet du quotidien, une salle de cours, une barre dans une chambre", () => {
  for (const o of [
    "Une pizza entière dans les mains",
    "Tu montres une salle de cours vide derrière toi",
    "Tu montres une barre toute simple, posée par terre dans une chambre",
    "Tu poses ton sac de cours, t'en sors une serviette de salle",
    "Tu regardes une vidéo de muscu sur ton téléphone, affalé dans le canapé",
    "Dans ton salon, tu te mets en place pour un split squat, une main sur le mur",
  ]) assert.equal(at(o), false, o);
});

test("sans image d'ouverture, on ne dit rien", () => {
  assert.equal(filmedAtGym(null), false);
  assert.equal(filmedAtGym({}), false);
});
