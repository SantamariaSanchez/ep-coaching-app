"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, Pencil, Plus, Trash2 } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import { useHoldMenu } from "@/components/ui/useHoldMenu";
import CopyButton from "@/components/ui/CopyButton";
import Sheet from "@/components/ui/Sheet";
import { safeAction } from "@/lib/safe-action";
import { publishScript, reopenScript, deleteScript, updateScript } from "@/app/dashboard/coach/studio/actions";
import PostComposer from "@/components/coach/PostComposer";
import ScriptTrash from "@/components/coach/ScriptTrash";
import type { CoachScript } from "@/lib/coach-ideation";
import { getContentFormat } from "@/lib/content-formats";
import { WRITTEN_PLATFORMS, checkWrittenPost, effectiveFormat, getWrittenPlatform, type WrittenPlatform } from "@/lib/written-content";
import { ScriptBody } from "@/components/coach/ScriptFormatView";

// Même objet à chaque rendu : la comparaison plus bas bouclerait sinon.
const NONE: Record<string, number> = {};

// Posts écrits : ils ne se tournent pas. Le prochain est en grand, on copie,
// on poste, on touche « Posté », le suivant monte (24/12). Chaque ligne a les 2
// mêmes gestes, sans ouvrir le post : la coche s'allume une fois le texte copié. Il part à la
// corbeille, récupérable cinq jours. Un onglet par réseau, l'objectif du jour
// en une barre (lib/content-targets.ts), tout le détail dans la fiche.
export default function WrittenPosts({ initialPosts, publishedToday = NONE, targets = NONE, platforms }: {
  initialPosts: CoachScript[];
  publishedToday?: Record<string, number>;
  /** Objectifs du jour fixés par le coach (lib/content-targets.ts). */
  targets?: Partial<Record<string, number>>;
  /** Plateformes du coach (réglage « Mon appli »), toutes si absent. */
  platforms?: string[];
}) {
  const t = useT();
  const router = useRouter();
  const toast = useToast();
  const [all, setPosts] = useState(initialPosts);
  const posts = useMemo(() => all.filter((p) => p.status !== "publie"), [all]);
  const trashed = useMemo(() => all.filter((p) => p.status === "publie"), [all]);
  const [seen, setSeen] = useState(initialPosts);
  const [today, setToday] = useState(publishedToday);
  const [seenToday, setSeenToday] = useState(publishedToday);
  if (initialPosts !== seen) {
    setSeen(initialPosts);
    setPosts(initialPosts);
  }
  if (publishedToday !== seenToday) {
    setSeenToday(publishedToday);
    setToday(publishedToday);
  }
  const [hidden, setHidden] = useState<Set<string>>(() => new Set());
  const [open, setOpen] = useState<{ id: string; edit?: boolean } | null>(null);
  const [writing, setWriting] = useState(false);
  const [copied, setCopied] = useState<Set<string>>(() => new Set());
  const [, start] = useTransition();

  // Onglets : les types des plateformes du coach, plus tout type qui a un
  // objectif ou des posts en stock.
  // Ceux qui ont quelque chose à poster d'abord, dans un ordre fixé à l'ouverture.
  const [first] = useState(() => new Set(initialPosts.filter((p) => p.status !== "publie").map((p) => p.platform as string)));
  const tabs = useMemo(
    () => WRITTEN_PLATFORMS
      .filter((w) => !platforms?.length || platforms.includes(w.setting) || !!targets[w.id] || posts.some((p) => p.platform === w.id))
      .sort((a, b) => Number(first.has(b.id)) - Number(first.has(a.id))),
    [posts, platforms, targets, first]
  );
  // Réseaux où l'on écrit soi-même un post texte (le coach sans IA).
  const writable = WRITTEN_PLATFORMS.filter((w) => w.formats.includes("post_texte") && (!platforms?.length || platforms.includes(w.setting) || !!targets[w.id]));
  const firstWithPosts = tabs.find((w) => posts.some((p) => p.platform === w.id))?.id ?? tabs[0]?.id ?? "linkedin";
  const [tab, setTab] = useState<string>(firstWithPosts);
  const active = getWrittenPlatform(tab) ?? tabs[0];
  // Le plus ancien d'abord : on vide le stock dans l'ordre.
  const shown = posts
    .filter((p) => p.platform === active?.id && !hidden.has(p.id))
    .slice()
    .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());

  const count = (platform: string, delta: number) => setToday((prev) => ({ ...prev, [platform]: Math.max(0, (prev[platform] ?? 0) + delta) }));
  const setStatus = (id: string, status: CoachScript["status"]) => setPosts((prev) => prev.map((x) => (x.id === id ? { ...x, status, updated_at: new Date().toISOString() } : x)));

  function publish(p: CoachScript) {
    setStatus(p.id, "publie");
    count(p.platform, 1);
    start(async () => {
      const res = await safeAction(() => publishScript(p.id));
      if (res.error) {
        setStatus(p.id, p.status);
        count(p.platform, -1);
        toast(t(res.error), { error: true });
        return;
      }
      toast(t("Publié. Récupérable 5 jours dans la corbeille."), { onAction: () => reopen(p) });
    });
  }

  function reopen(p: CoachScript) {
    start(async () => {
      const res = await safeAction(() => reopenScript(p.id, "a_tourner"));
      if (res.error) return toast(t(res.error), { error: true });
      setStatus(p.id, "a_tourner");
      router.refresh(); // le compteur du jour repart du journal
      toast(t("De retour dans « À publier »."));
    });
  }

  // Suppression immédiate, « Annuler » pendant 8 secondes.
  const pendingDeletes = useRef(new Map<string, { timer: ReturnType<typeof setTimeout>; run: () => void }>());
  useEffect(() => {
    const waiting = pendingDeletes.current;
    return () => waiting.forEach(({ timer, run }) => { clearTimeout(timer); run(); });
  }, []);
  function remove(p: CoachScript) {
    setHidden((h) => new Set(h).add(p.id));
    const show = () => setHidden((h) => new Set([...h].filter((x) => x !== p.id)));
    const run = () => {
      pendingDeletes.current.delete(p.id);
      void safeAction(() => deleteScript(p.id, "autre", "Post écrit retiré sans être publié")).then((res) => {
        if (!res.error) return;
        show();
        toast(t(res.error), { error: true });
      });
    };
    pendingDeletes.current.set(p.id, { timer: setTimeout(run, 8000), run });
    toast(t("Post supprimé."), { onAction: () => { clearTimeout(pendingDeletes.current.get(p.id)?.timer); pendingDeletes.current.delete(p.id); show(); } });
  }

  const edited = (id: string, content: string) => setPosts((prev) => prev.map((x) => (x.id === id ? { ...x, content } : x)));

  const markCopied = (id: string) => setCopied((prev) => new Set(prev).add(id));
  const copyAll = (p: CoachScript) => void navigator.clipboard?.writeText(mainText(p)).then(() => { markCopied(p.id); toast(t("Copié")); }).catch(() => toast(t("Impossible de copier."), { error: true }));
  const [hold, holdMenu] = useHoldMenu<CoachScript>((p) => ({
    title: p.title,
    actions: [
      { label: "Copier", icon: Copy, run: () => copyAll(p) },
      { label: "Posté", icon: Check, run: () => publish(p) },
      { label: "Modifier", icon: Pencil, run: () => setOpen({ id: p.id, edit: true }) },
      { label: "Supprimer", icon: Trash2, danger: true, run: () => remove(p) },
    ],
  }));

  const [next, ...rest] = shown;
  const opened = open ? posts.find((p) => p.id === open.id) : undefined;
  const goal = active ? targets[active.id] ?? 0 : 0;
  const done = active ? today[active.id] ?? 0 : 0;

  return (
    <div>
      {(tabs.length > 1 || writable.length > 0) && (
        <div className="flex items-center gap-2">
          <div role="tablist" aria-label={t("Type de post")} className="ep-chips flex-1 min-w-0" style={{ marginRight: 0, paddingRight: 0 }}>
            {tabs.map((w) => {
              const stock = posts.filter((p) => p.platform === w.id && !hidden.has(p.id)).length;
              return <button key={w.id} type="button" role="tab" className="ep-chip" aria-selected={w.id === active?.id} onClick={() => setTab(w.id)}>{t(w.plural)}{stock > 0 && <> <small>{stock}</small></>}</button>;
            })}
          </div>
          {writable.length > 0 && <button type="button" className="ep-round-btn" aria-label={t("Écrire un post")} title={t("Écrire un post")} onClick={() => setWriting(true)}><Plus size={20} aria-hidden /></button>}
        </div>
      )}

      {goal > 0 && (
        <div className="ep-post-goal" aria-label={t("{n} postés sur {total} aujourd'hui", { n: done, total: goal })}>
          <span className="ep-meter" aria-hidden><i style={{ width: `${Math.min(100, (done / goal) * 100)}%` }} /></span>
          <small aria-hidden>{done}/{goal}</small>
        </div>
      )}

      {/* Le prochain à poster en grand : copier, poster, le suivant monte. */}
      {next && active ? (
        <article key={next.id} className="ep-post-next ep-fade-in">
          <button type="button" {...hold(next)} onClick={() => setOpen({ id: next.id })}>
            <span>{preview(next)}</span>
          </button>
          <footer>
            <CopyButton key={next.id} text={mainText(next)} variant="main" label={active.hasCaption ? "Copier la légende" : "Copier"} onCopied={() => markCopied(next.id)} />
            <button type="button" className="ep-btn-secondary" data-ready={copied.has(next.id) || undefined} onClick={() => publish(next)}><Check size={18} aria-hidden />{t("Posté")}</button>
          </footer>
        </article>
      ) : (
        <div className="ep-empty"><p>{t("Rien en attente.")}</p></div>
      )}

      {rest.length > 0 && (
        <ul className="ep-script-list ep-post-list">
          {rest.map((p) => (
            <li key={p.id} data-hue="sommeil">
              <button type="button" className="ep-script-open" {...hold(p)} onClick={() => setOpen({ id: p.id })}>
                <strong>{firstLine(p)}</strong>
                <span>{secondLine(p)}</span>
              </button>
              <CopyButton text={mainText(p)} variant="round" onCopied={() => markCopied(p.id)} />
              <button type="button" className="ep-post-done" data-ready={copied.has(p.id) || undefined} aria-label={t("Posté")} title={t("Posté")} onClick={() => publish(p)}><Check size={20} strokeWidth={2.4} aria-hidden /></button>
            </li>
          ))}
        </ul>
      )}
      <ScriptTrash items={trashed} onRestore={reopen} />

      {writing && <PostComposer platforms={writable} onClose={() => setWriting(false)} onSaved={() => router.refresh()} />}
      {opened && getWrittenPlatform(opened.platform) && (
        <PostSheet
          key={opened.id} post={opened} platform={getWrittenPlatform(opened.platform)!} editAtOpen={!!open?.edit}
          onClose={() => setOpen(null)} onEdited={(c) => edited(opened.id, c)}
          onPublished={() => { setOpen(null); publish(opened); }}
        />
      )}
      {holdMenu}
    </div>
  );
}

