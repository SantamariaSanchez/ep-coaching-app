-- CRM (chantier Notion 48) : chaque lead a une prochaine action et sa date.
-- À exécuter dans le Supabase SQL Editor. Sans cette migration, la page Leads
-- fonctionne comme avant (utils/leads.ts relit sans ces colonnes).
alter table public.leads add column if not exists next_action text;
alter table public.leads add column if not exists next_action_on date;
create index if not exists leads_next_action_on_idx on public.leads (next_action_on) where next_action_on is not null;
