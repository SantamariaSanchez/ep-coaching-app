import { NextResponse } from "next/server";
import { sendCoachCampaign, wrapBrandedEmail } from "@/lib/brevo-mailing";
import { cronBearer } from "@/lib/cron-auth";
import { APP_URL } from "@/lib/app-url";

// Newsletter quotidienne "valeur app" pour tous les membres EP Coaching
// (demande explicite 2026-08-30 : "que le mailing des membres soit
// optimisé... apporte un max de valeur pour qu'ils utilisent l'appli, et
// qu'avec le temps ça m'amène des clients"). Contrainte de cadence donnée :
// minimum 1 mail tous les 2 jours, maximum 3 par jour. Un envoi quotidien
// unique respecte confortablement les deux bornes sans risque de spam.
//
// Réutilise l'infra mailing déjà existante (lib/brevo-mailing.ts,
// sendCoachCampaign avec audience "tous_les_membres") : elle crée/gère déjà
// la liste Brevo "Tous les membres EP Coaching", synchronise les vrais
// membres (profiles role=client) et habille le mail aux couleurs de
// l'appli (wrapBrandedEmail). Rien à reconstruire, juste à
// automatiser avec du contenu qui tourne.
//
// Angle du jour : rotation déterministe par jour de l'année (aucun état à
// stocker) : une fonction de l'appli par jour, puis une relance coaching
// douce une fois toutes passées (valeur d'abord, vente rare).
// Aucun guide : être inscrit n'ouvre pas les lead magnets (23/12/2026).

const OWNER_ID = "845b826a-0e2f-4c44-8130-a8fe1e925351";
const OWNER_NAME = "Emmanuel";

function dayOfYear(d: Date): number {
  const start = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.floor((d.getTime() - start.getTime()) / 86400000);
}

function ctaButton(label: string, url: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:20px 0 4px;"><tr><td style="border-radius:999px;background:#C43D6E;"><a href="${url}" style="display:inline-block;padding:13px 30px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:999px;">${label}</a></td></tr></table>`;
}

interface FeatureSpot {
  path: string;
  subject: string;
  eyebrow: string;
  hook: string;
  body: string;
  cta: string;
}

// On parle à toute personne qui va à la salle (29/12/2026), sans reproche ni
// chiffre inventé, avec une seule chose à faire (24/12/2026).
const FEATURES: FeatureSpot[] = [
  {
    path: "/dashboard/client/nutrition",
    subject: "Note juste un repas aujourd'hui",
    eyebrow: "Ta nutrition",
    hook: "Pas toute la journée, un seul. Celui que tu manges le plus souvent, par exemple.",
    body: "Tu l'écris en une phrase comme tu le dirais à un pote, et l'appli retrouve les aliments. Au bout de quelques jours, tu vois ce qui te manque, souvent c'est les protéines.",
    cta: "Noter un repas",
  },
  {
    path: "/dashboard/client/program",
    subject: "Ta séance t'attend déjà",
    eyebrow: "Ton programme",
    hook: "Le plus dur en arrivant à la salle, c'est de savoir par quoi commencer.",
    body: "Ouvre ta séance dans les vestiaires : les exercices, les séries et le temps de repos sont dans l'ordre. Et si la machine est prise, tu changes d'exercice en 2 touches.",
    cta: "Voir ma séance",
  },
  {
    path: "/dashboard/client/recettes",
    subject: "Tu peux manger bon et avancer quand même",
    eyebrow: "Les recettes",
    hook: "Le riz poulet brocoli tous les jours, personne ne tient. Et tu n'en as pas besoin.",
    body: "Choisis une recette qui te fait envie, regarde si elle rentre dans ta journée, et cuisine-la ce week-end. Ce que tu aimes manger, tu le gardes longtemps.",
    cta: "Trouver une recette",
  },
  {
    path: "/dashboard/client/steps",
    subject: "Marcher, ça compte déjà",
    eyebrow: "Tes pas",
    hook: "Les jours sans salle, tu peux avancer sans enfiler tes baskets de sport.",
    body: "Un arrêt de bus plus tôt, un appel en marchant, le tour du quartier après manger. Ton objectif monte petit à petit, à partir de ce que tu fais déjà.",
    cta: "Voir mes pas",
  },
  {
    path: "/dashboard/client/science",
    subject: "Quand 2 vidéos se contredisent",
    eyebrow: "Tes questions",
    hook: "Une te dit de sauter le petit-déj, l'autre te dit que c'est le repas le plus important.",
    body: "Dans l'appli, les questions que tout le monde se pose à la salle ont une réponse en 3 lignes, et ce que tu peux faire dès aujourd'hui. Et si la tienne n'y est pas, tu la poses.",
    cta: "Voir les réponses",
  },
  {
    path: "/dashboard/client/communaute",
    subject: "Raconte ta petite victoire de la semaine",
    eyebrow: "La communauté",
    hook: "Ta première séance sans personne avec toi, 1 kilo de plus sur une machine, un dessert mangé tranquille : tout compte.",
    body: "Écris-la en une ligne. Ça fait du bien à quelqu'un qui la lit et qui n'a pas encore osé.",
    cta: "Voir la communauté",
  },
  {
    path: "/dashboard/client/mindset",
    subject: "Les jours où t'as zéro envie",
    eyebrow: "Le mental",
    hook: "Tout le monde en a, même les gens qui s'entraînent depuis 10 ans.",
    body: "Ces jours-là, fais la version courte : la moitié de ta séance, ou juste une marche. Et pour que ça tienne, garde une seule petite habitude pendant 14 jours. Tu la choisis dans Mental.",
    cta: "Choisir mon habitude",
  },
];

