"use client";

import Select from "@/components/ui/Select";
import { useT } from "@/components/i18n/I18nProvider";
import { useMemo, useState } from "react";
import Link from "next/link";
import { Search, Mail, MessageCircle, Bell, CheckCircle2, Flame, MoonStar, Sparkles } from "lucide-react";
import type { CommunityMemberWithActivity } from "@/utils/auth";
import RankBadge from "@/components/ui/RankBadge";
import { fuzzyMatchAny } from "@/lib/fuzzy-search";

const inputCls =
  "w-full bg-(--ep-s2) border border-(--ep-line)/30 rounded-lg px-3 py-2 text-sm text-(--ep-strong) placeholder:text-(--ep-muted) focus:outline-none focus:border-(--ep-accent)/60 transition-colors";

function timeAgo(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const days = Math.floor(diffMs / (24 * 60 * 60 * 1000));
  if (days < 1) return "aujourd'hui";
  if (days === 1) return "hier";
  if (days < 30) return `il y a ${days} j`;
  const months = Math.floor(days / 30);
  return `il y a ${months} mois`;
}

function initials(name: string | null): string {
  return (name ?? "?")
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

type Filter = "all" | "new" | "active" | "dormant";
type Sort = "recent" | "active";

function MemberRow({
  member,
  onRelaunch,
}: {
  member: CommunityMemberWithActivity;
  onRelaunch: (id: string) => Promise<{ error?: string }>;
}) {
  const t = useT();
  const [relaunching, setRelaunching] = useState(false);
  const [relaunched, setRelaunched] = useState(false);
  const { activity } = member;
  const isActive = activity.points > 0 || activity.sessionCount > 0 || activity.postCount > 0;

  return (
    <div className="flex items-center gap-3 bg-(--ep-s1) border border-(--ep-line)/20 rounded-xl px-4 py-3.5">
      <Link href={`/dashboard/coach/profile/${member.id}`} className="flex items-center gap-3 flex-1 min-w-0">
        {member.avatar_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={member.avatar_url} alt="" className="w-9 h-9 rounded-full object-cover flex-shrink-0" />
        ) : (
          <div className="w-9 h-9 rounded-full bg-(--ep-accent) flex items-center justify-center text-[11px] font-semibold text-(--ep-on-accent) flex-shrink-0">
            {initials(member.full_name)}
          </div>
        )}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <p className="text-sm font-semibold text-(--ep-strong) truncate">{member.full_name}</p>
            {member.memberKind && (
              <span className={`text-[11px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded-full border ${member.memberKind === "coach" ? "bg-(--ep-violet)/10 border-(--ep-violet)/30 text-(--ep-violet)" : member.memberKind === "client" ? "bg-(--ep-ink)/12 border-(--ep-ink)/30 text-(--ep-strong)" : "bg-(--ep-s2) border-(--ep-line)/25 text-(--ep-muted)"}`}>
                {member.memberKind === "coach" ? t("Coach") : member.memberKind === "client" ? t("Client suivi") : t("Membre gratuit")}
              </span>
            )}
            {member.internalKind && (
              <span className="text-[11px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded-full border border-(--ep-line)/25 text-(--ep-muted)">
                {member.internalKind === "demo" ? t("Compte démo") : t("Compte test")}
              </span>
            )}
            <RankBadge points={activity.points} />
            {activity.isNew ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-(--ep-gold)/10 border border-(--ep-gold)/30 text-(--ep-gold)">
                <Sparkles size={9} />{" "}{t("Nouveau, à accueillir")}
              </span>
            ) : activity.neverReturned ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-(--ep-s2) border border-(--ep-line)/25 text-(--ep-muted)">
                <MoonStar size={9} />{" "}{t("Jamais revenu")}
              </span>
            ) : isActive ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-green-500/10 border border-green-500/25 text-green-300">
                <Flame size={9} />{" "}{t("Actif")}
              </span>
            ) : null}
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-(--ep-muted) mt-0.5">
            <Mail size={10} />
            <span className="truncate">{member.email}</span>
            {member.coachName && member.memberKind !== "coach" && <span className="truncate">· {t("coach")} {member.coachName}</span>}
          </div>
          <p className="text-[11px] text-(--ep-muted) mt-0.5">
            {activity.sessionCount > 0
              ? `${activity.sessionCount} séance${activity.sessionCount > 1 ? "s" : ""} · dernière ${timeAgo(activity.lastSessionAt!)}`
              : t("Aucune séance loguée")}
            {activity.postCount > 0 && ` · ${activity.postCount} post${activity.postCount > 1 ? "s" : ""} communauté`}
          </p>
          <div className="flex flex-wrap gap-1 mt-1.5">
            {member.goal && (
              <span className="text-[11px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-(--ep-line)/15 text-(--ep-muted) border border-(--ep-line)/20">
                {member.goal}
              </span>
            )}
            {member.level && (
              <span className="text-[11px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-(--ep-line)/15 text-(--ep-muted) border border-(--ep-line)/20">
                {member.level}
              </span>
            )}
          </div>
        </div>
      </Link>
      <div className="flex flex-col items-end gap-1.5 flex-shrink-0">
        <Link
          href={`/dashboard/coach/messages/${member.id}`}
          className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) hover:text-(--ep-ink)/70 transition-colors"
        >
          <MessageCircle size={12} />{" "}{t("Message")}
        </Link>
        {activity.neverReturned && (
          <button
            onClick={async () => {
              setRelaunching(true);
              // MASTERCLASS.md Axe B : marquait "Relancé" (bouton désactivé
              // définitivement) même si la relance échouait côté serveur —
              // sur échec, le bouton redevient cliquable pour réessayer.
              const result = await onRelaunch(member.id);
              setRelaunching(false);
              if (!result.error) setRelaunched(true);
            }}
            disabled={relaunching || relaunched}
            className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-widest text-amber-400 hover:text-amber-300 disabled:opacity-50 transition-colors"
          >
            {relaunched ? (
              <>
                <CheckCircle2 size={12} />{" "}{t("Relancé")}
              </>
            ) : (
              <>
                <Bell size={12} /> {relaunching ? "…" : t("Relancer")}
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );
}

export default function MembresView({
  members,
  relaunchMember,
  platformView = false,
}: {
  members: CommunityMemberWithActivity[];
  relaunchMember: (id: string) => Promise<{ error?: string }>;
  platformView?: boolean;
}) {
  const t = useT();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<Sort>("recent");

  const counts = useMemo(() => {
    let active = 0;
    let dormant = 0;
    let fresh = 0;
    // Les comptes démo et de test sont listés mais jamais comptés.
    const real = members.filter((m) => !m.internalKind);
    for (const m of real) {
      if (m.activity.isNew) fresh++;
      else if (m.activity.neverReturned) dormant++;
      else if (m.activity.points > 0 || m.activity.sessionCount > 0 || m.activity.postCount > 0) active++;
    }
    const byKind = { client: 0, membre: 0, coach: 0 };
    for (const m of real) if (m.memberKind) byKind[m.memberKind]++;
    return { all: real.length, active, dormant, fresh, byKind };
  }, [members]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    let list = members.filter((m) => {
      if (filter === "new") return m.activity.isNew;
      if (filter === "active") return !m.activity.neverReturned && (m.activity.points > 0 || m.activity.sessionCount > 0 || m.activity.postCount > 0);
      if (filter === "dormant") return m.activity.neverReturned;
      return true;
    });
    if (q) {
      list = list.filter(
        (m) => fuzzyMatchAny([m.full_name, m.email], q)
      );
    }
    if (sort === "active") {
      list = [...list].sort(
        (a, b) => b.activity.points + b.activity.sessionCount * 5 - (a.activity.points + a.activity.sessionCount * 5)
      );
    }
    return list;
  }, [members, search, filter, sort]);

  async function handleRelaunch(id: string) {
    return relaunchMember(id);
  }

  if (members.length === 0) {
    return (
      <div className="bg-(--ep-s1) border border-dashed border-(--ep-line)/25 rounded-xl py-12 px-6 text-center">
        <p className="text-sm text-(--ep-muted) font-semibold mb-1.5">{t("Aucun membre pour l'instant")}</p>
        {/* Item 40 : la précédente version s'arrêtait à "Aucun membre pour
            l'instant", sans dire d'où ils viennent ni ce que ça implique. */}
        <p className="text-xs text-(--ep-muted) max-w-sm mx-auto leading-relaxed">
          {t("Les membres s'inscrivent eux-mêmes depuis l'appli (accès gratuit aux outils, sans coaching). Ils apparaîtront ici dès leur inscription.")}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-[11px] text-(--ep-muted)">
        {platformView
          ? `${counts.all} inscrit${counts.all > 1 ? "s" : ""} · ${counts.byKind.client} client${counts.byKind.client > 1 ? "s" : ""} suivi${counts.byKind.client > 1 ? "s" : ""} · ${counts.byKind.membre} membre${counts.byKind.membre > 1 ? "s" : ""} gratuit${counts.byKind.membre > 1 ? "s" : ""} · ${counts.byKind.coach} coach${counts.byKind.coach > 1 ? "s" : ""}`
          : <>{counts.all}{" "}{t("membre")}{counts.all > 1 ? "s" : ""}{" "}{t("gratuit")}{counts.all > 1 ? "s" : ""}</>}
        {counts.fresh > 0 && ` · ${counts.fresh} nouveau${counts.fresh > 1 ? "x" : ""}`}
        {counts.active > 0 && ` · ${counts.active} actif${counts.active > 1 ? "s" : ""}`}
        {counts.dormant > 0 && ` · ${counts.dormant} jamais revenu${counts.dormant > 1 ? "s" : ""}`}
      </p>

      {/* Fenêtre de découverte (3 jours) : le moment où un message personnel
          a le plus de chances de transformer une inscription en vraie
          première action, avant que la relance automatique ne prenne le
          relais (2026-09-08). Mis en avant séparément de "Jamais revenus",
          qui ne se déclenche qu'après cette fenêtre. */}
      {counts.fresh > 0 && filter === "all" && (
        <button
          onClick={() => setFilter("new")}
          className="w-full flex items-center gap-2.5 bg-(--ep-gold)/8 border border-(--ep-gold)/25 rounded-xl px-4 py-3 text-left"
        >
          <Sparkles size={14} className="text-(--ep-gold) flex-shrink-0" />
          <span className="flex-1 text-[12px] text-(--ep-ink)/70">
            <strong className="text-(--ep-gold)">{counts.fresh}{" "}{t("nouveau")}{counts.fresh > 1 ? "x" : ""}</strong>
            {" "}{t("membre")}{counts.fresh > 1 ? "s" : ""}{" "}{t("inscrit")}{counts.fresh > 1 ? "s" : ""}{" "}{t("ces 3 derniers jours, encore rien fait, le meilleur moment pour un message perso.")}
          </span>
        </button>
      )}

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-(--ep-muted)" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("Rechercher un membre…")} aria-label={t("Rechercher un membre…")}
            className={`${inputCls} pl-9`}
          />
        </div>
        <Select value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label={t("Trier par")} className={`${inputCls} sm:w-48`}>
          <option value="recent">{t("Plus récents")}</option>
          <option value="active">{t("Plus actifs")}</option>
        </Select>
      </div>

      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {([
          ["all", `Tous (${counts.all})`],
          ["new", `Nouveaux (${counts.fresh})`],
          ["active", `Actifs (${counts.active})`],
          ["dormant", `Jamais revenus (${counts.dormant})`],
        ] as [Filter, string][]).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setFilter(key)}
            className={`flex-shrink-0 px-3 py-1.5 rounded-full border text-[11px] font-semibold uppercase tracking-widest transition-colors ${
              filter === key ? "bg-(--ep-ink)/12 border-(--ep-ink)/30 text-(--ep-strong)" : "border-(--ep-line)/25 text-(--ep-muted)"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="space-y-2">
        {filtered.map((m) => (
          <MemberRow key={m.id} member={m} onRelaunch={handleRelaunch} />
        ))}
        {filtered.length === 0 && (
          <p className="text-xs text-(--ep-muted) italic text-center py-10">{t("Aucun membre ne correspond à ta recherche.")}</p>
        )}
      </div>
    </div>
  );
}
