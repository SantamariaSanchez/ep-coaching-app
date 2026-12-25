import { COMPANY_PAGES, SANTAMARIA_SOCIALS } from "@/lib/brand-links";

// Identité publique d'EP Coaching pour les moteurs de recherche et les IA
// (2026-10-13). Avant, les seules pages qui disaient « Annecy » et qui
// présentaient l'entreprise étaient les CGU/CGV : Google les sortait en
// premier sur « EP Coaching Annecy » ou le nom du fondateur. Une seule
// source pour toutes les pages publiques, uniquement des faits vérifiés
// (mentions légales, page À propos du site).

export const SITE_URL = "https://ep-coaching.vercel.app";
export const SHOWCASE_URL = "https://santamariasanchez.github.io/EPCoaching/";

// Nom public : « Emmanuel Santamaria Sanchéz » (avec l'accent). Il est
// écrit 1 fois par page, comme une signature. L'entreprise est au nom d'Emmanuel
// Peccoux : « Emmanuel Peccoux EI » (la mention « EI » est obligatoire) est dans
// le pied de page et dans la fiche d'À propos, sa place normale. Retour
// d'Emmanuel (25/12/2026) : on doit le trouver avec les 2 noms, mais jamais de
// phrase qui explique qu'il a 2 noms, jamais son prénom répété.
// Faits publics (2026-11-16, demande d'Emmanuel : être trouvé sur son nom,
// « Emmanuel Peccoux » compris, et qu'on sache qu'il est colombien, vit à
// Annecy et part bientôt à Paris). Âge retiré le 15/12/2026 : la page Notion
// « Personal brand Emmanuel » interdit de le mentionner, nulle part.
export const FOUNDER = {
  name: "Emmanuel Santamaria Sanchéz",
  legalName: "Emmanuel Peccoux",
  alternateName: ["Emmanuel Santamaria Sanchez", "Emmanuel Santamaria", "Santamaria Sanchéz", "Santamaria Sanchez", "Emmanuel Peccoux", "Peccoux Emmanuel", "Manu Peccoux"],
  jobTitle: "Coach sportif en musculation et nutrition, fondateur d'EP Coaching",
  birthPlace: { city: "Girardota", region: "Antioquia", country: "Colombie", countryCode: "CO" },
  nextCity: "Paris",
  photo: "/landing/emmanuel-santamaria-sanchez.webp",
  linkedin: "https://fr.linkedin.com/in/emmanuelsantamariasanch%C3%A9z",
  bio: "Coach sportif né à Girardota (Colombie), basé à Annecy et bientôt à Paris. Il accompagne en ligne, pendant 6 mois, les femmes qui débutent la musculation.",
};

export const PLACE = {
  city: "Annecy",
  postalCode: "74600",
  region: "Haute-Savoie",
  country: "FR",
  // Communes voisines citées dans le texte des pages locales.
  around: ["Annecy-le-Vieux", "Seynod", "Cran-Gevrier", "Meythet", "Pringy", "Épagny Metz-Tessy", "Sevrier", "Rumilly", "Faverges"],
};

/** Fonctionnalités réelles de l'appli (texte des pages publiques et JSON-LD). */
export const APP_FEATURES = [
  "Programme de musculation sur mesure",
  "Plan nutrition et calcul des macros",
  "Bilans quotidiens et check-ins hebdomadaires",
  "Messagerie et appels avec le coach",
  "Logbook et records",
  "Suivi du poids, des photos et des mensurations",
  "Espace coach : suivi des clients, Studio de contenu, ventes et équipe",
];

const address = {
  "@type": "PostalAddress",
  addressLocality: PLACE.city,
  postalCode: PLACE.postalCode,
  addressRegion: PLACE.region,
  addressCountry: PLACE.country,
};

