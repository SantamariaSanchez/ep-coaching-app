// Les appels, dans l'ordre où ils arrivent. « suivi » n'a pas de script.
export type SalesCallKind = "decouverte" | "audit" | "vente" | "kickoff" | "suivi";

export const SALES_CALL_KIND_LABEL: Record<SalesCallKind, string> = {
  decouverte: "Découverte",
  audit: "Audit",
  vente: "Vente",
  kickoff: "Onboarding",
  suivi: "Suivi",
};

export const SALES_CALL_KINDS = Object.keys(SALES_CALL_KIND_LABEL) as SalesCallKind[];
