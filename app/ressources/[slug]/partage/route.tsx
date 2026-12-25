import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { getLeadMagnet } from "@/lib/lead-magnets";
import { verifyInvite } from "@/lib/guide-access";
import { SHARE_IMAGE } from "@/lib/share-card";

// L'image qui s'affiche quand on envoie le lien d'un guide en message : le satin
// du site et le titre du guide, pour qu'elle retrouve ce qu'elle a demandé.
const font = readFile(join(process.cwd(), "assets/inter-semibold.ttf"));
const satin = readFile(join(process.cwd(), "assets/partage-guide.jpg"), "base64");

export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  // Le titre d'un guide ne se voit qu'avec le lien envoyé en DM.
  if (!verifyInvite(slug, new URL(req.url).searchParams.get("lien"))) return new Response(null, { status: 404 });
  const magnet = await getLeadMagnet(slug);
  if (!magnet) return new Response(null, { status: 404 });
  // « Sujet : la promesse » ou « Sujet (la promesse) » : le sujet en grand, la suite en petit.
  const parts = magnet.title.match(/^(.+?)(?: : (.+)| \((.+)\))?$/);
  const main = parts?.[1] ?? magnet.title;
  const more = parts?.[2] ?? parts?.[3] ?? "";
  const { width, height } = SHARE_IMAGE;
  return new ImageResponse(
    (
      <div style={{ display: "flex", width, height, position: "relative", fontFamily: "Inter", color: "#2c0e1a" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`data:image/jpeg;base64,${await satin}`} alt="" width={width} height={height} style={{ position: "absolute", top: 0, left: 0 }} />
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "flex-end", width: "100%", padding: "0 180px 64px 64px" }}>
          <div style={{ display: "flex", fontSize: main.length > 60 ? 62 : 76, lineHeight: 1.08, letterSpacing: "-0.03em" }}>{main}</div>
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
