-- Les 3 crons les plus fréquents n'appellent l'appli que s'il y a quelque chose
-- à envoyer (25/12/2026 : la limite du mois chez l'hébergeur a été dépassée, et
-- 3 168 appels par jour partaient presque tous pour rien).
--
-- Les fonctions sont volontairement larges : elles disent « peut-être », la
-- route garde ses règles exactes (déjà envoyé, sauté, « Je pars », acquitté).
-- En cas d'erreur (fuseau inconnu...), elles répondent vrai : l'appli est
-- appelée comme avant, aucun rappel ne se perd.
--
-- cron.alter_job garde la commande d'origine (elle contient le secret, jamais
-- recopié ici) et lui ajoute une condition. Rejouable sans risque.

create or replace function public.cron_blocks_due() returns boolean
language plpgsql stable security definer set search_path = '' as $$
begin
  return exists (
    select 1
    from public.schedule_blocks b
    left join public.user_settings s on s.user_id = b.owner_id
    cross join lateral (select now() at time zone coalesce(nullif(s.timezone, ''), 'Europe/Paris') as t) l
    where b.notify
      and (b.specific_date = l.t::date or (b.specific_date is null and b.day_of_week = extract(isodow from l.t)))
      -- 10 min pour un rappel, 30 min pour un réveil pas arrêté, plus une minute de marge.
      and extract(epoch from (l.t::time - b.start_time)) / 60
          between 0 and case when b.label ~* 'r[ée]veil' then 31 else 11 end
  );
exception when others then
  return true;
end $$;

create or replace function public.cron_reminders_due() returns boolean
language plpgsql stable security definer set search_path = '' as $$
begin
  return exists (
    select 1
    from public.reminders r
    left join public.user_settings s on s.user_id = r.client_id
    cross join lateral (select now() at time zone coalesce(nullif(s.timezone, ''), 'Europe/Paris') as t) l
    where r.is_active
      and extract(epoch from (l.t::time - r.time::time)) / 60 between 0 and 16
  );
exception when others then
  return true;
end $$;

create or replace function public.cron_lives_due() returns boolean
language plpgsql stable security definer set search_path = '' as $$
begin
  return exists (
    select 1 from public.live_events
    where status = 'scheduled' and reminder_sent_at is null
      and starts_at between now() - interval '1 minute' and now() + interval '16 minutes'
  );
exception when others then
  return true;
end $$;

revoke all on function public.cron_blocks_due(), public.cron_reminders_due(), public.cron_lives_due() from public, anon, authenticated;

select cron.alter_job(
  job_id := j.jobid,
  command := rtrim(j.command, E' \r\n\t;') || E'\nwhere public.' || c.fn || '();'
)
from cron.job j
join (values
  ('schedule-block-notify', 'cron_blocks_due'),
  ('send-client-reminders', 'cron_reminders_due'),
  ('live-reminders', 'cron_lives_due')
) as c(jobname, fn) on c.jobname = j.jobname
where position('where public.cron_' in j.command) = 0;

-- Réservations d'audit et préqualifications : toutes les 15 minutes au lieu de
-- 5. Calendly envoie déjà son mail à la seconde, et le premier rappel d'un audit
-- laisse largement le temps.
select cron.alter_job(job_id := jobid, schedule := '*/15 * * * *')
from cron.job
where jobname = 'staff-sync' and schedule = '*/5 * * * *';
