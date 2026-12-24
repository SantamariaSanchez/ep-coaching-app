"use client";

import { useT } from "@/components/i18n/I18nProvider";
import Link from "next/link";
import type { ProgramWithDays } from "@/utils/programs";
import { accessoriesForSession, ALWAYS_ACCESSORIES } from "@/lib/session-accessories";
import { estimateMinutes } from "@/lib/program-week";
import { formatRest, unitShort } from "@/lib/program-sheet";

/** Le programme de la cliente en lecture, une séance par bloc. */
export default function ClientProgramView({ clientId, program, accessoriesByName, gyms = [] }: {
  clientId: string;
  program: ProgramWithDays | null;
  /** Bagage d'accessoires choisi par exercice (exercise_library.accessories). */
  accessoriesByName?: Record<string, string[]>;
  /** Salles de la cliente : la salle de chaque séance vient de program_days.gym_id. */
  gyms?: { id: string; name: string; city: string | null }[];
}) {
  const t = useT();
  const edit = `/dashboard/coach/clients/${clientId}/program/edit`;

  if (!program || program.days.length === 0) {
    return <div className="ep-empty"><strong>{t("Pas encore de programme")}</strong><Link href={edit} className="ep-btn-primary">{t("Le créer")}</Link></div>;
  }
  return (
    <div className="ep-stack">
      <div className="ep-sec-head" style={{ marginBottom: 0 }}>
        <h2>{program.objective || program.name}</h2>
        <Link href={edit}>{t("Modifier")}</Link>
      </div>
      <div className="ep-days-grid">
        {program.days.map((day) => {
          const bag = accessoriesForSession(day.exercises.map((ex) => ex.name), accessoriesByName)
            .filter((a) => !ALWAYS_ACCESSORIES.some((al) => al.accessory === a.accessory));
          const gym = day.gym_id ? gyms.find((g) => g.id === day.gym_id) : null;
          const minutes = estimateMinutes(day.exercises);
          const facts = [minutes != null ? `${minutes} min` : null, gym?.name, ...bag.map((a) => t(a.accessory).toLowerCase())].filter(Boolean);
          return (
            <section key={day.id} aria-label={day.day_label}>
              <div className="ep-sec-head"><h2 style={{ fontSize: 17 }}>{day.day_label}</h2><span>{facts.join(", ")}</span></div>
              <ul className="ep-group" data-plain>
                {day.exercises.map((ex) => (
                  <li key={ex.id} className="ep-group-row">
                    <span className="ep-group-text"><strong>{ex.name}</strong>{formatRest(ex.rest_seconds) && <small>{t("Repos")} {formatRest(ex.rest_seconds)}</small>}</span>
                    <span className="ep-group-side">{ex.sets && ex.reps ? `${ex.sets} × ${ex.reps} ${unitShort(ex.reps_unit)}` : ex.sets ? `${ex.sets} ${t("séries")}` : ex.reps ?? ""}</span>
                  </li>
                ))}
                {day.exercises.length === 0 && <li className="ep-group-row"><span className="ep-group-text"><small>{t("Aucun exercice")}</small></span></li>}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
