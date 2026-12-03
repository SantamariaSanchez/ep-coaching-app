-- Lien d'appel propre à chaque coach (Calendly, formulaire…). Vide : les
-- clientes de ce coach sont envoyées vers la préqualification EP Coaching.
alter table public.profiles add column if not exists booking_url text;