const lines = (p: CoachScript) => (p.content ?? "").split("\n").map((x) => x.trim()).filter(Boolean);
const firstLine = (p: CoachScript) => lines(p)[0] ?? p.title;
const secondLine = (p: CoachScript) => lines(p)[1] ?? "";
const preview = (p: CoachScript) => lines(p).slice(0, 5).join("\n");
const mainText = (p: CoachScript) => ((getWrittenPlatform(p.platform)?.hasCaption ? p.instagram_caption : null) ?? p.content ?? "").trim();

function PostSheet({ post, platform, editAtOpen, onClose, onPublished, onEdited }: {
  post: CoachScript;
  platform: WrittenPlatform;
  editAtOpen: boolean;
  onClose: () => void;
  onPublished: () => void;
  onEdited: (content: string) => void;
}) {
  const t = useT();
  const formatId = effectiveFormat(post.platform, post.content_format);
  const f = getContentFormat(formatId);
  const content = (post.content ?? "").trim();
  const caption = (post.instagram_caption ?? "").trim();
  const isText = f.shape === "texte";
  const [editing, setEditing] = useState(editAtOpen);
  const [draft, setDraft] = useState(content);
  const [saving, startSave] = useTransition();
  const [error, setError] = useState<string | null>(null);
  // Seul ce qui bloquerait la publication se montre.
  const problems = checkWrittenPost({ platform: post.platform, content_format: post.content_format, content: post.content, instagram_caption: post.instagram_caption }).filter((c) => c.level === "erreur");

  function save() {
    const next = draft.trim();
    if (!next || next === content) return setEditing(false);
    setError(null);
    startSave(async () => {
      const res = await safeAction(() => updateScript(post.id, { content: next }));
      if (res.error) return setError(res.error);
      onEdited(next);
      setEditing(false);
    });
  }

  return (
    <Sheet
      label={post.title}
      onClose={onClose}
      footer={editing ? (
        <div className="flex gap-2">
          <button type="button" className="ep-btn-secondary flex-1" onClick={() => { setDraft(content); setEditing(false); }}>{t("Annuler")}</button>
          <button type="button" className="ep-btn-primary flex-1" disabled={saving} onClick={save}>{t("Enregistrer")}</button>
        </div>
      ) : (
        <div className="ep-script-bar">
          <CopyButton text={mainText(post)} variant="main" label={platform.hasCaption ? "Copier la légende" : "Copier"} />
          <button type="button" className="ep-btn-secondary" onClick={onPublished}>{t("Posté")}</button>
        </div>
      )}
    >
      <div className="flex items-center gap-2" style={{ margin: "4px 0 14px" }}>
        <small className="flex-1 text-[13.5px] text-(--ep-muted) tabular-nums">{t(platform.label)}{isText && platform.maxChars ? `, ${(editing ? draft : content).trim().length}/${platform.maxChars}` : ""}</small>
        {!editing && <button type="button" className="ep-round-btn" aria-label={t("Modifier")} title={t("Modifier")} onClick={() => { setDraft(content); setEditing(true); }}><Pencil size={18} aria-hidden /></button>}
      </div>
      {problems.map((c) => <p key={c.message} className="m-0 mb-2 text-[14px] text-(--ep-bad)">{t(c.message)}</p>)}
      {editing ? (
        <textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={14} aria-label={t("Texte du post")} className="ep-input" style={{ width: "100%", resize: "vertical", fontSize: 16, lineHeight: 1.55 }} />
      ) : (
        <div className="ep-selectable ep-post-text">
          {platform.hasCaption && caption && <p>{caption}</p>}
          {isText ? <p>{content}</p> : <ScriptBody formatId={formatId} content={content} />}
        </div>
      )}
      {platform.hasCaption && !editing && content && <CopyButton text={content} label={f.shape === "slides" ? "Copier les slides" : "Copier le visuel"} />}
      {error && <p role="alert" className="m-0 mt-3 text-[14px] text-(--ep-bad)">{t(error)}</p>}
    </Sheet>
  );
}
