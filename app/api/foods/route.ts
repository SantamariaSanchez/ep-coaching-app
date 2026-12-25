import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth-guards";
import { getAllFoods } from "@/utils/nutrition";

// La base d'aliments, demandée une fois par l'appareil puis revalidée : si rien
// n'a changé, la réponse est vide (304). Avant, 700 Ko partaient avec la page
// diète à chaque ouverture.
export async function GET(req: Request) {
  const guard = await requireAuth();
  if (!guard.ok) return NextResponse.json([], { status: 403 });
  const body = JSON.stringify(await getAllFoods());
  const etag = `W/"${createHash("sha1").update(body).digest("base64url")}"`;
  const headers = { ETag: etag, "Cache-Control": "private, no-cache" };
  if (req.headers.get("if-none-match") === etag) return new NextResponse(null, { status: 304, headers });
  return new NextResponse(body, { headers: { ...headers, "Content-Type": "application/json; charset=utf-8" } });
}
