"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Check, Circle, CircleCheck, Clapperboard, ImagePlus, Link2, Mic, Pin, PinOff, Search, Square, SquareCheck, Trash2, X } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import { createCaptureAction, createNoteAction, deleteNoteAction, updateNoteAction } from "@/app/actions/notes";
import { createScript } from "@/app/dashboard/coach/studio/actions";
import { deriveTitle, groupNotes, noteDate, noteExcerpt, noteText, noteTitle, type Note, type NoteTag } from "@/lib/note-text";
import { fuzzyMatchAny } from "@/lib/fuzzy-search";
import { safeAction } from "@/lib/safe-action";

// Bloc-notes (refait le 23/12/2026, demande d'Emmanuel : « clarifié et mieux
// fait »). Trois gestes : écrire, retrouver, modifier. Un seul champ pour tout
// saisir (texte, photo, voix), une seule liste rangée par date, et un éditeur
// plein écran qui enregistre tout seul. La première ligne sert de titre.
// Un #mot tapé dans le texte devient un filtre ; sans tag, aucun filtre.

type SpeechRec = { lang: string; continuous: boolean; interimResults: boolean; start: () => void; stop: () => void; onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null; onend: (() => void) | null; onerror: (() => void) | null };

/** Même durée que le message « Annuler » (ConfirmDialogProvider). */
const UNDO_MS = 8000;
const AUTOSAVE_MS = 700;
// Tags posés par l'appli, sans intérêt pour la personne.
const SILENT_TAGS = new Set(["capture"]);
const TASKS = "__a_faire__";
const isTemp = (id: string) => id.startsWith("tmp-");
const noSubscribe = () => () => {};
const LOST = "Connexion perdue, réessaie.";

