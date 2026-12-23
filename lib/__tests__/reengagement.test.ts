import { test } from "node:test";
import assert from "node:assert/strict";
import { buildMessage, REENGAGEMENT_STEPS } from "../reengagement";
import { FREE_TIER_DAYS, INACTIVITY_DELETE_DAYS } from "../free-tier";

const ctx = { firstName: "Léa", goal: "Perdre 4 kg", appUrl: "https://app.test" };

test("buildMessage : saisies libres échappées dans le HTML", () => {
  const html = buildMessage(1, { ...ctx, firstName: "<b>x</b>", goal: `<img src=x onerror="a()">` }).html;
  for (const raw of ["<b>x</b>", "<img src=x"]) assert.ok(!html.includes(raw), raw);
});

test("buildMessage : rien qui contredise les règles du compte gratuit", () => {
  for (let step = 1; step <= REENGAGEMENT_STEPS; step++) {
    const m = buildMessage(step, ctx);
    const text = `${m.subject} ${m.pushTitle} ${m.pushBody} ${m.html}`;
    assert.ok(!/tout est gratuit|rien à acheter|dans un an|reste ouvert et gratuit/i.test(text), `étape ${step}`);
    // Règles de contenu : pas de tiret cadratin, pas d'étude citée.
    assert.ok(!/[–—]/.test(text), `tiret étape ${step}`);
    assert.ok(!/\bétudes?\b/i.test(text), `étude étape ${step}`);
    assert.ok(!/ressources|guide/i.test(text), `guide étape ${step}`);
    assert.ok(m.subject.length > 0 && m.pushUrl.startsWith("/"));
  }
  assert.ok(buildMessage(1, ctx).html.includes(`gratuit pendant ${FREE_TIER_DAYS} jours`));
  assert.ok(buildMessage(5, ctx).html.includes(`${INACTIVITY_DELETE_DAYS} jours sans aucune connexion`));
});
