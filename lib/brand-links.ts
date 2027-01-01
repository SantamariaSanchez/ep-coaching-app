// Liens sociaux de la marque EP Coaching (pas un compte par coach, la
// vitrine globale). Utilisé par /bio (lien en bio Insta/TikTok) et par le
// générateur de contenu (lib/social-content.ts) pour signer les visuels.
//
// Instagram et Threads : compte @santamariasanchezep_ depuis le 2026-10-13
// (retour direct : « grande nouvelle, on a re Instagram, c'est
// santamariasanchezep_, donc re Threads »). Threads reprend toujours
// l'identifiant Instagram.
/** Les 2 seuls liens d'un contenu publié, partout : ce site ou son Instagram (Emmanuel, 01/01/2027). */
export const SITE_URL = "https://coachingep.com";

export const INSTAGRAM_HANDLE = "santamariasanchezep_";
export const INSTAGRAM_URL = `https://www.instagram.com/${INSTAGRAM_HANDLE}/`;
export const THREADS_URL = `https://www.threads.com/@${INSTAGRAM_HANDLE}`;

export const BRAND_SOCIALS = {
  instagram: {
    handle: `@${INSTAGRAM_HANDLE}`,
    url: INSTAGRAM_URL,
  },
  threads: {
    handle: `@${INSTAGRAM_HANDLE}`,
    url: THREADS_URL,
  },
  tiktok: {
    handle: "@santamariasanchez_",
    url: "https://www.tiktok.com/@santamariasanchez_",
  },
  // Format wa.me : numéro complet, sans le "+" ni espaces (ex "33612345678"
  // pour un numéro français). Retour direct 2026-08-16 : contact humain
  // réel plutôt qu'un compte Instagram qui n'est pas le sien. Numéro
  // fourni le 2026-08-17, remplacé le 2026-12-15 par le nouveau numéro
  // (06 72 46 90 85 → 33672469085 au format wa.me).
  whatsapp: {
    url: "https://wa.me/33672469085",
  },
} as const;

// Comptes personnels d'Emmanuel Santamaria Sanchéz, réels et confirmés (contrairement
// aux placeholders @ep.coaching ci-dessus) — utilisés dans les données
// structurées (schema.org `sameAs`) sur app/page.tsx ET app/coachs/page.tsx.
// Centralisé ici (retour direct 2026-09-17 : "quand on cherche mon nom sur
// Google/l'IA, il faut qu'on ressorte") pour que ces deux pages ne dérivent
// jamais l'une de l'autre au fil des modifications futures.
export const YOUTUBE_URL = "https://www.youtube.com/@santamaria_sanchez";

/** Pages de l'entreprise (identifiants lus dans les comptes connectés le 25/12/2026). */
export const COMPANY_PAGES = ["https://www.linkedin.com/company/146645699/", "https://www.facebook.com/1300029156523458"] as const;

export const SANTAMARIA_SOCIALS = [
  INSTAGRAM_URL,
  THREADS_URL,
  "https://www.tiktok.com/@santamariasanchez_",
  YOUTUBE_URL,
] as const;
