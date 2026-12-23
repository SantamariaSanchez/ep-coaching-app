import { wrapBrandedEmail } from "@/lib/mailing-audience";
import { FREE_TIER_DAYS, INACTIVITY_DELETE_DAYS } from "@/lib/free-tier";
import { escapeHtml } from "@/lib/sanitize";

// ── Séquence de relance des membres dormants ────────────────────────────────
// Contexte réel (constaté le 2026-09-08) : sur 15 comptes clients, 14 n'ont
// jamais fait la moindre action (0 check-in, 0 repas, 0 séance) et pour presque
// tous la dernière connexion est le jour même de l'inscription. Le problème
// n'est donc pas "ils se lassent au bout de quelques semaines", c'est "ils ne
// reviennent jamais une deuxième fois".
//
// L'ancien système envoyait un message générique tiré au hasard ("On continue ?"),
// une fois par semaine, indéfiniment, et uniquement aux clients ayant terminé
// l'onboarding — donc jamais à ceux qui décrochent le premier jour, c'est-à-dire
// exactement la population à récupérer.
//
// Principe de cette séquence : chaque message a son angle et mène à un écran
// utile de l'appli. Aucun guide n'y est joint : être inscrit n'ouvre pas les
// lead magnets (règle d'Emmanuel, 23/12/2026). On ne répète jamais deux fois le même
// angle, et la séquence se termine proprement plutôt que de harceler.

export const REENGAGEMENT_STEPS = 5;

export interface ReengagementContext {
  firstName: string;
  /** Objectif 3 mois déclaré à l'intake, s'il existe. Jamais inventé. */
  goal: string | null;
  appUrl: string;
}

function ctaBlock(appUrl: string, label: string, path: string): string {
  return `
    <a href="${appUrl}${path}" style="background:transparent;color:#E01E1E;padding:11px 22px;border-radius:8px;text-decoration:none;display:inline-block;font-weight:700;font-size:14px;border:1px solid rgba(224,30,30,0.5);">
      ${label}
    </a>`;
}

export interface ReengagementMessage {
  subject: string;
  pushTitle: string;
  pushBody: string;
  pushUrl: string;
  html: string;
}

/**
 * Le message de l'étape demandée. Chaque étape a un angle différent et donne
 * quelque chose avant de demander : jamais deux fois "reviens sur l'appli".
 * Aucune statistique client ni témoignage n'est inventé ici, seulement ce que
 * l'appli fait réellement.
 */
