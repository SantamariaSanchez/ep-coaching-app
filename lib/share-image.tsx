import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { SHARE_IMAGE } from "@/lib/share-card";

// L'image d'un lien envoyé en message : le satin du site et le titre de la page,
// pour qu'elle retrouve ce qu'elle a demandé avant d'ouvrir.
const font = readFile(join(process.cwd(), "assets/inter-semibold.ttf"));
const satin = readFile(join(process.cwd(), "assets/partage-guide.jpg"), "base64");

export async function shareImage(main: string, more = "") {
  const { width, height } = SHARE_IMAGE;
  return new ImageResponse(
    (
      <div style={{ display: "flex", width, height, position: "relative", fontFamily: "Inter", color: "#2c0e1a" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`data:image/jpeg;base64,${await satin}`} alt="" width={width} height={height} style={{ position: "absolute", top: 0, left: 0 }} />
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "flex-end", width: "100%", padding: "0 180px 64px 64px" }}>
          <div style={{ display: "flex", fontSize: main.length > 60 ? 62 : 76, lineHeight: 1.08, letterSpacing: "-0.03em", textWrap: "balance" }}>{main}</div>
          {more && <div style={{ display: "flex", marginTop: 22, fontSize: 34, lineHeight: 1.25, color: "#5d2f42" }}>{more.charAt(0).toUpperCase() + more.slice(1)}</div>}
        </div>
      </div>
    ),
    {
      width,
      height,
      fonts: [{ name: "Inter", data: await font, weight: 600, style: "normal" }],
      headers: { "Cache-Control": "public, max-age=86400, s-maxage=604800, stale-while-revalidate=604800" },
    },
  );
}
