"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { Check, FileText, ImagePlus, Link2, Mic, Pin, Search, SquarePen, X, PinOff, Copy, Trash2 } from "lucide-react";
import { useHoldMenu } from "@/components/ui/useHoldMenu";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import Fab from "@/components/ui/Fab";
import Pic from "@/components/ui/Pic";
import { createCaptureAction, deleteNoteAction, updateNoteAction } from "@/app/actions/notes";
import { groupNotes, noteDate, noteExcerpt, noteProgress, noteTitle, splitIcon, type Note, type NoteTag } from "@/lib/note-text";
import { fuzzyMatchAny } from "@/lib/fuzzy-search";

// Les notes comme dans Notion (24/12/2026) : une liste de pages, chacune avec
// son icône, et un seul bouton pour en ouvrir une nouvelle. Rien à remplir
// avant d'écrire. Un #mot tapé dans une page devient un filtre.
const NoteEditor = dynamic(() => import("./NoteEditor"), { ssr: false });

/** Même durée que le message « Annuler » (ConfirmDialogProvider). */
const UNDO_MS = 8000;
// Tags posés par l'appli, sans intérêt pour la personne.
const SILENT_TAGS = new Set(["capture"]);
const TASKS = "__a_faire__";
const isTemp = (id: string) => id.startsWith("tmp-");
const noSubscribe = () => () => {};
const LOST = "Connexion perdue, réessaie.";

