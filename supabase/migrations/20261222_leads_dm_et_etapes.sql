-- Prospects Instagram et étapes du pipeline (22/12/2026).
-- 1) Un prospect venu d'un DM n'a ni email ni téléphone, seulement un pseudo
--    (coach_note) : la contrainte d'origine refusait donc chaque ajout.
-- 2) Les étapes du pipeline sont configurables (lib/lead-pipeline.ts), mais la
--    base n'acceptait que les cinq statuts d'origine. L'appli valide déjà
--    l'étape avant d'écrire ; la base ne borne plus que la longueur.
alter table public.leads drop constraint if exists leads_email_or_phone_chk;
alter table public.leads add constraint leads_email_or_phone_chk
  check (email is not null or phone is not null or (source = 'instagram_dm' and coach_note is not null));

alter table public.leads drop constraint if exists leads_status_check;
alter table public.leads add constraint leads_status_check
  check (length(status) between 1 and 30);
