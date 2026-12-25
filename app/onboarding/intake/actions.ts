"use server";

import { APP_URL } from "@/lib/app-url";
import { createServerSupabase } from "@/lib/supabase-server";
import { createAdminClient } from "@/lib/supabase-admin";
import { requireAuth } from "@/lib/auth-guards";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { getCoachForClient } from "@/utils/insert-notification";
import { notifyUser } from "@/lib/notify";
import { sendBrevoEmail } from "@/utils/brevo";
import { escapeHtml } from "@/lib/sanitize";
import { eatingSafetyLevel, parseEatingRelation, type EatingSafetyLevel } from "@/lib/eating-safety";
import { recordEatingRelation } from "@/lib/eating-safety-server";
import { recordMaternity } from "@/lib/maternity-server";
import { hideModule } from "@/lib/app-setup-server";
import { cleanAnswers, COACHING_QUESTIONS, one, saysMaternity } from "@/lib/onboarding-questions";
import { coachingIntakeFrom, num } from "@/lib/onboarding-map";
import { wrapBrandedEmail } from "@/lib/email-shell";

// Masterclass Axe P : aucun contrôle de type ni de taille avant ce fix — un
// fichier arbitraire (n'importe quelle extension, n'importe quelle taille)
// atterrissait dans le même bucket "progress-photos" que les photos
// contrôlées de app/dashboard/client/photos/personal-actions.ts, avec
// l'extension dérivée du nom de fichier fourni par le client plutôt que du
// type MIME validé. Même allowlist que les autres flux vers ce bucket.
const ONBOARDING_PHOTO_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};
const ONBOARDING_PHOTO_MAX_SIZE = 8 * 1024 * 1024; // 8MB, aligné sur le bucket "progress-photos"

async function uploadPhoto(
  supabase: Awaited<ReturnType<typeof createServerSupabase>>,
  userId: string,
  file: File,
  slot: string
): Promise<string | null> {
  if (!(file instanceof File) || file.size === 0) return null;
  const ext = ONBOARDING_PHOTO_TYPES[file.type];
  if (!ext) return null;
  if (file.size > ONBOARDING_PHOTO_MAX_SIZE) return null;
  const path = `${userId}/onboarding/${slot}-${Date.now()}.${ext}`;
  const { error } = await supabase.storage
    .from("progress-photos")
    .upload(path, file, { contentType: file.type });
  return error ? null : path;
}

export async function submitOnboardingIntake(
  formData: FormData
): Promise<{ error?: string; safety?: EatingSafetyLevel }> {
  const guard = await requireAuth();
  if (!guard.ok) return { error: guard.error };
  const supabase = await createServerSupabase();

  const admin = createAdminClient();
  let raw: unknown = null;
  try { raw = JSON.parse(String(formData.get("answers") ?? "")); } catch { return { error: "Réponses illisibles, réessaie." }; }
  const answers = cleanAnswers(raw, COACHING_QUESTIONS);
  const prenom = one(answers, "prenom").trim().slice(0, 80);
  const nom = one(answers, "nom").trim().slice(0, 80);

  const own: Record<string, unknown> = {};
  if (prenom || nom) own.full_name = [prenom, nom].filter(Boolean).join(" ");
  if (num(answers, "poids")) own.weight_start = num(answers, "poids");
  if (num(answers, "checkin")) own.checkin_day = num(answers, "checkin");
  if (Object.keys(own).length) await admin.from("profiles").update(own).eq("id", guard.userId);

  const intakeUpdate: Record<string, unknown> = coachingIntakeFrom(answers);

  // ── Photos : salle + physique (upload réel, plus besoin de les joindre à un mail) ──
  const gymFiles = formData.getAll("gym_photos").filter((f): f is File => f instanceof File && f.size > 0);
  const gymPaths = (
    await Promise.all(gymFiles.map((f, i) => uploadPhoto(supabase, guard.userId, f, `gym-${i}`)))
  ).filter((p): p is string => !!p);
  if (gymPaths.length > 0) intakeUpdate.gym_photo_paths = gymPaths;

  const physiqueSlots = ["face", "profil", "dos"];
  const physiquePaths: string[] = [];
  for (const slot of physiqueSlots) {
    const file = formData.get(`photo_${slot}`);
    if (file instanceof File && file.size > 0) {
      const path = await uploadPhoto(supabase, guard.userId, file, `physique-${slot}`);
      if (path) physiquePaths.push(path);
    }
  }
  if (physiquePaths.length > 0) intakeUpdate.physique_photo_paths = physiquePaths;

  const { error } = await admin
    .from("client_intake")
    .upsert(
      { client_id: guard.userId, ...intakeUpdate, updated_at: new Date().toISOString() },
      { onConflict: "client_id" }
    );
  if (error) return { error: "Erreur lors de l'enregistrement : " + error.message };

  // Le coach reçoit la fiche tout de suite (cloche + push + e-mail), avec un
  // lien direct vers l'onglet Fiche du client : c'est le moment où il
  // commence à concevoir le programme, la diète et la road map.
  const clientId = guard.userId;
  const clientName = [prenom, nom].filter(Boolean).join(" ") || "Ton nouveau client";

  // Relation à l'alimentation : stockée sur le profil (pas dans client_intake,
  // dont la simple existence marque le questionnaire comme terminé). La coach
  // est prévenue tout de suite si la réponse l'exige (lib/eating-safety.ts).
  const eating = parseEatingRelation(one(answers, "relation"));
  const safety = eatingSafetyLevel(eating);
  if (saysMaternity(answers)) await recordMaternity(clientId).catch(() => undefined);
  // Ménopausée : le suivi du cycle disparaît de son appli.
  if (one(answers, "cycle") === "menopause") await hideModule(clientId, "cycle").catch(() => undefined);
  if (eating) {
    await recordEatingRelation(clientId, eating, clientName).catch(() => undefined);
  }
  after(async () => {
    const coach = await getCoachForClient(clientId).catch(() => null);
    if (!coach || coach.id === clientId) return;
    const url = `/dashboard/coach/clients/${clientId}?tab=intake`;
    await Promise.allSettled([
      notifyUser(coach.id, {
        type: "client_intake_done",
        title: `📝 ${clientName} a rempli son questionnaire`,
        body: "Objectifs, historique, mode de vie, photos : sa fiche est prête, tu peux préparer son programme.",
        url,
        senderId: clientId,
      }),
      coach.email
        ? sendBrevoEmail({
            to: coach.email,
            subject: `${clientName} a rempli son questionnaire de coaching`,
            htmlContent: wrapBrandedEmail(`<h2 style="color:#29141E;margin-top:0;">Nouvelle fiche client</h2><p>${escapeHtml(clientName)} vient de remplir son questionnaire de coaching. Sa fiche complète t'attend dans l'appli.</p><a href="${APP_URL}${url}" style="background:#C43D6E;color:white;padding:12px 24px;border-radius:999px;text-decoration:none;display:inline-block;margin-top:16px;font-weight:600;">Voir sa fiche</a>`),
          })
        : Promise.resolve(),
    ]);
  });

  revalidatePath("/dashboard/client");
  revalidatePath("/dashboard/coach/clients");
  return { safety };
}
