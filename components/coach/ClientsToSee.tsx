"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight, MessageCircle, User, Utensils } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { useHoldMenu } from "@/components/ui/useHoldMenu";
import type { TrafficLight } from "@/lib/client-traffic-light";

export interface ClientToSee { id: string; name: string; light?: TrafficLight; lines: string[] }

const TONE: Record<TrafficLight, string> = { rouge: "var(--ep-bad)", orange: "var(--ep-warn)", vert: "var(--ep-ok)" };
const initials = (n: string) => n.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();

export default function ClientsToSee({ sections }: { sections: { title: string; people: ClientToSee[] }[] }) {
  const t = useT();
  const router = useRouter();
  const [hold, menu] = useHoldMenu((c: ClientToSee) => ({
    title: c.name,
    actions: [
      { label: t("Ouvrir sa fiche"), icon: User, run: () => router.push(`/dashboard/coach/clients/${c.id}`) },
      { label: t("Lui écrire"), icon: MessageCircle, run: () => router.push(`/dashboard/coach/messages/${c.id}`) },
      { label: t("Voir ses repas"), icon: Utensils, run: () => router.push(`/dashboard/coach/clients/${c.id}/nutrition`) },
    ],
  }));

  const shown = sections.filter((s) => s.people.length > 0);
  if (shown.length === 0) return <div className="ep-empty"><strong>{t("Personne à relancer")}</strong></div>;

  return (
    <>
      {shown.map((s) => (
        <section key={s.title} className="ep-sec">
          <div className="ep-sec-head"><h2>{s.title}</h2><span>{s.people.length}</span></div>
          <div className="ep-group" data-pics>
            {s.people.map((c) => (
              <Link key={c.id} {...hold(c)} href={`/dashboard/coach/clients/${c.id}`} className="ep-group-row">
                <span className="ep-avatar" aria-hidden>
                  {initials(c.name)}
                  {c.light && c.light !== "vert" && <i className="ep-avatar-dot" style={{ background: TONE[c.light] }} />}
                </span>
                <span className="ep-group-text">
                  <strong>{c.name}</strong>
                  {c.lines.length > 0 && <small>{c.lines.slice(0, 2).map((l, i) => (i ? l.charAt(0).toLowerCase() + l.slice(1) : l)).join(", ")}</small>}
                </span>
                <ChevronRight size={18} className="ep-tile-chev" aria-hidden />
              </Link>
            ))}
          </div>
        </section>
      ))}
      {menu}
    </>
  );
}
