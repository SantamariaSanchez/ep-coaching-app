"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { useEffect, useMemo, useState } from "react";
import { Clock3, Loader2, Repeat, Search } from "lucide-react";
import Sheet from "@/components/ui/Sheet";
import { todayInParis } from "@/lib/dates";
import { fuzzyMatchAny } from "@/lib/fuzzy-search";
import { FIXED_SWAP_PLACES, SWAP_PLACE_STORAGE_KEY, parseSwapPlace, type SwapPlace } from "@/lib/swap-place";

// Le lieu choisi ne vaut que pour la journée : demain, on repart de la salle habituelle.
function readSavedPlace(): SwapPlace {
  try {
    const raw = window.localStorage.getItem(SWAP_PLACE_STORAGE_KEY);
    if (!raw) return "habituelle";
    const saved = JSON.parse(raw) as { day?: string; place?: string };
    return saved.day === todayInParis() ? parseSwapPlace(saved.place) : "habituelle";
  } catch {
    return "habituelle";
  }
}

function savePlace(place: SwapPlace) {
  try {
    window.localStorage.setItem(SWAP_PLACE_STORAGE_KEY, JSON.stringify({ day: todayInParis(), place }));
  } catch {
    // Stockage bloqué : le choix vaut seulement pour cette fenêtre.
  }
}

// Au début, le plus dur c'est de parler à la personne sur la machine. La phrase
// à dire s'affiche les 3 premières fois, puis on ne la revoit plus.
const ASK_KEY = "ep-machine-prise-vue";
const ASK_TIMES = 3;
function askSeen(): number {
  try {
    return Number(window.localStorage.getItem(ASK_KEY)) || 0;
  } catch {
    return ASK_TIMES;
  }
}

// « Machine prise » / « Changer d'exercice » (retour direct du fondateur
// 2026-10-14 : « si j'ai une machine où il y a quelqu'un, le logbook
// s'adapte », « si je veux switch les exos je peux et ça reste »). Deux
// sorties : passer à la suite et revenir plus tard, ou un remplaçant du même
// groupe musculaire tiré de la bibliothèque d'exercices.

interface Alternative {
  name: string;
  muscle_group: string;
  muscle_subgroup: string | null;
  equipment: string | null;
}

