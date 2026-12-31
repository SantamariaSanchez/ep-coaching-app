// Le client Supabase pèse 63 Ko : chargé après l'écran, quand on en a besoin,
// jamais avant le premier affichage.
export const loadSupabase = () => import("@/lib/supabase-client").then((m) => m.createClientSupabase());
export type SupabaseBrowser = Awaited<ReturnType<typeof loadSupabase>>;
