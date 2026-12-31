"use client";

import { useState } from "react";
import { useT } from "@/components/i18n/I18nProvider";
import Pic from "@/components/ui/Pic";
import Sheet from "@/components/ui/Sheet";
import { SURPRISES } from "@/lib/surprises";

/** Dans le profil, seulement quand on en a trouvé une : le reste se mérite, avec un indice. */
export default function SurprisesRow({ found }: { found: string[] }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const mine = SURPRISES.filter((s) => found.includes(s.id)).length;
  if (!mine) return null;
  return (
    <>
      <button type="button" className="ep-group-row" onClick={() => setOpen(true)}>
        <Pic name="cadeau" size={44} />
        <span className="ep-group-text"><strong>{t("Surprises")}</strong></span>
        <span className="ep-group-side">{mine}/{SURPRISES.length}</span>
      </button>
      {open && (
        <Sheet label={t("Surprises")} onClose={() => setOpen(false)}>
          <h2 className="ep-sheet-title ep-hold-title">{t("Surprises")}</h2>
          <ul className="ep-group" data-inset data-pics style={{ listStyle: "none", margin: "16px 0 0", padding: 0 }}>
            {SURPRISES.map((s) => {
              const got = found.includes(s.id);
              return (
                <li key={s.id} className="ep-group-row" data-hidden-prize={got ? undefined : ""}>
                  <Pic name={got ? s.pic : "cadeau"} size={44} />
                  <span className="ep-group-text">{got ? <strong>{t(s.label)}</strong> : <small>{t(s.hint)}</small>}</span>
                  <span className="ep-group-side">{got ? `+${s.points}` : "?"}</span>
                </li>
              );
            })}
          </ul>
        </Sheet>
      )}
    </>
  );
}
