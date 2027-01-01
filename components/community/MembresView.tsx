"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowDownWideNarrow, Bell, MessageCircle, Search, User } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import { useHoldMenu } from "@/components/ui/useHoldMenu";
import Face from "@/components/ui/Face";
import Pic from "@/components/ui/Pic";
import type { CommunityMemberWithActivity } from "@/utils/auth";
import { fuzzyMatchAny } from "@/lib/fuzzy-search";
import { safeAction } from "@/lib/safe-action";
import { timeAgo } from "@/lib/time-ago";

type Filter = "all" | "new" | "active" | "dormant";
const isActive = ({ activity: a }: CommunityMemberWithActivity) => !a.neverReturned && (a.points > 0 || a.sessionCount > 0 || a.postCount > 0);
const TESTS: Record<Filter, (m: CommunityMemberWithActivity) => boolean> = {
  all: () => true,
  new: (m) => m.activity.isNew,
  active: isActive,
  dormant: (m) => m.activity.neverReturned,
};

/** Toutes les inscrites : on touche pour écrire, appui long pour le reste. */
export default function MembresView({ members, relaunchMember, platformView = false }: {
  members: CommunityMemberWithActivity[];
  relaunchMember: (id: string) => Promise<{ error?: string }>;
  platformView?: boolean;
}) {
  const t = useT();
  const toast = useToast();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [byActivity, setByActivity] = useState(false);

  // Les comptes démo et de test sont listés, jamais comptés.
  const real = useMemo(() => members.filter((m) => !m.internalKind), [members]);
  const count = (f: Filter) => real.filter(TESTS[f]).length;
  const shown = useMemo(() => {
    const list = members.filter((m) => TESTS[filter](m) && (!query.trim() || fuzzyMatchAny([m.full_name, m.email], query.toLowerCase().trim())));
    const score = (m: CommunityMemberWithActivity) => m.activity.points + m.activity.sessionCount * 5;
    return byActivity ? [...list].sort((a, b) => score(b) - score(a)) : list;
  }, [members, filter, query, byActivity]);

  async function relaunch(id: string) {
    const res = await safeAction(() => relaunchMember(id));
    toast(t(res.error ?? "Relance envoyée"), res.error ? { error: true } : undefined);
  }
  const [hold, menu] = useHoldMenu<CommunityMemberWithActivity>((m) => ({
    title: m.full_name ?? "Membre",
    actions: [
      { label: "Lui écrire", icon: MessageCircle, run: () => router.push(`/dashboard/coach/messages/${m.id}`) },
      { label: "Voir son profil", icon: User, run: () => router.push(`/dashboard/coach/profile/${m.id}`) },
      m.activity.neverReturned && { label: "Relancer", icon: Bell, run: () => void relaunch(m.id) },
    ],
  }));

  if (members.length === 0) {
    return <div className="ep-empty"><Pic name="personnes" size={104} bare /><strong>{t("Personne pour l'instant")}</strong><p style={{ margin: 0, color: "var(--ep-muted)" }}>{t("Chaque personne inscrite apparaît ici.")}</p></div>;
  }

  const kind = (m: CommunityMemberWithActivity) =>
    m.internalKind ? (m.internalKind === "demo" ? t("Compte démo") : t("Compte test"))
    : m.memberKind === "coach" ? t("Coach") : m.memberKind === "client" ? t("Coachée") : m.goal ?? "";
  const last = (m: CommunityMemberWithActivity) =>
    m.activity.isNew ? t("Nouvelle") : m.activity.neverReturned ? t("Jamais revenue") : m.activity.lastSessionAt ? timeAgo(m.activity.lastSessionAt) : "";

  return (
    <>
      {menu}
      <div className="ep-search-line">
        <label className="ep-searchbar">
          <Search size={20} strokeWidth={1.8} aria-hidden />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("Chercher")} aria-label={t("Chercher un membre")} />
        </label>
        <button type="button" className="ep-round-btn" data-on={byActivity || undefined} aria-pressed={byActivity} aria-label={t("Les plus actives d'abord")} onClick={() => setByActivity(!byActivity)}><ArrowDownWideNarrow size={21} aria-hidden /></button>
      </div>
      <div className="ep-chips" data-flush>
        {([["all", platformView ? "Toutes" : "Gratuites"], ["new", "Nouvelles"], ["active", "Actives"], ["dormant", "Jamais revenues"]] as [Filter, string][]).filter(([k]) => k === "all" || count(k) > 0).map(([k, l]) => (
          <button key={k} type="button" className="ep-chip" aria-pressed={filter === k} onClick={() => setFilter(k)}>{t(l)} <span style={{ opacity: 0.6 }}>{count(k)}</span></button>
        ))}
      </div>
      <div className="ep-group" style={{ marginTop: 14 }}>
        {shown.map((m) => (
          <button key={m.id} type="button" className="ep-group-row" {...hold(m)} onClick={() => router.push(`/dashboard/coach/messages/${m.id}`)}>
            <Face name={m.full_name} src={m.avatar_url} size={44} />
            <span className="ep-group-text"><strong>{m.full_name ?? m.email}</strong>{kind(m) && <small>{kind(m)}</small>}</span>
            <span className="ep-group-side">{last(m)}</span>
          </button>
        ))}
        {shown.length === 0 && <p className="ep-group-empty">{t("Personne ne correspond.")}</p>}
      </div>
    </>
  );
}