export default function NotesApp({ initialNotes, connect, canScript = false, embedded = false }: {
  initialNotes: Note[];
  tags?: NoteTag[];
  /** Connecteur Claude, montré sous la liste. */
  connect?: React.ReactNode;
  /** Espace coach : une note peut devenir un script du Studio. */
  canScript?: boolean;
  /** Dans un onglet du Studio : sans titre ni marges de page. */
  embedded?: boolean;
}) {
  const t = useT();
  const router = useRouter();
  const params = useSearchParams();
  const toast = useToast();
  const [notes, setNotes] = useState(initialNotes);
  const [prevInitial, setPrevInitial] = useState(initialNotes);
  if (prevInitial !== initialNotes) {
    setPrevInitial(initialNotes);
    setNotes(initialNotes);
  }
  const [now] = useState(() => new Date());
  const [draft, setDraft] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(params.get("note"));
  const [listening, setListening] = useState(false);
  const [dictated, setDictated] = useState(false);
  // Supprimées à l'écran, effacées pour de bon quand « Annuler » a disparu.
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const pendingDeletes = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const recRef = useRef<SpeechRec | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const draftRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = draftRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 260)}px`;
  }, [draft]);

  // En quittant la page, les suppressions en attente partent tout de suite.
  useEffect(() => {
    const waiting = pendingDeletes.current;
    return () => {
      recRef.current?.stop();
      for (const [id, timer] of waiting) {
        clearTimeout(timer);
        void deleteNoteAction(id);
      }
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
  const open = visible.find((n) => n.id === openId) ?? null;
  // Pas de portail pendant le rendu serveur (lien ?note= depuis la recherche).
  const mounted = useSyncExternalStore(noSubscribe, () => true, () => false);

  const patchLocal = useCallback((id: string, patch: Partial<Note>) => setNotes((l) => l.map((n) => (n.id === id ? { ...n, ...patch } : n))), []);

  function addTemp(note: Partial<Note>): string {
    const id = `tmp-${crypto.randomUUID()}`;
    const iso = new Date().toISOString();
    setNotes((l) => [{ id, title: "", body: "", tags: [], kind: "note", attachment_path: null, source_url: null, pinned: false, done: false, created_at: iso, updated_at: iso, ...note }, ...l]);
    return id;
  }

  async function save() {
    const text = draft.trim();
    if (!text) return;
    recRef.current?.stop();
    const wasDictated = dictated;
    setDraft("");
    setDictated(false);
    setFilter(null);
    setQuery("");
    const temp = addTemp({ title: deriveTitle(text), body: text });
    const res = await createNoteAction({ text, kind: wasDictated ? "dictee" : undefined }).catch(() => ({ error: LOST, id: undefined }));
    if (res.error || !res.id) {
      setNotes((l) => l.filter((n) => n.id !== temp));
      setDraft((d) => d || text);
      setDictated(wasDictated);
      return toast(t(res.error ?? LOST), { error: true });
    }
    patchLocal(temp, { id: res.id });
    router.refresh();
  }

  async function addPhoto(file: File) {
    const text = draft.trim();
    const fd = new FormData();
    fd.set("image", file);
    fd.set("text", text);
    setDraft("");
    const preview = URL.createObjectURL(file);
    const temp = addTemp({ title: deriveTitle(text), body: text, kind: "capture", attachment_path: "envoi", imageUrl: preview });
    const res = await createCaptureAction(fd).catch(() => ({ error: LOST, id: undefined }));
    if (res.error || !res.id) {
      setNotes((l) => l.filter((n) => n.id !== temp));
      setDraft((d) => d || text);
      URL.revokeObjectURL(preview);
      return toast(t(res.error ?? LOST), { error: true });
    }
    patchLocal(temp, { id: res.id });
    router.refresh();
  }

  function toggleDictation() {
    if (listening) return recRef.current?.stop();
    const W = window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec };
    const Ctor = W.SpeechRecognition ?? W.webkitSpeechRecognition;
    if (!Ctor) return toast(t("La dictée n'est pas disponible ici. Utilise le micro du clavier de ton téléphone."), { error: true });
    const rec = new Ctor();
    rec.lang = "fr-FR";
    rec.continuous = true;
    rec.interimResults = false;
    rec.onresult = (e) => {
      let text = "";
      for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) text += e.results[i][0].transcript;
      if (!text) return;
      setDictated(true);
      setDraft((d) => (d ? `${d.trimEnd()} ${text.trim()}` : text.trim()));
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    recRef.current = rec;
    rec.start();
    setListening(true);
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
    if (isTemp(note.id)) return;
    setOpenId(null);
    setHidden((h) => new Set(h).add(note.id));
    const show = () => setHidden((h) => new Set([...h].filter((id) => id !== note.id)));
    pendingDeletes.current.set(
      note.id,
      setTimeout(async () => {
        pendingDeletes.current.delete(note.id);
        const res = await deleteNoteAction(note.id).catch(() => ({ error: LOST }));
        if (res.error) {
          show();
          toast(t(res.error), { error: true });
        }
      }, UNDO_MS),
    );
    toast(t("Note supprimée."), {
      onAction: () => {
        clearTimeout(pendingDeletes.current.get(note.id));
        pendingDeletes.current.delete(note.id);
        show();
      },
    });
  }

  const iconBtn = "min-h-11 px-3 rounded-xl inline-flex items-center gap-2 text-[13.5px] font-semibold text-(--ep-ink)/70";

  return (
    <div className={embedded ? "pt-2 pb-16" : "page-transition mx-auto max-w-[720px] px-4 pt-6 pb-32"}>
      {!embedded && <h1 className="m-0 mb-4 text-[28px] font-extrabold tracking-tight text-(--ep-ink)">{t("Notes")}</h1>}

      <div className="rounded-[18px] p-2 bg-(--ep-s2)" style={{ border: "1px solid rgba(var(--ep-ink-rgb),0.1)" }}>
        <textarea
          ref={draftRef}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) void save();
          }}
          placeholder={listening ? t("Je t'écoute...") : t("Écris une note")}
          aria-label={t("Nouvelle note")}
          rows={2}
          autoFocus={params.get("capture") === "1"}
          className="block w-full bg-transparent border-none outline-none resize-none px-2 pt-2 text-[16px] leading-relaxed text-(--ep-ink) placeholder:text-(--ep-ink)/40"
        />
        <div className="flex items-center gap-1 mt-1">
          <button type="button" onClick={() => fileRef.current?.click()} className={iconBtn}>
            <ImagePlus size={18} aria-hidden /> {t("Photo")}
          </button>
          <button type="button" onClick={toggleDictation} aria-pressed={listening} className={iconBtn} style={listening ? { color: "var(--ep-accent-hi2)", background: "rgba(var(--ep-accent-rgb),0.14)" } : undefined}>
            {listening ? <Square size={16} fill="currentColor" aria-hidden /> : <Mic size={18} aria-hidden />} {listening ? t("Arrêter") : t("Dicter")}
          </button>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void addPhoto(f); e.target.value = ""; }} />
          <button type="button" disabled={!draft.trim()} onClick={() => void save()} data-haptic className="ml-auto min-h-11 px-4 rounded-xl text-[14px] font-extrabold bg-(--ep-accent) text-(--ep-on-accent) disabled:bg-(--ep-ink)/8 disabled:text-(--ep-ink)/35">
            {t("Enregistrer")}
          </button>
        </div>
      </div>

      {visible.length > 0 && (
        <div className="relative mt-3">
          <Search size={16} aria-hidden className="absolute left-3.5 top-1/2 -translate-y-1/2 text-(--ep-ink)/40" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("Rechercher")}
            aria-label={t("Chercher dans mes notes")}
            className="w-full h-11 rounded-[14px] pl-10 pr-11 text-[16px] text-(--ep-ink) outline-none placeholder:text-(--ep-ink)/40"
            style={{ background: "rgba(var(--ep-ink-rgb),0.06)", border: "none" }}
          />
          {query && (
            <button type="button" onClick={() => setQuery("")} aria-label={t("Effacer")} className="absolute right-0 top-0 w-11 h-11 inline-flex items-center justify-center text-(--ep-ink)/50">
              <X size={16} />
            </button>
          )}
        </div>
      )}

      {(tags.length > 0 || hasTasks) && (
        <div className="no-scrollbar flex gap-2 overflow-x-auto mt-3">
          {[...(hasTasks ? [TASKS] : []), ...tags].map((tag) => {
            const on = active === tag;
            return (
              <button key={tag} type="button" aria-pressed={on} onClick={() => setFilter(on ? null : tag)} className="flex-shrink-0 min-h-10 px-3.5 rounded-full text-[13.5px] font-semibold" style={{ background: on ? "var(--ep-ink)" : "rgba(var(--ep-ink-rgb),0.07)", color: on ? "var(--ep-bg)" : "rgba(var(--ep-ink-rgb),0.75)" }}>
                {tag === TASKS ? t("À faire") : `#${tag}`}
              </button>
            );
          })}
        </div>
      )}

      {shown.length === 0 && (
        <p className="m-0 px-6 py-12 text-center text-[15px] leading-relaxed text-(--ep-ink)/50">
          {visible.length === 0 ? t("Rien ici pour l'instant. Écris ta première note, ou ajoute une photo.") : t("Rien ne correspond.")}
        </p>
      )}

      {groups.map((g) => (
        <section key={g.label} className="mt-5">
          <h2 className="m-0 mb-1.5 px-1 text-[14px] font-bold text-(--ep-ink)/55">{t(g.label)}</h2>
          <ul className="m-0 p-0 list-none rounded-[18px] overflow-hidden bg-(--ep-s1)" style={{ border: "1px solid rgba(var(--ep-ink-rgb),0.07)" }}>
            {g.notes.map((n, i) => (
              <li key={n.id} className="flex items-stretch" style={{ borderTop: i ? "1px solid rgba(var(--ep-ink-rgb),0.07)" : undefined }}>
                {n.kind === "tache" && (
                  <button type="button" onClick={() => void update(n, { done: !n.done })} aria-label={n.done ? t("Marquer à faire") : t("Marquer fait")} aria-pressed={n.done} className="w-12 flex-shrink-0 inline-flex items-center justify-center" style={{ color: n.done ? "var(--ep-ok)" : "rgba(var(--ep-ink-rgb),0.4)" }}>
                    {n.done ? <CircleCheck size={22} /> : <Circle size={22} />}
                  </button>
                )}
                <button type="button" onClick={() => !isTemp(n.id) && setOpenId(n.id)} className={`flex-1 min-w-0 min-h-[64px] py-3 pr-3 flex items-center gap-3 text-left active:bg-(--ep-ink)/5 ${n.kind === "tache" ? "" : "pl-4"}`}>
                  <span className="flex-1 min-w-0">
                    <span className="flex items-center gap-1.5">
                      <span className="truncate text-[15.5px] font-bold text-(--ep-ink)" style={n.done ? { textDecoration: "line-through", opacity: 0.5 } : undefined}>{noteTitle(n)}</span>
                      {n.kind === "lien" && <Link2 size={14} aria-hidden className="flex-shrink-0 text-(--ep-ink)/40" />}
                    </span>
                    <span className="block truncate mt-0.5 text-[13.5px] text-(--ep-ink)/50">
                      {noteDate(n.updated_at, now)}{noteExcerpt(n) ? ` · ${noteExcerpt(n)}` : ""}
                    </span>
                  </span>
                  {n.imageUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={n.imageUrl} alt="" loading="lazy" className="w-12 h-12 flex-shrink-0 rounded-[10px] object-cover bg-(--ep-s3)" />
                  )}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}

      {connect && <div className="mt-10">{connect}</div>}

      {open && mounted && (
        <NoteEditor
          key={open.id}
          note={open}
          canScript={canScript}
          onClose={() => setOpenId(null)}
          onSaved={(patch) => patchLocal(open.id, patch)}
          onUpdate={(patch) => void update(open, patch)}
          onDelete={() => remove(open)}
        />
      )}
    </div>
  );
}

function NoteEditor({ note, canScript, onClose, onSaved, onUpdate, onDelete }: {
  note: Note;
  canScript: boolean;
  onClose: () => void;
  onSaved: (patch: Partial<Note>) => void;
  onUpdate: (patch: Partial<Pick<Note, "pinned" | "done" | "kind">>) => void;
  onDelete: () => void;
}) {
  const t = useT();
  const router = useRouter();
  const toast = useToast();
  const [text, setText] = useState(() => noteText(note));
  const [state, setState] = useState<"saved" | "saving" | "error">("saved");
  const [making, setMaking] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  // Dernier texte tapé et dernier texte connu du serveur.
  const latest = useRef(text);
  const stored = useRef(text);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const deleted = useRef(false);

  const flush = useCallback(async (): Promise<boolean> => {
    clearTimeout(timer.current);
    const body = latest.current;
    if (deleted.current || body === stored.current) return true;
    const before = stored.current;
    stored.current = body;
    const patch = { title: deriveTitle(body), body };
    setState("saving");
    onSaved({ ...patch, updated_at: new Date().toISOString() });
    const res = await updateNoteAction(note.id, patch).catch(() => ({ error: LOST }));
    if (res.error) {
      // Le texte reste à l'écran et repart à la prochaine frappe ou à la fermeture.
      if (stored.current === body) stored.current = before;
      setState("error");
      return false;
    }
    if (latest.current === body) setState("saved");
    return true;
  }, [note.id, onSaved]);
  const flushRef = useRef(flush);
  useEffect(() => {
    flushRef.current = flush;
  }, [flush]);

  useEffect(() => {
    const el = area.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [text]);

  // Appli mise en arrière-plan ou note fermée : ce qui est tapé part aussitôt.
  useEffect(() => {
    const onHide = () => document.visibilityState === "hidden" && void flushRef.current();
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("visibilitychange", onHide);
    return () => {
      document.body.style.overflow = before;
      document.removeEventListener("visibilitychange", onHide);
      void flushRef.current();
    };
  }, []);

  function type(next: string) {
    setText(next);
    latest.current = next;
    setState("saving");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void flushRef.current(), AUTOSAVE_MS);
  }

  async function close() {
    // Un échec laisse la note ouverte : fermer perdrait le texte.
    if (await flush()) return onClose();
    toast(t("Pas encore enregistré. Vérifie ta connexion puis réessaie."), { error: true });
  }

  async function toScript() {
    setMaking(true);
    await flush();
    const res = await safeAction(() => createScript({ title: (deriveTitle(latest.current) || noteTitle(note)).slice(0, 200), format: "court", content: latest.current, platform: "reel" }));
    setMaking(false);
    if (res.error || !res.id) return toast(t(res.error ?? LOST), { error: true });
    onClose();
    router.push(`/dashboard/coach/studio?onglet=scripts&script=${res.id}`);
  }

  const tool = "flex-1 min-h-[52px] px-1 rounded-xl flex flex-col items-center justify-center gap-1 text-[12px] font-semibold text-(--ep-ink)/70 disabled:opacity-40";

  // Hors de la page : une transition de page déplace les éléments « fixed ».
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={noteTitle(note)} onKeyDown={(e) => e.key === "Escape" && void close()} className="fixed inset-0 z-[900] flex sm:items-center justify-center sm:p-6">
      <div className="absolute inset-0 bg-(--ep-shade)/70 ep-fade-in" onClick={() => void close()} />
      <div className="relative w-full h-full sm:h-auto sm:max-h-[88dvh] sm:min-h-[60dvh] sm:max-w-[680px] flex flex-col bg-(--ep-bg) sm:rounded-[22px] ep-sheet-in" style={{ paddingTop: "env(safe-area-inset-top,0px)" }}>
        <div className="flex items-center gap-1 px-2 py-1.5 flex-shrink-0">
          <button type="button" onClick={() => void close()} className="min-h-11 px-2.5 rounded-xl inline-flex items-center gap-1.5 text-[15px] font-bold text-(--ep-ink)">
            <ArrowLeft size={20} aria-hidden /> {t("Notes")}
          </button>
          <span role="status" className="ml-auto pr-3 inline-flex items-center gap-1 text-[13px] font-semibold" style={{ color: state === "error" ? "var(--ep-bad)" : "rgba(var(--ep-ink-rgb),0.45)" }}>
            {state === "saved" ? <><Check size={14} aria-hidden /> {t("Enregistré")}</> : state === "saving" ? t("Enregistrement...") : t("Pas enregistré")}
          </span>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 pb-6">
          {note.imageUrl && (
            <a href={note.imageUrl} target="_blank" rel="noopener noreferrer" className="block mb-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={note.imageUrl} alt={noteTitle(note)} className="w-full max-h-[52dvh] object-contain rounded-[14px] bg-(--ep-s1)" />
            </a>
          )}
          {note.source_url && (
            <a href={note.source_url} target="_blank" rel="noopener noreferrer" className="min-h-11 inline-flex items-center gap-2 text-[14px] font-bold text-(--ep-info)">
              <Link2 size={16} aria-hidden /> {t("Ouvrir le lien")}
            </a>
          )}
          <textarea
            ref={area}
            value={text}
            onChange={(e) => type(e.target.value)}
            onBlur={() => void flush()}
            placeholder={note.imageUrl ? t("Ajoute un mot sur cette photo") : t("Écris ici")}
            aria-label={t("Contenu")}
            rows={note.imageUrl ? 3 : 10}
            className="ep-selectable block w-full bg-transparent border-none outline-none resize-none p-0 text-[17px] leading-[1.6] text-(--ep-ink) placeholder:text-(--ep-ink)/35"
          />
        </div>

        <div className="flex flex-shrink-0 px-2 pt-1.5" style={{ borderTop: "1px solid rgba(var(--ep-ink-rgb),0.08)", paddingBottom: "calc(6px + env(safe-area-inset-bottom,0px))" }}>
          <button type="button" className={tool} aria-pressed={note.pinned} onClick={() => onUpdate({ pinned: !note.pinned })}>
            {note.pinned ? <PinOff size={20} aria-hidden /> : <Pin size={20} aria-hidden />} {note.pinned ? t("Détacher") : t("Épingler")}
          </button>
          <button type="button" className={tool} aria-pressed={note.kind === "tache"} onClick={() => onUpdate(note.kind === "tache" ? { kind: note.source_url ? "lien" : note.imageUrl ? "capture" : "note", done: false } : { kind: "tache" })} style={note.kind === "tache" ? { color: "var(--ep-ink)", background: "rgba(var(--ep-ink-rgb),0.08)" } : undefined}>
            <SquareCheck size={20} aria-hidden /> {t("À faire")}
          </button>
          {canScript && (
            <button type="button" className={tool} disabled={making || !text.trim()} onClick={() => void toScript()}>
              <Clapperboard size={20} aria-hidden /> {t("En script")}
            </button>
          )}
          <button type="button" className={tool} onClick={() => { deleted.current = true; clearTimeout(timer.current); onDelete(); }}>
            <Trash2 size={20} aria-hidden /> {t("Supprimer")}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
