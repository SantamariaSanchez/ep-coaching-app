-- Les guides ne sont plus lisibles avec la clé publique : la règle d'Emmanuel
-- (23/12/2026) veut un email par guide. Toutes les lectures de l'appli passent
-- déjà par le serveur (client admin). Un coach relit seulement les siens.
drop policy if exists lead_magnets_public_read on public.lead_magnets;
