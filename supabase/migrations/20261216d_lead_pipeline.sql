-- Pipeline de leads configurable (lib/lead-pipeline.ts) : les étapes choisies
-- par le propriétaire de la plateforme. Null = pipeline par défaut.
alter table public.user_settings add column if not exists lead_pipeline jsonb;