export default function NotesApp({ initialNotes, canScript = false, embedded = false, front = true }: {
  initialNotes: Note[];
  tags?: NoteTag[];
  /** Espace coach : une note peut devenir un script du Studio. */
  canScript?: boolean;
  /** Dans un onglet du Studio : sans marges de page. */
  embedded?: boolean;
  /** Onglet affiché : le bouton flottant ne reste pas sur les autres. */
  front?: boolean;
}) {
  const t = useT();
  const params = useSearchParams();
  const toast = useToast();
  const [notes, setNotes] = useState(initialNotes);
  const [prevInitial, setPrevInitial] = useState(initialNotes);
  if (prevInitial !== initialNotes) {
    setPrevInitial(initialNotes);
    setNotes(initialNotes);
  }
  const [now] = useState(() => new Date());
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<string | null>(null);
  // La page ouverte : une note, ou « new » tant que rien n'est écrit. `key`
  // garde le même éditeur quand la page vierge reçoit son identifiant.
  const [page, setPage] = useState<{ key: string; id: string | null } | null>(() => {
    const id = params.get("note");
    return id ? { key: id, id } : params.get("capture") === "1" ? { key: "new", id: null } : null;
  });
  // Supprimées à l'écran, effacées pour de bon quand « Annuler » a disparu.
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const pendingDeletes = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const file = useRef<HTMLInputElement>(null);

  // En quittant la page, les suppressions en attente partent tout de suite.
  useEffect(() => {
    const waiting = pendingDeletes.current;
    return () => {
      for (const [id, timer] of waiting) { clearTimeout(timer); void deleteNoteAction(id); }
      waiting.clear();
    };
  }, []);

  const visible = useMemo(() => notes.filter((n) => !hidden.has(n.id)), [notes, hidden]);
  const tags = useMemo(() => {
    const m = new Map<string, number>();
    for (const n of visible) for (const tag of n.tags) if (!SILENT_TAGS.has(tag)) m.set(tag, (m.get(tag) ?? 0) + 1);
    return [...m].sort((a, b) => b[1] - a[1]).map(([tag]) => tag);
  }, [visible]);
  const hasTasks = visible.some((n) => n.kind === "tache");
  const active = filter === TASKS ? (hasTasks ? filter : null) : filter && tags.includes(filter) ? filter : null;
  const shown = visible.filter((n) => {
    if (active === TASKS ? n.kind !== "tache" : active && !n.tags.includes(active)) return false;
    return !query.trim() || fuzzyMatchAny([noteTitle(n), n.body, n.tags.map((x) => `#${x}`).join(" ")], query);
  });
  const groups = groupNotes(shown, now);
  const open = page?.id ? visible.find((n) => n.id === page.id) ?? null : null;
  // Pas de portail pendant le rendu serveur (lien ?note= depuis la recherche).
  const mounted = useSyncExternalStore(noSubscribe, () => true, () => false);

  const patchLocal = useCallback((id: string, patch: Partial<Note>) => setNotes((l) => l.map((n) => (n.id === id ? { ...n, ...patch } : n))), []);
  const blank = (o: Partial<Note>): Note => {
    const iso = new Date().toISOString();
    return { id: `tmp-${crypto.randomUUID()}`, title: "", body: "", tags: [], kind: "note", attachment_path: null, source_url: null, pinned: false, done: false, created_at: iso, updated_at: iso, ...o };
  };
  const write = () => setPage({ key: `new-${Date.now()}`, id: null });

  async function addPhoto(f: File) {
    const fd = new FormData();
    fd.set("image", f);
    const temp = blank({ kind: "capture", attachment_path: "envoi", imageUrl: URL.createObjectURL(f) });
    setNotes((l) => [temp, ...l]);
    const res = await createCaptureAction(fd).catch(() => ({ error: LOST, id: undefined }));
    if (res.error || !res.id) {
      setNotes((l) => l.filter((n) => n.id !== temp.id));
      toast(t(res.error ?? LOST), { error: true });
      return;
    }
    patchLocal(temp.id, { id: res.id });
    setPage({ key: res.id, id: res.id });
  }

  async function update(note: Note, patch: Partial<Pick<Note, "pinned" | "done" | "kind">>) {
    if (isTemp(note.id)) return;
    patchLocal(note.id, patch);
    const res = await updateNoteAction(note.id, patch).catch(() => ({ error: LOST }));
    if (res.error) {
      patchLocal(note.id, { pinned: note.pinned, done: note.done, kind: note.kind });
      toast(t(res.error), { error: true });
    }
  }

  function remove(note: Note) {
    setPage(null);
    setHidden((h) => new Set(h).add(note.id));
    const show = () => setHidden((h) => new Set([...h].filter((id) => id !== note.id)));
    pendingDeletes.current.set(note.id, setTimeout(async () => {
      pendingDeletes.current.delete(note.id);
      const res = await deleteNoteAction(note.id).catch(() => ({ error: LOST }));
      if (res.error) { show(); toast(t(res.error), { error: true }); }
    }, UNDO_MS));
    toast(t("Note supprimée."), {
      onAction: () => {
        clearTimeout(pendingDeletes.current.get(note.id));
        pendingDeletes.current.delete(note.id);
        show();
      },
    });
  }

  const [hold, holdMenu] = useHoldMenu<Note>((n) => ({
    title: noteTitle(n),
    actions: [
      { label: n.pinned ? "Désépingler" : "Épingler", icon: n.pinned ? PinOff : Pin, run: () => void update(n, { pinned: !n.pinned }) },
      { label: "Copier", icon: Copy, run: () => void navigator.clipboard.writeText(n.body).then(() => toast(t("Copié"))).catch(() => toast(t("Impossible de copier."), { error: true })) },
      { label: "Supprimer", icon: Trash2, danger: true, run: () => remove(n) },
    ],
  }));

  return (
    <div className={embedded ? "ep-stack" : "ep-page-medium ep-stack px-4 py-4"}>
      <h1 className="sr-only">{t("Notes")}</h1>
      <div className="ep-next">
        <label className="ep-searchbar" style={{ flex: 1, minWidth: 0 }}>
          <Search size={19} aria-hidden />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("Rechercher")} aria-label={t("Chercher dans mes notes")} />
          {query && <button type="button" onClick={() => setQuery("")} aria-label={t("Effacer")}><X size={18} aria-hidden /></button>}
        </label>
        <button type="button" className="ep-round-btn" onClick={() => file.current?.click()} aria-label={t("Photo")} title={t("Photo")}><ImagePlus size={20} aria-hidden /></button>
        <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void addPhoto(f); e.target.value = ""; }} />
      </div>

      {(tags.length > 0 || hasTasks) && (
        <div className="ep-chips">
          {[...(hasTasks ? [TASKS] : []), ...tags].map((tag) => (
            <button key={tag} type="button" className="ep-chip" aria-pressed={active === tag} onClick={() => setFilter(active === tag ? null : tag)}>{tag === TASKS ? t("À faire") : `#${tag}`}</button>
          ))}
        </div>
      )}

      {visible.length === 0 && <div className="ep-empty"><Pic name="logbook" size={130} /><button type="button" className="ep-btn-primary" onClick={write}>{t("Écrire")}</button></div>}
      {visible.length > 0 && shown.length === 0 && <div className="ep-empty"><Pic name="loupe" size={110} /></div>}

      {groups.map((g) => (
        <section key={g.label} className="ep-nbs">
          <h2>{g.label === "Épinglées" ? <Pin size={15} aria-label={t("Épinglées")} /> : t(g.label)}</h2>
          <ul>
            {g.notes.map((n) => {
              const { icon, title } = splitIcon(noteTitle(n));
              const todo = noteProgress(n.body);
              const line = noteExcerpt(n);
              return (
                <li key={n.id} data-done={n.done || undefined}>
                  {n.kind === "tache"
                    ? <button type="button" className="ep-nb-tick" onClick={() => void update(n, { done: !n.done })} aria-label={t(n.done ? "Marquer à faire" : "Marquer fait")} aria-pressed={n.done}>{n.done && <Check size={16} strokeWidth={3} aria-hidden />}</button>
                    : (
                      <span className="ep-nb-mark" aria-hidden>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {n.imageUrl ? <img src={n.imageUrl} alt="" loading="lazy" /> : icon ?? (n.kind === "lien" ? <Link2 size={20} /> : n.kind === "dictee" ? <Mic size={20} /> : <FileText size={20} />)}
                      </span>
                    )}
                  <button type="button" className="ep-nb-open" {...hold(n)} onClick={() => !isTemp(n.id) && setPage({ key: n.id, id: n.id })}>
                    <strong>{n.kind === "tache" && icon ? `${icon} ` : ""}{title || noteTitle(n)}</strong>
                    <small>{noteDate(n.updated_at, now)}{line && ` · ${line}`}</small>
                  </button>
                  {todo && <span className="ep-nb-count" data-full={todo.done === todo.total || undefined}>{todo.done}/{todo.total}</span>}
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      {front && !page && visible.length > 0 && <Fab onClick={write} label={t("Nouvelle note")}><SquarePen size={23} aria-hidden /></Fab>}

      {holdMenu}
      {page && mounted && (page.id === null || open) && (
        <NoteEditor
          key={page.key}
          note={open}
          canScript={canScript}
          onClose={() => setPage(null)}
          onCreated={(n) => { setNotes((l) => [blank(n), ...l.filter((x) => x.id !== n.id)]); setPage((p) => (p ? { ...p, id: n.id } : p)); }}
          onSaved={patchLocal}
          onUpdate={(patch) => open && void update(open, patch)}
          onDelete={() => open && remove(open)}
        />
      )}
    </div>
  );
}
