"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ClipboardList, MessageCircle, Search } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { useHoldMenu } from "@/components/ui/useHoldMenu";
import type { RoleBadge as RoleBadgeLabel } from "@/utils/auth-client";
import { fuzzyMatchAny } from "@/lib/fuzzy-search";
import { frNumber } from "@/lib/fr-number";

export interface ConversationRow {
  id: string;
  fullName: string | null;
  badge: RoleBadgeLabel;
  lastContent: string | null;
  lastTime: string | null;
  unread: number;
}

type FilterKey = "all" | "unread" | "silent";

// Jamais échangé : pas d'horodatage. Une photo n'a pas de texte, mais compte.
const isSilent = (r: ConversationRow) => r.lastTime == null;
const initials = (name: string | null) => (name ?? "?").split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2);

export default function CoachConversationsList({ rows }: { rows: ConversationRow[] }) {
  const t = useT();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FilterKey>("all");

  const filters: { key: FilterKey; label: string; count: number }[] = [
    { key: "all", label: "Tous", count: rows.length },
    { key: "unread", label: "Non lus", count: rows.filter((r) => r.unread > 0).length },
    { key: "silent", label: "Jamais échangé", count: rows.filter(isSilent).length },
  ];
  const visible = useMemo(
    () => rows.filter((r) => fuzzyMatchAny([r.fullName], query) && (filter === "unread" ? r.unread > 0 : filter === "silent" ? isSilent(r) : true)),
    [rows, query, filter]
  );
  const open = (id: string) => `/dashboard/coach/messages/${id}`;
  const [hold, menu] = useHoldMenu<ConversationRow>((r) => ({
    title: r.fullName ?? t("Membre"),
    actions: [
      { label: "Écrire", icon: MessageCircle, run: () => router.push(open(r.id)) },
      { label: "Voir sa fiche", icon: ClipboardList, run: () => router.push(`/dashboard/coach/clients/${r.id}`) },
    ],
  }));

  return (
    <>
      {/* Quelques conversations tiennent à l'écran : rien à chercher. */}
      {rows.length > 4 && (
        <>
          <label className="ep-searchbar">
            <Search size={19} aria-hidden />
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("Chercher")} aria-label={t("Chercher un membre")} autoComplete="off" />
          </label>
          <div className="ep-chips" style={{ marginTop: 12 }}>
            {filters.filter((f) => f.key === "all" || f.count > 0).map((f) => (
              <button key={f.key} type="button" className="ep-chip" aria-pressed={filter === f.key} onClick={() => setFilter(f.key)}>
                {t(f.label)} <span style={{ opacity: 0.55 }}>{frNumber(f.count)}</span>
              </button>
            ))}
          </div>
        </>
      )}

      <div className="ep-group ep-convs" style={{ marginTop: rows.length > 4 ? 10 : 0 }}>
        {visible.map((r) => (
          <Link key={r.id} href={open(r.id)} className="ep-group-row" data-unread={r.unread > 0 || undefined} {...hold(r)}>
            <span className="ep-avatar" aria-hidden>{initials(r.fullName)}</span>
            <span className="ep-group-text">
              <strong>{r.fullName ?? t("Membre")}</strong>
              <small>{isSilent(r) ? t("Aucun message") : r.lastContent}</small>
            </span>
            <span className="ep-conv-side">
              {r.lastTime && <time>{r.lastTime}</time>}
              {r.unread > 0 && <b aria-label={`${r.unread} ${t("non lus")}`}>{r.unread > 9 ? "9+" : r.unread}</b>}
            </span>
          </Link>
        ))}
        {visible.length === 0 && <p className="ep-group-empty">{t("Personne ici.")}</p>}
      </div>
      {menu}
    </>
  );
}
