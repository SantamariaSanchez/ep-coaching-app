import test from "node:test";
import assert from "node:assert/strict";
import { AGENT_BRAND_CONTEXT, AI_AGENTS, getAgentByKey } from "../ai-agents";
import { REEL_SERIES } from "../reel-series";

const MARKETING = ["createur-contenu-videaste", "community-manager", "copywriter", "personal-brand-manager", "growth-traffic-manager", "head-of-marketing"];

test("les agents marketing connaissent la cible, le chemin et le droit de dire non", () => {
  for (const key of MARKETING) assert.ok(getAgentByKey(key)!.systemPrompt.includes(AGENT_BRAND_CONTEXT), key);
  assert.match(AGENT_BRAND_CONTEXT, /Audit Stratégique/);
  assert.match(AGENT_BRAND_CONTEXT, /un parent est présent/);
  assert.match(AGENT_BRAND_CONTEXT, /n'approuves pas pour faire plaisir/);
});

test("l'agent scénariste écrit avec les mêmes règles que le Studio", () => {
  const prompt = getAgentByKey("createur-contenu-videaste")!.systemPrompt;
  for (const s of REEL_SERIES) assert.ok(prompt.includes(s.label), s.label);
});

test("aucun agent ne parle encore de l'ancienne cible, du lien en bio ou de l'onglet Idéation", () => {
  const all = JSON.stringify(AI_AGENTS.map((a) => [a.mission, a.context, a.skills, a.exampleTasks]));
  assert.doesNotMatch(all, /hommes 25|lien en bio|Idéation/i);
  for (const a of AI_AGENTS) assert.doesNotMatch(a.systemPrompt, /[—–]/, a.key);
});
