-- Les appels ont chacun leur script : découverte, audit, vente, onboarding (kickoff), suivi.
alter table public.sales_calls drop constraint if exists sales_calls_call_kind_check;
alter table public.sales_calls add constraint sales_calls_call_kind_check
  check (call_kind in ('decouverte', 'audit', 'vente', 'kickoff', 'suivi'));
