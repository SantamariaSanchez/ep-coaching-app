"use server";

import { headers } from "next/headers";
import { captureDiagnostic } from "@/lib/lead-capture";
import { computeDiagnostic, isComplete, type DiagnosticAnswers } from "@/lib/diagnostic";
import { checkRateLimit, PRESETS } from "@/lib/rate-limit";
import type { LeadOriginInput } from "@/lib/lead-origin";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Email laissé avant le résultat du quiz : le lead est enregistré et son résultat lui est envoyé. */
export async function submitDiagnostic(answers: DiagnosticAnswers, email: string, origin?: LeadOriginInput | null): Promise<{ error?: string }> {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip")?.trim() || "inconnu";
  const limited = await checkRateLimit(`lead-submit:${ip}`, PRESETS.email.limit, PRESETS.email.windowSeconds);
  if (!limited.allowed) return { error: "Trop de tentatives, réessaie dans un instant." };

  const clean = email.trim();
  if (!clean) return { error: "Mets ton email pour voir ton résultat." };
  if (!EMAIL_RE.test(clean)) return { error: "Cet email ne semble pas valide." };
  if (!answers || !isComplete(answers)) return { error: "Il manque une réponse, reviens à la question d'avant." };

  const result = computeDiagnostic(answers);
  // Relation à la nourriture signalée : rien n'est enregistré, rien n'est envoyé.
  if (result.safety === "stop") return {};
  return captureDiagnostic({ email: clean, origin, result });
}
