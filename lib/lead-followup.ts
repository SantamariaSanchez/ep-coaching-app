// CRM (chantier « Suite intégrée », 16/12/2026) : un lead contacté ou
// intéressé qui n'a plus bougé depuis quelques jours se perd. On le remonte
// « à relancer », sans nouvelle colonne : la date du dernier changement de
// statut (status_updated_at) suffit.

export const FOLLOW_UP_DAYS = 3;

export interface FollowUpLead {
  status: string | null;
  created_at: string;
  status_updated_at: string | null;
}

export function leadsToFollowUp<L extends FollowUpLead>(leads: L[], now: Date, days = FOLLOW_UP_DAYS): L[] {
  const limit = now.getTime() - days * 86_400_000;
  return leads
    .filter((l) => (l.status === "contacte" || l.status === "interesse") && new Date(l.status_updated_at ?? l.created_at).getTime() < limit)
    .sort((a, b) => new Date(a.status_updated_at ?? a.created_at).getTime() - new Date(b.status_updated_at ?? b.created_at).getTime());
}