function featureEmailBody(f: FeatureSpot): string {
  return `<p style="margin:0 0 4px;font-size:12px;font-weight:600;color:#C43D6E;">${f.eyebrow}</p>
<h1 style="margin:0 0 16px;font-size:20px;font-weight:600;color:#29141E;line-height:1.3;">${f.subject}</h1>
<p style="margin:0 0 12px;">${f.hook}</p>
<p style="margin:0 0 4px;color:#3B2530;">${f.body}</p>
<div>${ctaButton(f.cta, `${APP_URL}${f.path}`)}</div>`;
}

function coachingNudgeBody(): string {
  return `<p style="margin:0 0 4px;font-size:12px;font-weight:600;color:#C43D6E;">Le coaching</p>
<h1 style="margin:0 0 16px;font-size:20px;font-weight:600;color:#29141E;line-height:1.3;">Si t'as pas envie de faire ça tout de ton côté</h1>
<p style="margin:0 0 12px;">L'appli te donne ta séance, tes repas et ton suivi. Tu peux très bien avancer comme ça.</p>
<p style="margin:0 0 12px;">En coaching, je regarde ta semaine avec toi et j'adapte : les séances que tu n'as pas eu le temps de faire, ce que tu n'aimes pas manger, l'exercice qui te fait peur.</p>
<p style="margin:0;color:#3B2530;">Si t'as envie d'en parler, réponds « plan » à ce mail et je te dis comment ça se passe.</p>`;
}

export async function GET(req: Request) {
  const auth = req.headers.get("authorization");
  if (auth !== cronBearer()) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = new Date();
  const doy = dayOfYear(now);
  // Toutes les fonctions, puis 1 relance coaching. Sur 7 jours pour 7
  // fonctions, la relance prenait la place de la dernière : elle ne partait jamais.
  const slot = doy % (FEATURES.length + 1);

  let subject: string;
  let bodyHtml: string;

  if (slot === FEATURES.length) {
    subject = "Si t'as pas envie de faire ça tout de ton côté";
    bodyHtml = coachingNudgeBody();
  } else {
    const f = FEATURES[slot];
    subject = f.subject;
    bodyHtml = featureEmailBody(f);
  }

  try {
    const result = await sendCoachCampaign(
      OWNER_ID,
      OWNER_NAME,
      subject,
      wrapBrandedEmail(bodyHtml, { unsubscribe: true }),
      { type: "tous_les_membres" }
    );
    return NextResponse.json({ ok: true, ...result, subject });
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: e instanceof Error ? e.message : "unknown" },
      { status: 500 }
    );
  }
}
