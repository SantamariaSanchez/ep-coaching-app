import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth-guards";
import { enforceRateLimit, PRESETS } from "@/lib/rate-limit";
import { brandFoods } from "@/lib/open-food-facts";

// Produits de marque par leur nom (yaourt, barre protéinée, plat préparé) :
// base ouverte Open Food Facts, interrogée depuis le serveur et gardée un jour.
// Seul le texte cherché part chez eux, jamais qui cherche.

export async function GET(req: Request) {
  const guard = await requireAuth();
  if (!guard.ok) return NextResponse.json({ foods: [], error: true }, { status: 403 });
  const limited = await enforceRateLimit(`food-search:${guard.userId}`, PRESETS.expensiveRead.limit, PRESETS.expensiveRead.windowSeconds);
  if (limited) return limited;
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 80);
  if (q.length < 3) return NextResponse.json({ foods: [] });
  try {
    const url = `https://search.openfoodfacts.org/search?${new URLSearchParams({ q, langs: "fr", page_size: "30", fields: "code,product_name,brands,nutriments" })}`;
    const res = await fetch(url, { headers: { "User-Agent": "FoodDiary/1.0" }, next: { revalidate: 86400 }, signal: AbortSignal.timeout(6000) });
    if (!res.ok) return NextResponse.json({ foods: [], error: true });
    const json = await res.json();
    return NextResponse.json({ foods: brandFoods(json?.hits) });
  } catch {
    return NextResponse.json({ foods: [], error: true });
  }
}
