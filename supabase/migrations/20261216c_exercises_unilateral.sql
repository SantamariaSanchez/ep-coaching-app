-- Exercice unilatéral (un côté puis l'autre) : la séance l'affiche « par côté »
-- et permet de noter un côté plus faible. Appliquée le 16/12/2026.
alter table public.exercises add column if not exists unilateral boolean not null default false;
alter table public.program_template_exercises add column if not exists unilateral boolean not null default false;
