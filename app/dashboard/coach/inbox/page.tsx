import { getT } from "@/lib/i18n-server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { getUser, getProfile } from "@/utils/auth";
import { getCoachInbox } from "@/lib/coach-inbox";
import BackLink from "@/components/ui/BackLink";
import { ClipboardCheck, Dumbbell, Camera, ChevronRight } from "lucide-react";

const TYPE_ICON = { checkin: ClipboardCheck, correction: Dumbbell, photo: Camera } as const;

function relativeTime(iso: string): string {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  if (days <= 0) return "Aujourd'hui";
  if (days === 1) return "Hier";
  if (days < 7) return `Il y a ${days} jours`;
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return `Il y a ${weeks} semaine${weeks > 1 ? "s" : ""}`;
  return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" }).format(new Date(iso));
}

export const dynamic = "force-dynamic";

// Boîte de réception coach unique (item 8 du chantier 50 idées) : bilans,
// corrections technique et photos de suivi qui attendent une réponse,
// regroupés en une seule vue triée par ancienneté — avant, il fallait
// ouvrir chaque fiche client une par une pour savoir ce qui traînait.
export default async function CoachInboxPage() {
  const t = await getT();
  const user = await getUser();
  if (!user) redirect("/");

  const profile = await getProfile(user.id);
  if (profile?.role === "client") redirect("/dashboard/client");

  const items = await getCoachInbox(user.id);

  return (
    <div className="page-transition ep-page-medium" style={{ padding: "16px 16px 96px" }}>
      <BackLink fallback="/dashboard/coach/clients" />
      <h1 className="ep-page-title" style={{ margin: "6px 0 14px" }}>{t("À faire")}</h1>
      <div className="ep-group">
        {items.map((item) => {
          const Icon = TYPE_ICON[item.type];
          return (
            <Link key={`${item.type}-${item.id}`} href={item.href} className="ep-group-row">
              <Icon size={20} strokeWidth={1.8} className="ep-group-icon" aria-hidden />
              <span className="ep-group-text"><strong>{item.clientName}</strong><small>{item.detail}</small></span>
              <span className="ep-group-side" style={{ fontSize: 14 }}>{relativeTime(item.createdAt)} <ChevronRight size={18} aria-hidden /></span>
            </Link>
          );
        })}
        {items.length === 0 && <p className="ep-group-empty">{t("Tu es à jour.")}</p>}
      </div>
    </div>
  );
}
