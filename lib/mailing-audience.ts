// Utilitaires mailing sûrs à importer côté CLIENT (type d'audience, sa
// (dé)sérialisation, l'habillage de marque) — extraits de lib/brevo-mailing.ts
// et lib/coach-mailings.ts (2026-08-18) parce que ceux-ci importent
// createAdminClient/BREVO_API_KEY (secrets serveur) : un composant client
// qui aurait importé l'un des deux juste pour ces fonctions pures aurait
// entraîné tout le module, secrets compris, dans le bundle client. Ce
// fichier-ci n'importe rien de sensible — sûr à utiliser aussi bien serveur
// que client (CoachMailingComposer.tsx).
export type MailingAudience =
  | { type: "mes_clients_actifs" }
  | { type: "tous_les_membres" }
  | { type: "coachs" }
  | { type: "liste_existante"; listId: number; listName: string }
  // Retour direct 2026-09-10 ("mets-moi des templates prêts à envoyer à
  // qui je veux en un clic") : une personne précise plutôt qu'un segment.
  // Ne passe jamais par le circuit campagne/liste Brevo (voir
  // sendSingleMailing dans actions.ts) — envoi transactionnel direct comme
  // le test, instantané, pas de liste à créer/gérer pour un envoi 1-1.
  | { type: "contact_specifique"; contactId: string; contactName: string };

// Vit ici (pas dans app/dashboard/coach/mailing/actions.ts) pour la même
// raison que tout ce fichier : un fichier "use server" ne peut exporter que
// des fonctions async (règle Next.js), jamais une simple constante — la
// réexporter depuis actions.ts cassait le build ("A 'use server' file can
// only export async functions, found number").
export const MAX_RECIPIENTS_PER_SEND = 200;

// "clients_actifs" (et pas "mes_clients_actifs") pour rester compatible
// avec la valeur par défaut posée par la migration 20260818a_mailing_v2.sql
// sur toutes les lignes déjà en base avant ce jour.
export function audienceToStorageKey(audience: MailingAudience): string {
  if (audience.type === "liste_existante") return `liste_${audience.listId}:${audience.listName}`;
  if (audience.type === "contact_specifique") return `contact_${audience.contactId}:${audience.contactName}`;
  if (audience.type === "mes_clients_actifs") return "clients_actifs";
  return audience.type;
}

export function storageKeyToAudience(key: string): MailingAudience {
  if (key.startsWith("liste_")) {
    const rest = key.slice("liste_".length);
    const [idPart, ...nameParts] = rest.split(":");
    const listId = parseInt(idPart, 10);
    return { type: "liste_existante", listId: isNaN(listId) ? 0 : listId, listName: nameParts.join(":") || "Liste Brevo" };
  }
  if (key.startsWith("contact_")) {
    const rest = key.slice("contact_".length);
    const [contactId, ...nameParts] = rest.split(":");
    return { type: "contact_specifique", contactId, contactName: nameParts.join(":") || "Contact" };
  }
  if (key === "tous_les_membres") return { type: "tous_les_membres" };
  if (key === "coachs") return { type: "coachs" };
  return { type: "mes_clients_actifs" };
}

export const AUDIENCE_LABELS: Record<string, string> = {
  clients_actifs: "Mes clients actifs",
  tous_les_membres: "Tous les membres",
  coachs: "Coachs",
};

export function describeAudience(audience: string): string {
  if (audience.startsWith("liste_")) {
    const [, ...nameParts] = audience.slice("liste_".length).split(":");
    const name = nameParts.join(":");
    return name || "Liste Brevo existante";
  }
  if (audience.startsWith("contact_")) {
    const [, ...nameParts] = audience.slice("contact_".length).split(":");
    const name = nameParts.join(":");
    return name ? `À ${name}` : "Une personne";
  }
  return AUDIENCE_LABELS[audience] ?? audience;
}

// L'habillage des emails vit dans lib/email-shell.ts ; réexporté ici pour les
// appelants (envois, composeur, tests).
export { BREVO_UNSUBSCRIBE_TAG, UNSUBSCRIBE_MARKER, addUnsubscribeLink, wrapBrandedEmail } from "@/lib/email-shell";

// Utilisé par lib/brevo-mailing.ts (nettoyage des listes avant envoi) ; pur, donc testable.
export function emailsToRemoveFromList(listEmails: string[], keepEmails: string[]): string[] {
  const keep = new Set(keepEmails.map((e) => e.trim().toLowerCase()).filter(Boolean));
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of listEmails) {
    const e = raw.trim().toLowerCase();
    if (!e || keep.has(e) || seen.has(e)) continue;
    seen.add(e);
    out.push(raw.trim());
  }
  return out;
}
