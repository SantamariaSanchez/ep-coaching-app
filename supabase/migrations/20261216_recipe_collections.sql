-- Collections de recettes (chantier « Suite intégrée », lot Recettes, 16/12/2026).
-- Une ligne par recette rangée dans une collection d'une personne.
-- recipe_id en texte : recettes de la bibliothèque (id texte) et recettes
-- communautaires (uuid) partagent la même colonne.
create table if not exists public.recipe_collections (
  user_id uuid not null references auth.users(id) on delete cascade,
  collection text not null check (char_length(collection) between 1 and 40),
  recipe_id text not null check (char_length(recipe_id) between 1 and 80),
  created_at timestamptz not null default now(),
  primary key (user_id, collection, recipe_id)
);

alter table public.recipe_collections enable row level security;

drop policy if exists "Users manage own recipe collections" on public.recipe_collections;
create policy "Users manage own recipe collections" on public.recipe_collections
  for all using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
