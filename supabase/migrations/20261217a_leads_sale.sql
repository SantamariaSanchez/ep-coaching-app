-- Vente rattachée au lead (CRM « tout au même endroit », 17/12) :
-- montant vendu, paiement en plusieurs fois et échéances payées.
-- Permet de voir, par source et par point d'entrée, combien de clientes
-- et combien d'argent encaissé, et le suivi des plans de paiement.
alter table public.leads
  add column if not exists deal_amount numeric(10,2) check (deal_amount is null or (deal_amount >= 0 and deal_amount <= 100000)),
  add column if not exists installments_total smallint check (installments_total is null or (installments_total between 1 and 24)),
  add column if not exists installments_paid smallint check (installments_paid is null or installments_paid >= 0),
  add column if not exists sale_at timestamptz;

alter table public.leads drop constraint if exists leads_installments_paid_le_total;
alter table public.leads add constraint leads_installments_paid_le_total
  check (installments_paid is null or installments_total is null or installments_paid <= installments_total);

-- Nouveaux événements d'historique : vente et échéance payée.
alter table public.lead_events drop constraint if exists lead_events_kind_check;
alter table public.lead_events add constraint lead_events_kind_check
  check (kind = any (array['status', 'action_planned', 'action_done', 'note', 'sale', 'payment']));
