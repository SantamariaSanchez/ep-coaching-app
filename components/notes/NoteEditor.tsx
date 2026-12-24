"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Markdown } from "@tiptap/markdown";
import { TaskList } from "@tiptap/extension-task-list";
import { TaskItem } from "@tiptap/extension-task-item";
import { Placeholder } from "@tiptap/extensions";
import { Bold, ChevronLeft, Clapperboard, Copy, Ellipsis, Heading1, Heading2, Link2, List, ListChecks, ListOrdered, Mic, Minus, Pin, PinOff, Plus, Quote, Redo2, SmilePlus, Square, SquareCheck, Trash2, Undo2, type LucideIcon } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import Sheet from "@/components/ui/Sheet";
import { createNoteAction, updateNoteAction } from "@/app/actions/notes";
import { createScript } from "@/app/dashboard/coach/studio/actions";
import { cleanMarkdown, noteBody, noteTitle, splitIcon, toMarkdown, type Note } from "@/lib/note-text";
import { safeAction } from "@/lib/safe-action";
import { useDictation } from "./useDictation";

// La page d'une note, comme dans Notion : une icône, un grand titre, puis des
// blocs. « / » ou « + » ajoute un bloc, tout s'enregistre pendant la frappe.
// Le texte est gardé en Markdown (lib/note-text.ts).

const AUTOSAVE_MS = 700;
const LOST = "Connexion perdue, réessaie.";
const ICONS = "💪 🏋️ 🏃 🧘 🚶 🔥 ⚡ 🎯 🏆 📈 🍽️ 🍓 🥑 🍗 🍚 🥗 🛒 💧 ☕ 😴 🌙 ☀️ 🩺 ❤️ 💡 📝 📚 🎬 🎥 📱 💬 📣 💼 💰 🗓️ ✅ ⏰ 📍 🧠 ⭐ 🚀 🎁 ✈️ 🏠 🎵 👟 📸 🌸".split(" ");

type Block = { id: string; label: string; words: string; icon: LucideIcon; run: (e: Editor) => void };
const BLOCKS: Block[] = [
  { id: "cases", label: "Cases à cocher", words: "todo tache liste cocher", icon: ListChecks, run: (e) => e.chain().focus().toggleTaskList().run() },
  { id: "titre", label: "Titre", words: "h1 grand", icon: Heading1, run: (e) => e.chain().focus().toggleHeading({ level: 1 }).run() },
  { id: "sous-titre", label: "Sous-titre", words: "h2 petit", icon: Heading2, run: (e) => e.chain().focus().toggleHeading({ level: 2 }).run() },
  { id: "liste", label: "Liste", words: "puces points", icon: List, run: (e) => e.chain().focus().toggleBulletList().run() },
  { id: "numeros", label: "Numéros", words: "liste ordre 123", icon: ListOrdered, run: (e) => e.chain().focus().toggleOrderedList().run() },
  { id: "citation", label: "Citation", words: "quote", icon: Quote, run: (e) => e.chain().focus().toggleBlockquote().run() },
  { id: "trait", label: "Séparateur", words: "ligne trait", icon: Minus, run: (e) => e.chain().focus().setHorizontalRule().run() },
];
const flat = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Le « /mot » en cours de frappe, seul au début de son bloc. */
function slashAt(e: Editor): { query: string; from: number; to: number } | null {
  const { $from, empty } = e.state.selection;
  if (!empty || !$from.parent.isTextblock) return null;
  const m = $from.parent.textBetween(0, $from.parentOffset, "\n", " ").match(/^\/([\p{L}\d-]*)$/u);
  return m ? { query: m[1], from: $from.pos - m[0].length, to: $from.pos } : null;
}

