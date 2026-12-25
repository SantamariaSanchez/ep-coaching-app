import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase-admin";
import { notifyAdmin } from "@/lib/admin-notify";
import { sendBrevoEmail } from "@/utils/brevo";
import { wrapBrandedEmail } from "@/lib/mailing-audience";
import { INACTIVITY_DELETE_DAYS, INACTIVITY_LAST_CHANCE_DAYS, inactivityStep, type InactivityWarning } from "@/lib/free-tier";
import { lastOpenedAt } from "@/lib/last-opened";
import { cronBearer } from "@/lib/cron-auth";
import { escapeHtml } from "@/lib/sanitize";

// Suppression des comptes gratuits abandonnés (voir lib/free-tier.ts et CGU
// article 5). Distinct du verrou à 60 jours calculé dans le layout (celui-là
// se lève tout seul dès qu'un coach est pris) : ici, c'est une vraie
// suppression, mais réservée aux comptes qui n'ont plus ouvert l'appli,
// verrouillés ou non. Le signal est la dernière ouverture (lib/last-opened.ts).
//
// Ne touche jamais un compte accompagné (subscription_status = "active") ni
// un coach : la clause CGU est explicite là-dessus.
//
// Deux avertissements avant suppression, notés dans app_metadata seulement
// quand l'email est vraiment parti (inactivityStep) : sans eux, on ne supprime pas.
const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://ep-coaching.vercel.app";

interface CandidateRow {
  id: string;
  full_name: string | null;
  email: string | null;
}

export async function GET(req: Request) {
  const auth = req.headers.get("authorization");
  if (auth !== cronBearer()) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = createAdminClient();
  const now = new Date();

  const { data: candidates } = await admin
    .from("profiles")
    .select("id, full_name, email")
    .eq("role", "client")
    .neq("subscription_status", "active");

  const rows = (candidates as CandidateRow[] | null) ?? [];
  let deleted = 0;
  let warnedFirst = 0;
  let warnedFinal = 0;

  for (const row of rows) {
    // getUserById plutôt qu'un listUsers paginé : les candidats sont déjà
    // filtrés côté profiles (comptes gratuits uniquement), donc un lookup par
    // id reste bon marché même si la base grossit. auth.users n'est pas
    // exposé via PostgREST, seule l'API admin GoTrue l'est (voir
    // findOrphanAuthUserByEmail dans app/auth/client/actions.ts).
    const { data: userData } = await admin.auth.admin.getUserById(row.id);
    const user = userData?.user;
    if (!user) continue;
    const { step, days } = inactivityStep(
      lastOpenedAt(user),
      user.app_metadata?.inactivite as InactivityWarning | undefined,
      now
    );
    if (!step) continue;

    const noteWarning = (n: InactivityWarning["n"]) =>
      admin.auth.admin.updateUserById(row.id, { app_metadata: { inactivite: { n, le: now.toISOString() } } });

    if (step === "supprimer") {
      const { error } = await admin.auth.admin.deleteUser(row.id);
      if (!error) {
        deleted++;
        notifyAdmin("Compte gratuit supprimé pour inactivité", [
          `<strong>${row.full_name ?? "Utilisateur"}</strong> (${row.email ?? row.id})`,
          `${days} jours sans ouvrir l'appli, 2 avertissements envoyés avant.`,
        ], { push: false }).catch(() => {});
      }
      continue;
    }

    if (!row.email) continue;

    if (step === "dernier") {
      // Dernier avertissement, ton volontairement plus pressant : demande
      // explicite du 2026-09-08, "au bout d'un moment dire oui c'est bientôt
      // la fin et c'est bientôt fini l'opportunité de ta vie".
      const daysLeft = Math.max(INACTIVITY_LAST_CHANCE_DAYS, INACTIVITY_DELETE_DAYS - days);
      const subject = `Ton compte est supprimé dans ${daysLeft} jours`;
      const sent = await sendBrevoEmail({
        to: row.email,
        subject,
        htmlContent: wrapBrandedEmail(`
          <h2 style="color:#29141E;margin:0 0 12px;font-size:18px;">${subject}</h2>
          <p style="margin:0 0 12px;">Salut ${escapeHtml(row.full_name?.split(" ")[0] ?? "")},</p>
          <p style="margin:0 0 12px;">
            Ça fait ${days} jours que tu n'as pas ouvert l'appli. Dans ${daysLeft} jours,
            ton compte et tout ton historique seront définitivement supprimés.
          </p>
          <p style="margin:0 0 16px;">
            C'est mon dernier message là-dessus. Si tu veux garder ce que tu as commencé,
            ouvre l'appli maintenant, ou prends un accompagnement et tu n'as plus à y penser.
          </p>
          <a href="${appUrl}/dashboard/client"
             style="background:#C43D6E;color:white;padding:12px 24px;border-radius:999px;text-decoration:none;display:inline-block;font-weight:600;">
            Garder mon compte
          </a>
        `),
      });
      if (sent) {
        warnedFinal++;
        await noteWarning(2);
      }
    } else {
      const subject = "Ton compte EP Coaching va être supprimé si tu ne reviens pas";
      const sent = await sendBrevoEmail({
        to: row.email,
        subject,
        htmlContent: wrapBrandedEmail(`
          <h2 style="color:#29141E;margin:0 0 12px;font-size:18px;">${subject}</h2>
          <p style="margin:0 0 12px;">Salut ${escapeHtml(row.full_name?.split(" ")[0] ?? "")},</p>
          <p style="margin:0 0 16px;">
            Ça fait ${days} jours que tu n'as pas ouvert l'appli. Un compte que personne
            n'ouvre pendant ${INACTIVITY_DELETE_DAYS} jours est supprimé automatiquement, avec
            tout ce qu'il contient. Tu l'ouvres une fois, et il reste.
          </p>
          <a href="${appUrl}/dashboard/client"
             style="background:#C43D6E;color:white;padding:12px 24px;border-radius:999px;text-decoration:none;display:inline-block;font-weight:600;">
            Ouvrir l'appli
          </a>
        `),
      });
      if (sent) {
        warnedFirst++;
        await noteWarning(1);
      }
    }
  }

  return NextResponse.json({ ok: true, candidates: rows.length, deleted, warnedFirst, warnedFinal });
}
