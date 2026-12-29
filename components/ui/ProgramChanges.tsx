"use client";

// Le coach a touché au programme : ce qui a bougé, en une carte, jusqu'à
// « Compris ». Un programme refait de zéro se lit en entier, pas en liste.

import { useEffect, useMemo, useSyncExternalStore } from "react";
import { useT } from "@/components/i18n/I18nProvider";
import { diffPrograms, isNewProgram, programSnapshot, type ProgramChange, type ProgramLine } from "@/lib/program-changes";
import type { ProgramWithDays } from "@/utils/programs";

/** « 3 × 10-12 » ne se coupe jamais en 2 lignes. */
const whole = (s: string) => s.replace(/ × /g, "\u00a0×\u00a0").replace(/-/g, "\u2011");

type Seen = { id: string; lines: ProgramLine[] };
const EVENT = "ep-program-seen";
const subscribe = (cb: () => void) => {
  window.addEventListener(EVENT, cb);
  return () => window.removeEventListener(EVENT, cb);
};
const read = (key: string) => {
  try { return localStorage.getItem(key); } catch { return null; }
};
const write = (key: string, seen: Seen) => {
  try { localStorage.setItem(key, JSON.stringify(seen)); } catch { return; }
  window.dispatchEvent(new Event(EVENT));
};
function parse(raw: string | null | undefined): Seen | null {
  try {
    const v = raw ? (JSON.parse(raw) as Seen) : null;
    return v && typeof v.id === "string" && Array.isArray(v.lines) ? v : null;
  } catch { return null; }
}

export default function ProgramChanges({ program }: { program: ProgramWithDays }) {
  const t = useT();
  const key = `ep-program-seen:${program.client_id}`;
  // undefined : pas encore lu (serveur). null : jamais vu sur cet appareil.
  const raw = useSyncExternalStore<string | null | undefined>(subscribe, () => read(key), () => undefined);
  const now = useMemo<Seen>(() => ({ id: program.id, lines: programSnapshot(program.days) }), [program]);
  const changes = useMemo(() => {
    const seen = parse(raw);
    if (!seen || seen.id === now.id || isNewProgram(seen.lines, now.lines)) return [];
    return diffPrograms(seen.lines, now.lines);
  }, [raw, now]);

  useEffect(() => {
    if (raw !== undefined && changes.length === 0 && parse(raw)?.id !== now.id) write(key, now);
  }, [raw, changes, now, key]);

  if (changes.length === 0) return null;
  const say = (c: ProgramChange) => {
    if (c.kind === "ajout") return `${t("nouveau")}${c.target ? `, ${whole(c.target)}` : ""}`;
    if (c.kind === "retrait") return t("retiré");
    if (c.kind === "jour") return t("passe dans {jour}", { jour: c.to });
    if (c.kind === "consigne") return t("nouvelle consigne");
    return `${whole(c.from) || t("libre")} ${t("devient")} ${whole(c.to) || t("libre")}`;
  };
  return (
    <section className="ep-tile mb-6" aria-label={t("Ton coach a modifié ton programme")}>
      <p className="ep-fit-title">{t("Ton coach a modifié ton programme")}</p>
      <ul className="mt-2 space-y-1.5 text-[15px] text-(--ep-ink)">
        {changes.slice(0, 6).map((c, i) => (
          <li key={i}><span className="font-semibold text-(--ep-strong)">{c.name}</span> : {say(c)}</li>
        ))}
        {changes.length > 6 && <li className="text-(--ep-muted)">{t("et")} {changes.length - 6} {t("de plus")}</li>}
      </ul>
      <button type="button" onClick={() => write(key, now)} className="ep-btn-secondary mt-4 self-start">{t("Compris")}</button>
    </section>
  );
}
