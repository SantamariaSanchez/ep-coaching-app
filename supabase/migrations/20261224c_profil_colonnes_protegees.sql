-- 24/12/2026 : les colonnes de droits ajoutées après août 2026 n'étaient pas
-- gelées. Une personne connectée pouvait les changer sur sa propre ligne en
-- appelant l'API Supabase directement : formule Premium d'un coach, essai sans
-- fin, blocage de la période gratuite, parrainage. L'appli les écrit toutes
-- avec le client serveur (service_role), donc rien ne change pour elle.
-- Une nouvelle colonne de profil qui donne un droit s'ajoute ici : le test
-- lib/__tests__/profile-protection.test.ts échoue tant qu'elle manque.
create or replace function public.protect_profile_privileged_columns()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  if auth.role() = 'service_role' then
    return new;
  end if;

  new.role := old.role;
  new.is_platform_owner := old.is_platform_owner;
  new.coach_id := old.coach_id;
  new.subscription_status := old.subscription_status;
  new.subscription_plan := old.subscription_plan;
  new.stripe_customer_id := old.stripe_customer_id;
  new.stripe_subscription_id := old.stripe_subscription_id;
  new.platform_subscription_status := old.platform_subscription_status;
  new.platform_stripe_customer_id := old.platform_stripe_customer_id;
  new.platform_stripe_subscription_id := old.platform_stripe_subscription_id;
  new.status := old.status;
  new.invite_code := old.invite_code;
  new.checkin_day := old.checkin_day;
  new.next_billing_date := old.next_billing_date;
  new.external_payment_link := old.external_payment_link;
  new.email := old.email;
  new.email_verified_at := old.email_verified_at;

  new.platform_plan := old.platform_plan;
  new.trial_ends_at := old.trial_ends_at;
  new.free_tier_started_at := old.free_tier_started_at;
  new.free_tier_warned_at := old.free_tier_warned_at;
  new.locked_at := old.locked_at;
  new.deletion_warned_at := old.deletion_warned_at;
  new.referral_code := old.referral_code;
  new.referred_by := old.referred_by;
  new.is_ai_coach := old.is_ai_coach;
  new.ai_coach_key := old.ai_coach_key;

  -- Toujours la verite d'auth.mfa_factors, jamais ce que l'appelant envoie.
  new.mfa_enabled := exists (
    select 1 from auth.mfa_factors f
    where f.user_id = old.id
      and f.status = 'verified'
  );

  return new;
end;
$function$;

revoke all on function public.protect_profile_privileged_columns() from public, anon, authenticated;
