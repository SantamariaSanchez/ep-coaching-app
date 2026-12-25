import { NextResponse } from "next/server";
import { guideNumberTarget } from "@/lib/guide-number";

// La case « numéro du guide » (/bio, /ressources) : /g?numero=577 → /g/577,
// qui compte le clic et ouvre ce guide. Un simple formulaire, sans script :
// ça marche aussi dans le navigateur d'Instagram.
export function GET(req: Request) {
  const { origin, searchParams } = new URL(req.url);
  return NextResponse.redirect(`${origin}${guideNumberTarget(searchParams.get("numero"), searchParams.get("src"))}`, 307);
}
