import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { stripe } from "@/lib/stripe";
import { GUIDE_COOKIE, guideCookiePath, guideKey } from "@/lib/guide-access";
import { deliverPaidGuide } from "@/lib/guide-sale-server";
import { APP_URL } from "@/lib/app-url";

// Retour de Stripe après un paiement. Rien n'est cru sur parole : la session est
// relue chez Stripe, et le guide ne s'ouvre que si elle est payée.
export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("session") ?? "";
  if (!/^cs_[A-Za-z0-9_]{10,200}$/.test(id)) return NextResponse.redirect(`${APP_URL}/ressources`, 303);
  try {
    const done = await deliverPaidGuide(await stripe.checkout.sessions.retrieve(id));
    if (!done) return NextResponse.redirect(`${APP_URL}/ressources?paiement=attente`, 303);
    const key = guideKey(done.sale.slug);
    if (key) {
      (await cookies()).set(GUIDE_COOKIE, key, { path: guideCookiePath(done.sale.slug), httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", maxAge: 365 * 86_400 });
    }
    return NextResponse.redirect(`${APP_URL}/ressources/${encodeURIComponent(done.sale.slug)}?achat=${done.leadId}`, 303);
  } catch (e) {
    console.error("guide-paye:", e);
    return NextResponse.redirect(`${APP_URL}/ressources?paiement=attente`, 303);
  }
}
