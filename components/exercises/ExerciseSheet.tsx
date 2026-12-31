"use client";

import { ExternalLink } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import EmbeddedVideo from "@/components/ui/EmbeddedVideo";
import Pic from "@/components/ui/Pic";
import Sheet from "@/components/ui/Sheet";
import { TRAINING_RULES } from "@/lib/coaching-knowledge";
import { movementOf } from "@/lib/exercise-catalogue";
import { CARDIO_GROUP, demoSearchUrl, standIns, type Best } from "@/lib/exercise-view";
import { musclePic } from "@/lib/pics";
import type { LibraryExercise } from "@/utils/exercise-library";

/** Un exercice : le geste, sa meilleure série, le repos, et quoi faire quand la machine est prise. */
export default function ExerciseSheet({ ex, list, best, onOpen, onClose }: {
  ex: LibraryExercise;
  /** Ce qui se fait là où elle s'entraîne. */
  list: LibraryExercise[];
  best: Best | undefined;
  onOpen: (ex: LibraryExercise) => void;
  onClose: () => void;
}) {
  const t = useT();
  const cardio = ex.muscle_group === CARDIO_GROUP;
  const rest = TRAINING_RULES.restSeconds[ex.category === "isolation" ? "isolation" : "compound"];
  const others = standIns(ex, list);
  const variants = movementOf(ex.name)?.variants ?? [];

  return (
    <Sheet label={t(ex.name)} onClose={onClose} footer={!ex.video_url && !cardio ? <a className="ep-btn-secondary w-full" href={demoSearchUrl(ex.name)} target="_blank" rel="noopener noreferrer">{t("Voir le geste en vidéo")}<ExternalLink size={17} aria-hidden /></a> : undefined}>
      {!ex.video_url && !ex.image_url && <Pic name={musclePic(ex.muscle_group)} size={96} bare />}
      <h2 className="ep-sheet-title" style={{ paddingRight: 52 }}>{t(ex.name)}</h2>
      <p className="ep-sheet-sub">{[cardio ? "Cardio" : ex.muscle_group, ex.muscle_subgroup, ex.equipment].filter(Boolean).map((x) => t(x!)).join(" · ")}</p>
      {ex.video_url ? <EmbeddedVideo url={ex.video_url} maxWidth={560} /> : ex.image_url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={ex.image_url} alt="" loading="lazy" style={{ marginTop: 14, width: "100%", borderRadius: 20 }} />
      )}
      {ex.instructions && <p style={{ margin: "16px 0 0", fontSize: 17, lineHeight: 1.5, color: "var(--ep-ink)" }}>{t(ex.instructions)}</p>}
      {!cardio && (
        <dl className="ep-facts" data-inset>
          {best && <div><dd>{String(best.kg).replace(".", ",")} kg{best.reps ? ` × ${best.reps}` : ""}</dd><dt>{t("Ta meilleure série")}</dt></div>}
          <div><dd>{rest.min / 60} {t("à")} {rest.max / 60} min</dd><dt>{t("Repos")}</dt></div>
        </dl>
      )}
      {variants.length > 0 && <><h3 className="ep-sheet-h">{t("Se fait aussi")}</h3><p style={{ margin: 0, fontSize: 16, lineHeight: 1.5, color: "var(--ep-muted)" }}>{variants.map((v) => t(v)).join(", ")}</p></>}
      {others.length > 0 && (
        <>
          <h3 className="ep-sheet-h">{t("Si la machine est prise")}</h3>
          <div className="ep-picks">
            {others.map((o) => <button key={o.id} type="button" onClick={() => onOpen(o)}>{t(o.name)}</button>)}
          </div>
        </>
      )}
    </Sheet>
  );
}
