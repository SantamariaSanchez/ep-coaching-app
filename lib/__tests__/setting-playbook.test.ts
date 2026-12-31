import { test } from "node:test";
import assert from "node:assert/strict";
import { SETTING_STEPS, fillMessage, stepForStatus } from "../setting-playbook";

test("prénom rempli ou retiré", () => {
  assert.equal(fillMessage("[prénom] !", "Léa"), "Léa !");
  assert.equal(fillMessage("[prénom] !", ""), "Salut !");
  assert.equal(fillMessage("Coucou [prénom], ça va ?", null), "Coucou ça va ?");
});

test("une seule question par message, et l'étape suit le lead", () => {
  for (const s of SETTING_STEPS) for (const m of s.messages) assert.ok((m.match(/\?/g) ?? []).length <= 1, m);
  const asks = SETTING_STEPS.find((s) => s.id === "demande")!;
  assert.equal(asks.says!.length, asks.messages.length);
  const ids = SETTING_STEPS.map((s) => s.id);
  for (const st of [null, "nouveau", "contacte", "interesse", "etape_perso"]) assert.ok(ids.includes(stepForStatus(st)));
});

test("le tout premier message tient en 150 signes", () => {
  for (const m of SETTING_STEPS.find((s) => s.id === "engager")!.messages) assert.ok(m.length <= 150, `${m.length} : ${m}`);
});

test("une douleur envoie d'abord vers un médecin ou un kiné, sans rien vendre", () => {
  const m = SETTING_STEPS.find((s) => s.id === "sante")!.messages.find((x) => x.includes("T'as mal"))!;
  assert.match(m, /médecin ou un kiné/);
  assert.doesNotMatch(m, /calendly|appli|€/i);
});

test("quelqu'un qui revient après un silence est accueilli sans reproche", () => {
  const asks = SETTING_STEPS.find((s) => s.id === "demande")!;
  assert.match(asks.messages[asks.says!.indexOf("Désolé, j'avais pas répondu")], /rien à expliquer/);
});