const founderNode = {
  "@type": "Person",
  "@id": `${SITE_URL}/a-propos#fondateur`,
  name: FOUNDER.name,
  alternateName: FOUNDER.alternateName,
  jobTitle: FOUNDER.jobTitle,
  description: FOUNDER.bio,
  url: `${SITE_URL}/a-propos`,
  image: `${SITE_URL}${FOUNDER.photo}`,
  homeLocation: { "@type": "Place", name: `${PLACE.city}, ${PLACE.region}`, address },
  birthPlace: {
    "@type": "Place",
    name: `${FOUNDER.birthPlace.city}, ${FOUNDER.birthPlace.region}, ${FOUNDER.birthPlace.country}`,
    address: { "@type": "PostalAddress", addressLocality: FOUNDER.birthPlace.city, addressRegion: FOUNDER.birthPlace.region, addressCountry: FOUNDER.birthPlace.countryCode },
  },
  nationality: { "@type": "Country", name: FOUNDER.birthPlace.country },
  knowsLanguage: ["fr", "es"],
  worksFor: { "@id": `${SITE_URL}/#entreprise` },
  knowsAbout: ["Musculation", "Bodybuilding", "Nutrition sportive", "Coaching en ligne", "Prise de masse", "Perte de gras"],
  // Le site vitrine décrit la même personne avec le même identifiant (@id).
  sameAs: [...SANTAMARIA_SOCIALS, FOUNDER.linkedin, `${SHOWCASE_URL}a-propos/`],
};

/** Graphe complet : entreprise locale, fondateur, site, appli. */
export function entityGraph(extra: object[] = []) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": ["Organization", "ProfessionalService"],
        "@id": `${SITE_URL}/#entreprise`,
        name: "EP Coaching",
        legalName: FOUNDER.legalName,
        alternateName: ["EP Coaching Annecy", "EP Coaching Emmanuel Peccoux", "EP Coaching Santamaria Sanchéz"],
        slogan: "Construis un corps qui te ressemble.",
        url: SITE_URL,
        logo: `${SITE_URL}/icon-512.png`,
        image: `${SITE_URL}/og-image.jpg`,
        description:
          "EP Coaching, l'entreprise de coaching sportif d'Emmanuel Santamaria Sanchéz, basée à Annecy : coaching en ligne de 6 mois pour les femmes qui débutent la musculation, et l'appli EP Coaching.",
        address,
        areaServed: [
          { "@type": "City", name: "Annecy" },
          { "@type": "City", name: "Paris" },
          { "@type": "AdministrativeArea", name: "Haute-Savoie" },
          { "@type": "Country", name: "France" },
        ],
        founder: { "@id": founderNode["@id"] },
        sameAs: [...SANTAMARIA_SOCIALS, ...COMPANY_PAGES, SHOWCASE_URL],
        knowsAbout: founderNode.knowsAbout,
      },
      founderNode,
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#site`,
        name: "EP Coaching",
        url: SITE_URL,
        inLanguage: "fr-FR",
        publisher: { "@id": `${SITE_URL}/#entreprise` },
      },
      {
        "@type": "SoftwareApplication",
        "@id": `${SITE_URL}/#appli`,
        name: "EP Coaching",
        applicationCategory: "HealthApplication",
        applicationSubCategory: "Coaching sportif, musculation et nutrition",
        operatingSystem: "Web, iOS, Android",
        url: SITE_URL,
        inLanguage: "fr-FR",
        description:
          "Appli de coaching sportif : programme de musculation, plan nutrition, bilans, messagerie avec le coach et suivi des progrès.",
        featureList: APP_FEATURES,
        // Site public = coaching B2C (décision Notion 15/12/2026) : les
        // formules pour coachs ne sont plus annoncées ici, seul l'accès
        // gratuit pour commencer.
        offers: [
          { "@type": "Offer", name: "Accès gratuit", price: "0", priceCurrency: "EUR" },
        ],
        publisher: { "@id": `${SITE_URL}/#entreprise` },
      },
      ...extra,
    ],
  };
}

export function faqNode(faqs: readonly { q: string; a: string }[]) {
  return {
    "@type": "FAQPage",
    mainEntity: faqs.map(({ q, a }) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
  };
}

/** Référence vers le fondateur, à réutiliser comme auteur (guides). */
export const FOUNDER_REF = { "@id": `${SITE_URL}/a-propos#fondateur` };

export function breadcrumbNode(items: { name: string; path: string }[]) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: `${SITE_URL}${it.path}` })),
  };
}
