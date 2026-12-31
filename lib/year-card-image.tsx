import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { APP_URL } from "@/lib/app-url";
import type { Translator } from "@/lib/i18n";
import { yearCardFacts, type YearCard } from "@/lib/year-card";

// « Mon année » au format story. Rien d'écrit dans les 250 px du haut ni les
// 340 px du bas : Instagram y pose son nom et sa barre de réponse.
const font = readFile(join(process.cwd(), "assets/inter-semibold.ttf"));
const satin = readFile(join(process.cwd(), "assets/partage-annee.jpg"), "base64");

/** « de 20 à 25 kg » ne se coupe pas en 2 lignes. */
const together = (s: string) => s.replace(/, [^,]+$/, (end) => `, ${end.slice(2).replaceAll(" ", "\u00a0")}`);

export const YEAR_IMAGE = { width: 1080, height: 1920 };

export async function yearCardImage(card: YearCard, t: Translator) {
  const facts = yearCardFacts(card, t);
  const size = facts.length > 3 ? 108 : 124;
  return new ImageResponse(
    (
      <div style={{ display: "flex", ...YEAR_IMAGE, position: "relative", fontFamily: "Inter", color: "#2c0e1a" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`data:image/jpeg;base64,${await satin}`} alt="" {...YEAR_IMAGE} style={{ position: "absolute", top: 0, left: 0 }} />
        <div style={{ display: "flex", flexDirection: "column", width: "100%", padding: "430px 80px 340px" }}>
          <div style={{ display: "flex", fontSize: 54, letterSpacing: "-0.02em" }}>{t("Mon année {y} à la salle").replace("{y}", String(card.year))}</div>
          <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", flexGrow: 1, gap: facts.length > 3 ? 44 : 54 }}>
            {facts.map((f) => (
              <div key={f.big + f.small} style={{ display: "flex", flexDirection: "column" }}>
                <div style={{ display: "flex", fontSize: size, lineHeight: 1, letterSpacing: "-0.045em" }}>{f.big}</div>
                <div style={{ display: "flex", marginTop: 12, fontSize: 46, lineHeight: 1.15, color: "#5d2f42" }}>{together(f.small)}</div>
              </div>
            ))}
          </div>
          <div style={{ display: "flex", fontSize: 38, color: "#5d2f42" }}>{new URL(APP_URL).host}</div>
        </div>
      </div>
    ),
    {
      ...YEAR_IMAGE,
      fonts: [{ name: "Inter", data: await font, weight: 600, style: "normal" }],
      headers: { "Cache-Control": "private, max-age=600" },
    },
  );
}