export function buildMessage(step: number, ctx: ReengagementContext): ReengagementMessage {
  const { firstName, goal, appUrl } = ctx;
  // Prénom et objectif viennent de saisies libres : échappés avant
  // d'entrer dans le HTML de l'email.
  const hi = firstName ? `Salut ${escapeHtml(firstName)}` : "Salut";
  const goalLine = goal?.trim()
    ? `<p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:rgba(245,237,237,0.75);">Tu avais noté ton objectif : <strong style="color:#ffffff;">${escapeHtml(goal.trim())}</strong>. C'est là-dessus que tout ce qui suit est calibré.</p>`
    : "";

  switch (step) {
    case 1:
      return {
        subject: "Ton point de départ est déjà prêt",
        pushTitle: "Ton point de départ t'attend",
        pushBody: "2 minutes pour voir où tu en es vraiment.",
        pushUrl: "/dashboard/client",
        html: wrapBrandedEmail(`
          <h2 style="color:#E01E1E;margin:0 0 14px;font-size:20px;">${hi}</h2>
          <p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:rgba(245,237,237,0.8);">Tu as créé ton compte, et je ne t'ai pas encore montré grand-chose. Je répare ça tout de suite, sans rien te demander en retour.</p>
          ${goalLine}
          <p style="margin:0 0 12px;font-size:15px;line-height:1.6;color:rgba(245,237,237,0.8);">Quand tu veux passer à ton propre suivi : ton espace calcule tes besoins, garde tes séances et suit ta progression. C'est gratuit pendant ${FREE_TIER_DAYS} jours.</p>
          ${ctaBlock(appUrl, "Ouvrir mon espace", "/dashboard/client")}
        `),
      };

    case 2:
      return {
        subject: "Ce qui bloque presque tout le monde au début",
        pushTitle: "Le vrai blocage du début",
        pushBody: "Ce n'est pas la motivation. Explication en 5 min.",
        pushUrl: "/dashboard/client/bilan",
        html: wrapBrandedEmail(`
          <h2 style="color:#E01E1E;margin:0 0 14px;font-size:20px;">${hi}</h2>
          <p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:rgba(245,237,237,0.8);">Au début, la plupart des gens qui décrochent ont un seul souci : ils savent pas si ce qu'ils font marche. Du coup, ils arrêtent.</p>
          <p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:rgba(245,237,237,0.8);">C'est exactement le trou que ton espace remplit : un chiffre de départ, puis une comparaison honnête semaine après semaine.</p>
          ${ctaBlock(appUrl, "Poser mon point de départ", "/dashboard/client/bilan")}
        `),
      };

    case 3:
      return {
        subject: "Ce que je fais concrètement pour toi",
        pushTitle: "Ce que tu as déjà",
        pushBody: "Programme, nutrition, suivi : tout est déjà là.",
        pushUrl: "/dashboard/client",
        html: wrapBrandedEmail(`
          <h2 style="color:#E01E1E;margin:0 0 14px;font-size:20px;">${hi}</h2>
          <p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:rgba(245,237,237,0.8);">Je te dis simplement ce que tu as entre les mains, parce que beaucoup de membres ne le savent pas :</p>
          <ul style="margin:0 0 16px;padding-left:18px;font-size:15px;line-height:1.8;color:rgba(245,237,237,0.75);">
            <li>Un calcul de tes besoins caloriques et protéiques, adapté à ton objectif</li>
            <li>Un suivi de séances qui garde tes charges et te montre si tu progresses</li>
            <li>Un bilan hebdo qui te dit où tu en es, sans te juger</li>
          </ul>
          <p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:rgba(245,237,237,0.8);">Tout ça est déjà actif sur ton compte, gratuitement pendant tes ${FREE_TIER_DAYS} premiers jours. Et si tu veux qu'un coach ajuste tout ça pour toi, tu peux réserver un appel depuis ton espace.</p>
          ${ctaBlock(appUrl, "Voir mon espace", "/dashboard/client")}
        `),
      };

    case 4:
      return {
        subject: "Une question, franchement",
        pushTitle: "Une question rapide",
        pushBody: "Qu'est-ce qui t'a bloqué ? Ça m'aide vraiment.",
        pushUrl: "/dashboard/client/messages",
        html: wrapBrandedEmail(`
          <h2 style="color:#E01E1E;margin:0 0 14px;font-size:20px;">${hi}</h2>
          <p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:rgba(245,237,237,0.8);">Tu as créé ton compte, et depuis, plus de nouvelles. Je le prends pas mal, mais j'aimerais comprendre, parce que si quelque chose ne va pas dans l'appli je préfère le corriger.</p>
          <p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:rgba(245,237,237,0.8);">Réponds juste à cet email en un mot si tu veux : trop compliqué, pas le temps, pas ce que j'attendais, autre chose. Ça prend dix secondes et ça m'aide énormément.</p>
          ${ctaBlock(appUrl, "M'écrire dans l'appli", "/dashboard/client/messages")}
        `),
      };

    default:
      return {
        subject: "Je te laisse tranquille",
        pushTitle: "Dernier message",
        pushBody: "Reconnecte-toi une fois pour garder ton compte.",
        pushUrl: "/dashboard/client",
        html: wrapBrandedEmail(`
          <h2 style="color:#E01E1E;margin:0 0 14px;font-size:20px;">${hi}</h2>
          <p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:rgba(245,237,237,0.8);">C'est mon dernier message de relance, je ne vais pas t'écrire toutes les semaines pour rien. Ton compte reste ouvert pour l'instant : un compte laissé ${INACTIVITY_DELETE_DAYS} jours sans aucune connexion est supprimé, et tu es prévenu avant. Pour garder tes données, il suffit de te reconnecter une fois.</p>
          ${ctaBlock(appUrl, "Garder mon compte", "/dashboard/client")}
          <p style="margin:0;font-size:14px;line-height:1.6;color:rgba(245,237,237,0.55);">Bon courage pour la suite, sincèrement.</p>
        `),
      };
  }
}
