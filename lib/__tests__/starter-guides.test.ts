import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { STARTER_GUIDE_SLUGS, splitForNewcomers } from "../starter-guides";

const m = (slug: string, title = slug, category = "Nutrition") => ({ slug, title, category });

test("les guides pour débuter passent devant, dans l'ordre choisi, sans doublon", () => {
  const list = [m("don-du-sang"), m(STARTER_GUIDE_SLUGS[1]), m(STARTER_GUIDE_SLUGS[0])];
  const { starters, others } = splitForNewcomers(list);
  assert.deepEqual(starters.map((x) => x.slug), [STARTER_GUIDE_SLUGS[0], STARTER_GUIDE_SLUGS[1]]);
  assert.deepEqual(others.map((x) => x.slug), ["don-du-sang"]);
});

test("les guides écrits pour les coachs restent trouvables, mais à la fin", () => {
  const list = [m("a", "Ton client veut passer au régime carnivore"), m("b", "Déléguer", "Entrepreneuriat"), m("c", "Tu as mal aux tibias"), m("d", "Tes clientséchos")];
  assert.deepEqual(splitForNewcomers(list).others.map((x) => x.slug), ["c", "d", "a", "b"]);
});

test("la page des guides ne bloque plus la lecture et accepte le numéro d'un reel", () => {
  const page = readFileSync(new URL("../../components/ressources/PublicRessourcesClient.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(page, /setTimeout|SignupGateModal/);
  const list = readFileSync(new URL("../../components/ressources/LeadMagnetsExplorer.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(list, /if \(!isCoach\) return null/);
});
