import type { Metadata } from "next";

// L'aperçu d'un lien envoyé en message (WhatsApp, Instagram, SMS). Next ne
// fusionne pas openGraph champ par champ : une page qui ne redonne que son titre
// perd l'image du layout, et le lien s'affiche tout gris (vu le 25/12/2026 sur
// l'accueil, le diagnostic et les 1 000 guides). Toute page publique passe par ici.

export const SHARE_IMAGE = { url: "/og-image.jpg", width: 1200, height: 630, alt: "EP Coaching" };

type Card = { url: string; title: string; description: string; type?: "website" | "article" | "profile"; image?: typeof SHARE_IMAGE };

export function shareCard({ url, title, description, type = "website", image = SHARE_IMAGE }: Card): Pick<Metadata, "openGraph" | "twitter"> {
  return {
    openGraph: { type, url, title, description, siteName: "EP Coaching", locale: "fr_FR", images: [image] },
    twitter: { card: "summary_large_image", title, description, images: [image.url] },
  };
}

/** L'image d'une réponse porte sa question (app/reponses/[slug]/partage/route.tsx). */
export const answerShareImage = (slug: string, title: string) => ({ ...SHARE_IMAGE, url: `/reponses/${slug}/partage`, alt: title });

/** L'image d'un guide porte son titre (app/ressources/[slug]/partage/route.tsx). */
export const guideShareImage = (slug: string, title: string, lien: string) => ({ ...SHARE_IMAGE, url: `/ressources/${slug}/partage?lien=${lien}`, alt: title });
