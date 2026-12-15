-- Désinscription des emails non essentiels (15/12/2026).
-- NULL = la personne reçoit les emails d'information (newsletter, relances,
-- suggestions). Horodatage = elle a demandé à ne plus les recevoir, via le
-- lien « Ne plus recevoir ces emails » (page /desinscription). Les emails de
-- service (sécurité du compte, fin d'essai, suppression d'un compte inactif)
-- ne sont pas concernés.
alter table public.profiles
  add column if not exists marketing_emails_opt_out_at timestamptz;
