import { redirect } from "next/navigation";
import { getUser, getProfile } from "@/utils/auth";
import { getPrioritizedCoachView } from "@/lib/coach-analytics";
import ClientsToSee, { type ClientToSee } from "@/components/coach/ClientsToSee";
import { getT } from "@/lib/i18n-server";

// « Qui a besoin de moi cette semaine » : une ligne par personne, la plus
// urgente d'abord, avec ce qui se passe en mots simples. Puis celles à qui le
// coach n'a pas parlé depuis 30 jours, même quand tout va bien dans leur suivi.
export default async function CoachPrioritairesPage() {
  const t = await getT();
  const user = await getUser();
  if (!user) redirect("/");
  const profile = await getProfile(user.id);
  if (!profile || profile.role === "client") redirect("/dashboard/client");

  const { flagged, quiet, onTrack } = await getPrioritizedCoachView(user.id);
  const name = (n: string | null) => n ?? t("Client");
  const rank = { rouge: 0, orange: 1, vert: 2 } as const;

  const sections: { title: string; people: ClientToSee[] }[] = [
    {
      title: t("À contacter"),
      people: [...flagged].sort((a, b) => rank[a.light] - rank[b.light]).map((c) => ({
        id: c.clientId, name: name(c.clientName), light: c.light, lines: c.alerts.map((a) => t(a.label)),
      })),
    },
    {
      title: t("Pas d'appel depuis 30 jours"),
      people: quiet.map((c) => ({
        id: c.clientId, name: name(c.clientName),
        lines: [c.lastContactDays == null ? t("Jamais eu d'appel") : `${c.lastContactDays} ${t("jours")}`],
      })),
    },
    { title: t("Tout va bien"), people: onTrack.map((c) => ({ id: c.clientId, name: name(c.clientName), light: "vert", lines: [] })) },
  ];

  return (
    <div className="page-transition ep-page-medium ep-stack" style={{ padding: "16px 16px 96px" }}>
      <h1 className="sr-only">{t("Qui a besoin de moi")}</h1>
      <ClientsToSee sections={sections} />
    </div>
  );
}
