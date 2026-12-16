-- CRM (chantier Notion 48) : chaque lead a une prochaine action et sa date.
-- À exécuter dans le Supabase SQL Editor. Sans cette migration, la page Leads
-- fonctionne comme avant (utils/leads.ts relit sans ces colonnes).
alter table public.leads add column if not exists next_action text;
alter table public.leads add column if not exists next_action_on date;
create index if not exists leads_next_action_on_idx on public.leads (next_action_on) where next_action_on is not null;

-- Historique de chaque lead (chantier 48, suite) : changements de statut,
-- actions planifiées, actions faites, notes. Lu et écrit uniquement par le
-- serveur (client admin) ; aucune lecture publique.
create table if not exists public.lead_events (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.leads(id) on delete cascade,
  kind text not null check (kind in ('status', 'action_planned', 'action_done', 'note')),
  detail text check (detail is null or length(detail) <= 1000),
  created_at timestamptz not null default now()
);
create index if not exists lead_events_lead_idx on public.lead_events (lead_id, created_at desc);
alter table public.lead_events enable row level security;
drop policy if exists "Nobody reads lead events directly" on public.lead_events;
create policy "Nobody reads lead events directly" on public.lead_events for select using (false);

-- Consentement newsletter distinct du téléchargement d'un guide (chantier 48).
-- NULL = la personne a seulement demandé la ressource : pas de newsletter ni
-- de relance commerciale. Horodatage + source = elle a coché la case.
alter table public.leads add column if not exists newsletter_consent_at timestamptz;
alter table public.leads add column if not exists newsletter_consent_source text;
