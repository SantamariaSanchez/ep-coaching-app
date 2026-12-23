import { createAdminClient } from "@/lib/supabase-admin";
import { fuzzyFilter } from "@/lib/fuzzy-search";
import { withLivedTag } from "@/lib/lived-content";
import { deriveTitle, normalizeTag, parseTags, type Note, type NoteKind, type NoteTag } from "@/lib/note-text";

// Notes. Textes et dates : lib/note-text.ts (sans serveur). Lectures en service role,
// toujours filtrées sur la personne connectée (passée par la page).

export { deriveTitle, normalizeTag, parseLinks, parseTags } from "@/lib/note-text";
export type { Note, NoteKind, NoteTag } from "@/lib/note-text";

/**
 * Rangement automatique : ajoute les tags déjà utilisés par la personne
 * dont le nom apparaît en toutes lettres dans la note (ex. une note qui
 * parle de "script" rejoint #script).
 */
export function autoTags(text: string, known: string[]): string[] {
  const lower = ` ${text.toLowerCase()} `;
  return known.filter((t) => t.length >= 3 && new RegExp(`[^\\p{L}\\p{N}]${t.replace(/[-]/g, "[- ]")}s?[^\\p{L}\\p{N}]`, "u").test(lower));
}

export async function getNotes(ownerId: string): Promise<{ notes: Note[]; tags: NoteTag[] }> {
  const admin = createAdminClient();
  const [{ data: rows }, { data: tagRows }] = await Promise.all([
    admin
      .from("notes")
      .select("id, title, body, tags, kind, attachment_path, source_url, pinned, done, created_at, updated_at")
      .eq("owner_id", ownerId)
      .order("pinned", { ascending: false })
      .order("updated_at", { ascending: false })
      .limit(1500),
    admin.from("note_tags").select("name, color, description").eq("owner_id", ownerId),
  ]);
  const notes = (rows ?? []) as Note[];
  const paths = notes.map((n) => n.attachment_path).filter((p): p is string => !!p);
  if (paths.length) {
    const { data: signed } = await admin.storage.from("notes").createSignedUrls(paths, 3600);
    const byPath = new Map((signed ?? []).map((s) => [s.path, s.signedUrl]));
    for (const n of notes) if (n.attachment_path) n.imageUrl = byPath.get(n.attachment_path) ?? null;
  }
  return { notes, tags: (tagRows ?? []) as NoteTag[] };
}

/** Recherche plein texte (titre, contenu, tags), pour la recherche globale. */
export async function searchNotes(ownerId: string, q: string, limit = 6): Promise<{ id: string; title: string; excerpt: string }[]> {
  const admin = createAdminClient();
  const { data } = await admin
    .from("notes")
    .select("id, title, body")
    .eq("owner_id", ownerId)
    .textSearch("search", q, { type: "websearch", config: "french" })
    .limit(limit);
  let rows = (data ?? []) as { id: string; title: string; body: string }[];
  if (!rows.length) {
    const like = `%${q.replace(/[%_,()*]/g, " ").trim()}%`;
    const { data: fallback } = await admin.from("notes").select("id, title, body").eq("owner_id", ownerId).or(`title.ilike.${like},body.ilike.${like}`).limit(limit);
    rows = (fallback ?? []) as typeof rows;
  }
  if (!rows.length) {
    // Faute de frappe : recherche tolérante sur les notes récentes.
    const { data: recent } = await admin.from("notes").select("id, title, body").eq("owner_id", ownerId).order("updated_at", { ascending: false }).limit(400);
    rows = fuzzyFilter((recent ?? []) as typeof rows, (n) => [n.title, n.body], q).slice(0, limit);
  }
  return rows.map((r) => ({ id: r.id, title: r.title || deriveTitle(r.body) || "Note", excerpt: r.body.replace(/\s+/g, " ").slice(0, 90) }));
}

/** Création d'une note hors session (connecteur Claude, automatisations). */
export async function insertNote(ownerId: string, input: { text: string; tags?: string[]; title?: string; kind?: NoteKind; sourceUrl?: string | null }): Promise<string | null> {
  const text = input.text.slice(0, 50000).trim();
  if (!text) return null;
  const admin = createAdminClient();
  const tags = withLivedTag(text, [...new Set([...parseTags(text), ...(input.tags ?? []).map(normalizeTag)].filter(Boolean))]);
  const { data } = await admin
    .from("notes")
    .insert({ owner_id: ownerId, title: (input.title ?? "").slice(0, 200) || deriveTitle(text), body: text, tags, kind: input.kind ?? "note", source_url: input.sourceUrl ?? null })
    .select("id")
    .single();
  return (data?.id as string) ?? null;
}
