import { getT } from "@/lib/i18n-server";
import { redirect } from "next/navigation";
import { getUser, getProfile } from "@/utils/auth";
import { getCoachMailingHistory } from "@/lib/coach-mailings";
import { confirmDueScheduledMailings } from "@/lib/mailing-schedule-server";
import { getBrevoListsForComposer } from "./actions";
import CoachMailingComposer from "@/components/coach/CoachMailingComposer";

// Axe 2 (VISION.md) : mailing par coach. Décision retenue avec
// l'utilisateur (2026-08-14) : segmentation par tag/liste Brevo sous le
// compte unique existant, pas de sous-comptes séparés par coach.
//
// Mailing v2 (2026-08-18) : "le mailing c'est pour la newsletter par
// coach, ça peut servir pour annoncer des contenus, des events, des
// appels, des relances" — le sous-titre reflète maintenant ce périmètre
// plus large plutôt que le seul "tous tes clients actifs d'un coup".
export default async function CoachMailingPage() {
  const t = await getT();
  const user = await getUser();
  if (!user) redirect("/");

  const profile = await getProfile(user.id);
  if (!profile || profile.role === "client") redirect("/dashboard/client");

  // Envois programmés dont l'heure est passée : statut confirmé auprès de Brevo.
  await confirmDueScheduledMailings(user.id);

  const [history, { lists: brevoLists, isPlatformOwner }] = await Promise.all([
    getCoachMailingHistory(user.id),
    getBrevoListsForComposer(),
  ]);

  return (
    <div className="page-transition ep-page-medium" style={{ padding: "16px 16px 120px" }}>
      <h1 className="sr-only">{t("Mailing")}</h1>

      <CoachMailingComposer initialHistory={history} brevoLists={brevoLists} isPlatformOwner={isPlatformOwner} />
    </div>
  );
}