export default function NoteEditor({ note, canScript, onClose, onCreated, onSaved, onUpdate, onDelete }: {
  /** null : page vierge, créée au premier mot. */
  note: Note | null;
  canScript: boolean;
  onClose: () => void;
  onCreated: (n: Pick<Note, "id" | "title" | "body">) => void;
  onSaved: (id: string, patch: Partial<Note>) => void;
  onUpdate: (patch: Partial<Pick<Note, "pinned" | "done" | "kind">>) => void;
  onDelete: () => void;
}) {
  const t = useT();
  const router = useRouter();
  const toast = useToast();
  const [start] = useState(() => {
    const named = note ? (note.title.trim() && !/^(capture|photo|note)$/i.test(note.title.trim()) ? note.title.trim() : "") : "";
    return { ...splitIcon(named), body: note ? toMarkdown(noteBody(note)) : "" };
  });
  const [icon, setIcon] = useState(start.icon);
  const [title, setTitle] = useState(start.title);
  const [failed, setFailed] = useState(false);
  const [sheet, setSheet] = useState<"menu" | "icon" | null>(null);
  const [adding, setAdding] = useState(false);
  const [making, setMaking] = useState(false);
  const page = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLTextAreaElement>(null);

  const id = useRef(note?.id ?? null);
  const live = useRef({ icon: start.icon, title: start.title, body: start.body });
  const compose = useCallback(() => `${live.current.icon ? `${live.current.icon} ` : ""}${live.current.title.trim()}`.trim(), []);
  const stored = useRef(JSON.stringify([`${start.icon ? `${start.icon} ` : ""}${start.title}`, start.body]));
  const running = useRef<Promise<boolean> | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const gone = useRef(false);
  const cb = useRef({ onCreated, onSaved });
  useEffect(() => { cb.current = { onCreated, onSaved }; });

  // Un enregistrement à la fois : la création rend l'identifiant dont les
  // suivants ont besoin.
  const flush = useCallback(async (): Promise<boolean> => {
    clearTimeout(timer.current);
    while (running.current) await running.current;
    const head = compose(), body = live.current.body;
    const key = JSON.stringify([head, body]);
    if (gone.current || key === stored.current || (!id.current && !head && !body)) return true;
    const job = (async () => {
      const res = id.current
        ? await updateNoteAction(id.current, { title: head, body }).catch(() => ({ error: LOST }))
        : await createNoteAction({ text: head ? `${head}\n\n${body}` : body }).catch(() => ({ error: LOST, id: undefined }));
      if (res.error) { setFailed(true); return false; }
      setFailed(false);
      stored.current = key;
      if (id.current) cb.current.onSaved(id.current, { title: head, body, updated_at: new Date().toISOString() });
      else if ("id" in res && res.id) { id.current = res.id; cb.current.onCreated({ id: res.id, title: head, body }); }
      return true;
    })();
    running.current = job;
    return job.finally(() => { running.current = null; });
  }, [compose]);
  const touch = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), AUTOSAVE_MS);
  }, [flush]);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2, 3] }, link: { openOnClick: true, autolink: true } }),
      TaskList,
      TaskItem.configure({ nested: true }),
      Markdown,
      Placeholder.configure({ placeholder: ({ node }) => (node.type.name === "heading" ? t("Titre") : t("Écris, ou tape /")) }),
    ],
    content: start.body,
    contentType: "markdown",
    immediatelyRender: false,
    editorProps: { attributes: { class: "ep-doc ep-selectable", "aria-label": t("Contenu"), role: "textbox", "aria-multiline": "true" } },
    onUpdate: ({ editor: e }) => { live.current.body = cleanMarkdown(e.getMarkdown()); touch(); },
  });
  const ui = useEditorState({
    editor,
    selector: ({ editor: e }) => (e ? {
      slash: slashAt(e),
      bold: e.isActive("bold"),
      cases: e.isActive("taskList"),
      liste: e.isActive("bulletList"),
      titre: e.isActive("heading"),
      undo: e.can().undo(),
      redo: e.can().redo(),
    } : null),
  });
  const { listening, toggle: dictate } = useDictation((text) => editor?.chain().focus().insertContent(`${text} `).run());

  const slash = ui?.slash ?? null;
  const found = adding ? BLOCKS : slash ? BLOCKS.filter((b) => flat(`${b.label} ${b.words}`).split(" ").some((w) => w.startsWith(flat(slash.query)))) : [];
  function add(b: Block) {
    if (!editor) return;
    if (slash) editor.chain().focus().deleteRange({ from: slash.from, to: slash.to }).run();
    b.run(editor);
    setAdding(false);
    navigator.vibrate?.(6);
  }

  useEffect(() => {
    const el = area.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [title]);

  // Le clavier du téléphone réduit la partie visible : la barre d'outils reste
  // posée juste au-dessus. En arrière-plan, le texte tapé part aussitôt.
  useEffect(() => {
    const vv = window.visualViewport;
    const fit = () => {
      if (!page.current || !vv) return;
      page.current.style.setProperty("--vh", `${vv.height}px`);
      page.current.style.setProperty("--vt", `${vv.offsetTop}px`);
      page.current.toggleAttribute("data-typing", window.innerHeight - vv.height > 120);
    };
    fit();
    vv?.addEventListener("resize", fit);
    vv?.addEventListener("scroll", fit);
    const onHide = () => { if (document.visibilityState === "hidden") void flush(); };
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("visibilitychange", onHide);
    return () => {
      vv?.removeEventListener("resize", fit);
      vv?.removeEventListener("scroll", fit);
      document.body.style.overflow = before;
      document.removeEventListener("visibilitychange", onHide);
      void flush();
    };
  }, [flush]);

  async function close() {
    // Un échec laisse la page ouverte : fermer perdrait le texte.
    if (await flush()) { onClose(); return; }
    toast(t("Pas encore enregistré. Vérifie ta connexion puis réessaie."), { error: true });
  }
  async function toScript() {
    setMaking(true);
    await flush();
    const name = live.current.title.trim() || (note ? noteTitle(note) : t("Note"));
    const res = await safeAction(() => createScript({ title: name.slice(0, 200), format: "court", content: live.current.body, platform: "reel" }));
    setMaking(false);
    if (res.error || !res.id) { toast(t(res.error ?? LOST), { error: true }); return; }
    onClose();
    router.push(`/dashboard/coach/studio?onglet=scripts&script=${res.id}`);
  }
  async function copy() {
    setSheet(null);
    try { await navigator.clipboard.writeText([compose(), editor?.getText({ blockSeparator: "\n" }) ?? ""].filter(Boolean).join("\n\n")); toast(t("Copié")); } catch { /* presse-papiers refusé */ }
  }
  function pickIcon(v: string | null) {
    setIcon(v);
    live.current.icon = v;
    setSheet(null);
    touch();
  }

  const isTask = note?.kind === "tache";
  const tool = (label: string, Icon: LucideIcon, run: () => void, on = false, disabled = false) => (
    <button type="button" aria-label={t(label)} title={t(label)} aria-pressed={on} disabled={disabled} onPointerDown={(e) => e.preventDefault()} onClick={run}><Icon size={21} aria-hidden /></button>
  );

  // Hors de la page : une transition de page déplace les éléments « fixed ».
  return createPortal(
    <div ref={page} role="dialog" aria-modal="true" aria-label={title || t("Nouvelle note")} className="ep-nb" onKeyDown={(e) => { if (e.key !== "Escape") return; if (adding) setAdding(false); else if (!sheet) void close(); }}>
      <div className="ep-nb-bar">
        <button type="button" className="ep-round-btn" onClick={() => void close()} aria-label={t("Retour")}><ChevronLeft size={24} aria-hidden /></button>
        <span role="status" className="ep-nb-state">{failed ? t("Pas enregistré") : ""}</span>
        {note && <button type="button" className="ep-round-btn" data-on={note.pinned || undefined} onClick={() => onUpdate({ pinned: !note.pinned })} aria-label={t(note.pinned ? "Détacher" : "Épingler")}>{note.pinned ? <PinOff size={20} aria-hidden /> : <Pin size={20} aria-hidden />}</button>}
        {note && <button type="button" className="ep-round-btn" onClick={() => setSheet("menu")} aria-label={t("Plus")}><Ellipsis size={22} aria-hidden /></button>}
      </div>

      <div className="ep-nb-page" onClick={(e) => { if (e.target === e.currentTarget) editor?.commands.focus("end"); }}>
        <button type="button" className="ep-nb-icon" onClick={() => setSheet("icon")} aria-label={t("Icône")}>{icon ?? <SmilePlus size={24} aria-hidden />}</button>
        <textarea
          ref={area}
          rows={1}
          data-big
          maxLength={180}
          autoFocus={!note}
          value={title}
          placeholder={t("Sans titre")}
          aria-label={t("Titre")}
          onChange={(e) => { const v = e.target.value.replace(/\n/g, " "); setTitle(v); live.current.title = v; touch(); }}
          onKeyDown={(e) => { if (e.key === "Enter" || (e.key === "ArrowDown" && e.currentTarget.selectionStart === title.length)) { e.preventDefault(); editor?.commands.focus("start"); } }}
        />
        {note?.source_url && <a href={note.source_url} target="_blank" rel="noopener noreferrer" className="ep-chip" style={{ alignSelf: "flex-start" }}><Link2 size={16} aria-hidden />{note.source_url.replace(/^https?:\/\/(www\.)?/, "").slice(0, 34)}</a>}
        {note?.imageUrl && (
          <a href={note.imageUrl} target="_blank" rel="noopener noreferrer">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={note.imageUrl} alt={title} />
          </a>
        )}
        <EditorContent editor={editor} />
      </div>

      {(found.length > 0) && (
        <div className="ep-nb-blocks ep-glass" role="menu">
          {found.map((b) => <button key={b.id} type="button" role="menuitem" onPointerDown={(e) => e.preventDefault()} onClick={() => add(b)}><b.icon size={20} aria-hidden />{t(b.label)}</button>)}
        </div>
      )}
      <div className="ep-nb-tools ep-glass" role="toolbar" aria-label={t("Mise en forme")}>
        {tool("Ajouter un bloc", Plus, () => setAdding((v) => !v), adding)}
        {tool("Cases à cocher", ListChecks, () => add(BLOCKS[0]), ui?.cases)}
        {tool("Liste", List, () => add(BLOCKS[3]), ui?.liste)}
        {tool("Titre", Heading1, () => add(BLOCKS[1]), ui?.titre)}
        {tool("Gras", Bold, () => editor?.chain().focus().toggleBold().run(), ui?.bold)}
        {tool(listening ? "Arrêter" : "Dicter", listening ? Square : Mic, dictate, listening)}
        {tool("Annuler", Undo2, () => editor?.chain().focus().undo().run(), false, !ui?.undo)}
        {tool("Rétablir", Redo2, () => editor?.chain().focus().redo().run(), false, !ui?.redo)}
      </div>

      {sheet === "icon" && (
        <Sheet label={t("Icône")} onClose={() => setSheet(null)}>
          <div className="ep-emoji">{ICONS.map((e) => <button key={e} type="button" aria-pressed={e === icon} onClick={() => pickIcon(e)}>{e}</button>)}</div>
          {icon && <button type="button" className="ep-link-danger" onClick={() => pickIcon(null)}><Trash2 size={18} aria-hidden />{t("Retirer")}</button>}
        </Sheet>
      )}
      {sheet === "menu" && note && (
        <Sheet label={t("Plus")} onClose={() => setSheet(null)}>
          <div className="ep-group ep-settings" data-inset style={{ paddingTop: 30 }}>
            <button type="button" className="ep-group-row" onClick={() => { setSheet(null); onUpdate(isTask ? { kind: note.source_url ? "lien" : note.imageUrl ? "capture" : "note", done: false } : { kind: "tache" }); }}><SquareCheck size={21} aria-hidden /><span className="ep-group-text"><strong>{t(isTask ? "Plus à faire" : "À faire")}</strong></span></button>
            {canScript && <button type="button" className="ep-group-row" disabled={making} onClick={() => void toScript()}><Clapperboard size={21} aria-hidden /><span className="ep-group-text"><strong>{t("En faire un script")}</strong></span></button>}
            <button type="button" className="ep-group-row" onClick={() => void copy()}><Copy size={21} aria-hidden /><span className="ep-group-text"><strong>{t("Copier")}</strong></span></button>
            <button type="button" className="ep-group-row" onClick={() => { gone.current = true; clearTimeout(timer.current); onDelete(); }}><Trash2 size={21} aria-hidden style={{ color: "var(--ep-bad)" }} /><span className="ep-group-text"><strong style={{ color: "var(--ep-bad)" }}>{t("Supprimer")}</strong></span></button>
          </div>
        </Sheet>
      )}
    </div>,
    document.body,
  );
}
