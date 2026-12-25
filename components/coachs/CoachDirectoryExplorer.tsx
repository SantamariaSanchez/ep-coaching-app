"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { useMemo, useState } from "react";
import Link from "next/link";
import type { CoachDirectoryEntry } from "@/lib/coach-directory";
import { COACH_SPECIALIZATIONS } from "@/lib/coach-specializations";

// Page publique : jamais de coach IA ici (lib/coach-directory.ts). Les filtres
// n'arrivent qu'à partir de 5 coachs : avant, tout tient sur un écran.
const FILTER_FROM = 5;
/** Une liste de 18 spécialités ne dit plus rien : les 4 premières suffisent. */
const SHOWN_SPECIALTIES = 4;

export default function CoachDirectoryExplorer({ coaches }: { coaches: CoachDirectoryEntry[] }) {
  const t = useT();
  const [tag, setTag] = useState<string | null>(null);

  const usedTags = useMemo(() => {
    const set = new Set(coaches.flatMap((c) => c.specializations));
    return COACH_SPECIALIZATIONS.filter((s) => set.has(s));
  }, [coaches]);

  const shown = useMemo(() => {
    if (!tag) return coaches;
    return coaches.filter((c) => c.specializations.includes(tag) || (tag === "Généraliste" && c.specializations.length === 0));
  }, [coaches, tag]);

  return (
    <>
      {coaches.length >= FILTER_FROM && usedTags.length > 0 && (
        <div className="ep-chips" role="group" aria-label={t("Filtrer")}>
          <button type="button" className="ep-chip" aria-pressed={tag === null} onClick={() => setTag(null)}>{t("Tous")}</button>
          {usedTags.map((s) => <button key={s} type="button" className="ep-chip" aria-pressed={tag === s} onClick={() => setTag(s)}>{s}</button>)}
        </div>
      )}
      {shown.length === 0 && <p className="gd-note">{t("Aucun coach ne correspond à ce critère pour l'instant.")}</p>}
      {shown.map((c) => <CoachCard key={c.id} coach={c} />)}
    </>
  );
}

function CoachCard({ coach }: { coach: CoachDirectoryEntry }) {
  const t = useT();
  const name = coach.full_name ?? t("Coach");
  const first = name.split(" ")[0];
  return (
    <article className="gd-who">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {coach.avatar_url ? <img src={coach.avatar_url} alt={name} /> : <i aria-hidden>{first[0]}</i>}
      <h2>{name}</h2>
      {coach.bio && <p>{coach.bio}</p>}
      {coach.specializations.length > 0 && <p className="gd-note">{coach.specializations.slice(0, SHOWN_SPECIALTIES).join(", ")}</p>}
      {coach.accepting_new_clients
        ? <Link href={`/auth/client?coach=${coach.invite_code}`} className="ep-btn-primary">{t("Commencer avec")}{" "}{first}</Link>
        : <p className="gd-note">{t("Complet pour le moment, inscris-toi et rejoins sa liste d'attente depuis ton espace membre.")}</p>}
    </article>
  );
}