export default function SwapSheet({
  mode,
  exerciseName,
  muscleGroup,
  muscleSubgroup,
  doneSets,
  canDefer,
  excludeNames,
  onDefer,
  onPick,
  onClose,
}: {
  mode: "busy" | "replace";
  exerciseName: string;
  muscleGroup: string | null;
  muscleSubgroup: string | null;
  /** Séries déjà faites : le remplaçant ne prend que les séries restantes. */
  doneSets: number;
  canDefer: boolean;
  excludeNames: string[];
  onDefer: () => void;
  onPick: (alt: { name: string; muscleGroup: string | null; muscleSubgroup: string | null }) => void;
  onClose: () => void;
}) {
  const t = useT();
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [alternatives, setAlternatives] = useState<Alternative[]>([]);
  const [query, setQuery] = useState("");
  // La fenêtre ne s'ouvre qu'après un geste en séance (jamais au rendu serveur) :
  // le lieu du jour peut être lu tout de suite.
  const [place, setPlace] = useState<SwapPlace>(() => (typeof window === "undefined" ? "habituelle" : readSavedPlace()));
  const [gyms, setGyms] = useState<{ id: string; name: string }[]>([]);
  const [seen] = useState(() => (typeof window === "undefined" || mode !== "busy" ? ASK_TIMES : askSeen()));

  useEffect(() => {
    if (seen >= ASK_TIMES) return;
    try {
      window.localStorage.setItem(ASK_KEY, String(seen + 1));
    } catch {
      // Stockage bloqué : la phrase reste cachée la prochaine fois.
    }
  }, [seen]);

  function choosePlace(next: SwapPlace) {
    if (next === place) return;
    setLoading(true);
    setFailed(false);
    setPlace(next);
    savePlace(next);
  }

  useEffect(() => {
    const params = new URLSearchParams({ name: exerciseName });
    if (place !== "habituelle") params.set("place", place);
    if (muscleGroup) params.set("muscle", muscleGroup);
    if (muscleSubgroup) params.set("subgroup", muscleSubgroup);
    for (const n of excludeNames) params.append("exclude", n);
    let cancelled = false;
    fetch(`/api/exercise-library/alternatives?${params.toString()}`)
      .then((r) => {
        if (!r.ok) throw new Error(String(r.status));
        return r.json();
      })
      .then((data: { alternatives?: Alternative[]; gyms?: { id: string; name: string }[] }) => {
        if (cancelled) return;
        setAlternatives(data.alternatives ?? []);
        setGyms(data.gyms ?? []);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // excludeNames est recalculé à chaque rendu du parent : seul l'exercice compte.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exerciseName, muscleGroup, muscleSubgroup, place]);

  const places: { key: SwapPlace; label: string }[] = [
    FIXED_SWAP_PLACES[0],
    // Une seule salle : c'est « Ma salle », inutile de l'écrire 2 fois.
    ...(gyms.length > 1 ? gyms : []).map((g) => ({ key: `gym:${g.id}` as SwapPlace, label: g.name })),
    ...FIXED_SWAP_PLACES.slice(1),
  ];
  const filtered = useMemo(() => {
    const q = query.trim();
    if (!q) return alternatives;
    return alternatives.filter((a) => fuzzyMatchAny([a.name, a.equipment, a.muscle_subgroup], q));
  }, [alternatives, query]);

  const typed = query.trim();
  const typedIsNew = typed.length >= 3 && !alternatives.some((a) => a.name.toLowerCase() === typed.toLowerCase());

  return (
    <Sheet
      label={t(mode === "busy" ? "Machine prise" : "Changer d'exercice")}
      onClose={onClose}
      top={<>
        <label className="ep-pick-search"><Search size={19} aria-hidden /><input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={`${t("Remplacer")} ${t(exerciseName)}`} aria-label={t("Chercher un exercice")} autoComplete="off" /></label>
        <div className="ep-chips" role="group" aria-label={t("Où tu t'entraînes aujourd'hui")}>
          {places.map((p) => <button key={p.key} type="button" aria-pressed={p.key === place} className="ep-chip" onClick={() => choosePlace(p.key)}>{t(p.label)}</button>)}
        </div>
      </>}
    >
      {seen < ASK_TIMES && !query && (
        <p className="ep-tile-sub" style={{ margin: "8px 0 14px" }}>{t("Tu peux demander « Il te reste combien de séries ? » Ça se demande tout le temps.")}</p>
      )}
      {mode === "busy" && canDefer && !query && (
        <button type="button" className="ep-said" style={{ display: "flex", alignItems: "center", gap: 14, width: "100%", margin: "6px 0 10px", border: 0, textAlign: "left", font: "inherit", fontSize: 16, cursor: "pointer" }} onClick={onDefer}>
          <Clock3 size={21} aria-hidden /><span>{t("Je le fais plus tard")}</span>
        </button>
      )}
      {loading ? (
        <p style={{ display: "grid", placeItems: "center", minHeight: 140 }}><Loader2 size={24} className="animate-spin" aria-label={t("Chargement")} /></p>
      ) : failed ? (
        <p className="ep-group-empty">{t("La liste ne charge pas. Écris le nom de l'exercice.")}</p>
      ) : (
        <ul className="ep-pick-list">
          {filtered.map((a) => (
            <li key={a.name}><button type="button" onClick={() => onPick({ name: a.name, muscleGroup: a.muscle_group, muscleSubgroup: a.muscle_subgroup })}><span>{t(a.name)}</span><i><Repeat size={16} aria-hidden /></i></button></li>
          ))}
        </ul>
      )}
      {typedIsNew && <ul className="ep-pick-list"><li><button type="button" onClick={() => onPick({ name: typed, muscleGroup, muscleSubgroup })}><span>« {typed} »</span><i><Repeat size={16} aria-hidden /></i></button></li></ul>}
      {doneSets > 0 && <p style={{ margin: "14px 0 0", fontSize: 14, color: "var(--ep-muted)" }}>{t("Tes séries déjà faites restent.")}</p>}
    </Sheet>
  );
}
