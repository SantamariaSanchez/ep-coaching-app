"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, Check, CircleCheck, Copy, FolderPlus, MoreHorizontal, Pencil, Search, Send, Trash2 } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast, type ToastOptions } from "@/components/ui/ConfirmDialogProvider";
import { useHoldMenu } from "@/components/ui/useHoldMenu";
import CopyButton from "@/components/ui/CopyButton";
import SwipeRow from "@/components/ui/SwipeRow";
import LiveText from "@/components/coach/LiveText";
import { networkName, ownComment, sendToNetwork } from "@/lib/post-to";
import Sheet from "@/components/ui/Sheet";
import { safeAction } from "@/lib/safe-action";
import { frenchSpaces } from "@/lib/i18n";
import { fuzzyMatchAny } from "@/lib/fuzzy-search";
import { publishScript, reopenScript, deleteScripts, restoreScripts, updateScript } from "@/app/dashboard/coach/studio/actions";
import PostComposer from "@/components/coach/PostComposer";
import { CatChips, FileSheet, PickBar } from "@/components/coach/StudioCats";
import type { BinItem } from "@/lib/script-bin";
import { postedItem } from "@/components/coach/IdeationScripts";
import { inCat, isAutoCat, type StudioChange, type StudioPrefs } from "@/lib/studio-cats";
import type { CoachScript } from "@/lib/coach-ideation";
import { getContentFormat } from "@/lib/content-formats";
import { WRITTEN_PLATFORMS, checkWrittenPost, effectiveFormat, getWrittenPlatform, type WrittenPlatform } from "@/lib/written-content";
import { ScriptBody } from "@/components/coach/ScriptFormatView";

// Même objet à chaque rendu : la comparaison plus bas bouclerait sinon.
const NONE: Record<string, number> = {};

// Posts écrits : ils ne se tournent pas. Une ligne par post, son titre et rien
// d'autre (29/12/2026, « ça sert à rien de montrer le contenu, ça prend de la
// place »). On glisse vers la droite, ou on touche puis « Publier » : le texte est
// copié, le réseau s'ouvre, le post part à la corbeille. L'objectif du jour tient
// en une barre (lib/content-targets.ts).
export default function WrittenPosts({ initialPosts, studio, onStudio, onManageCats, onBin, onCounts, searching = false, writing = false, onWriteClose, focusId, publishedToday = NONE, targets = NONE, platforms }: {
  initialPosts: CoachScript[];
  studio: StudioPrefs;
  onStudio: (c: StudioChange) => void;
  onManageCats: () => void;
  onBin: (added: BinItem[], back?: boolean) => void;
  /** Combien il en reste à poster. */
  onCounts?: (n: number) => void;
  searching?: boolean;
  /** Le bouton flottant du Studio ouvre la page blanche. */
  writing?: boolean;
  onWriteClose?: () => void;
  /** Post visé par un lien (?script=). */
  focusId?: string;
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
  const posts = useMemo(() => all.filter((p) => p.status !== "publie" && !hidden.has(p.id)), [all, hidden]);
  const [open, setOpen] = useState<{ id: string; edit?: boolean } | null>(focusId ? { id: focusId } : null);
  const [query, setQuery] = useState("");
  if (!searching && query) setQuery("");
  const [cat, setCat] = useState<string | null>(null);
  const [filing, setFiling] = useState<string[] | null>(null);
  const [picked, setPicked] = useState<Set<string> | null>(null);
  const [shown, setShown] = useState(40);
  const [, start] = useTransition();
  const todo = posts.length;
  useEffect(() => { onCounts?.(todo); }, [todo, onCounts]);

  // Un réseau n'apparaît que s'il a des posts ou un objectif ; un seul : pas de choix à faire.
  const tabs = useMemo(() => WRITTEN_PLATFORMS.filter((w) => !!targets[w.id] || all.some((p) => p.platform === w.id)), [all, targets]);
  // Réseaux où l'on écrit soi-même un post texte (le coach sans IA).
  const writable = WRITTEN_PLATFORMS.filter((w) => w.formats.includes("post_texte") && (!platforms?.length || platforms.includes(w.setting) || !!targets[w.id]));
  const [tab, setTab] = useState<string>(() => tabs.find((w) => initialPosts.some((p) => p.platform === w.id && p.status !== "publie"))?.id ?? tabs[0]?.id ?? "linkedin");
  const active = tabs.find((w) => w.id === tab) ?? tabs[0];

  const isIn = (p: CoachScript, id: string) => inCat(studio, p.id, id, false);
  const inStage = posts.filter((p) => p.platform === active?.id);
  const chips = studio.cats.filter((c) => !c.off).map((c) => ({ id: c.id, label: c.label, n: inStage.filter((p) => isIn(p, c.id)).length })).filter((c) => !isAutoCat(c.id) || c.n > 0);
  const openCat = studio.show.includes("cats") && chips.some((c) => c.id === cat) ? cat : null;
  const looking = !!query.trim();
  // Le plus ancien d'abord, on vide le stock dans l'ordre.
  const list = (looking ? posts.filter((p) => fuzzyMatchAny([p.title, p.content], query)) : inStage.filter((p) => !openCat || isIn(p, openCat)))
    .sort((a, b) => a.created_at.localeCompare(b.created_at));

  const count = (platform: string, delta: number) => setToday((prev) => ({ ...prev, [platform]: Math.max(0, (prev[platform] ?? 0) + delta) }));
  const setStatus = (ids: string[], status: CoachScript["status"]) => setPosts((prev) => prev.map((x) => (ids.includes(x.id) ? { ...x, status, updated_at: new Date().toISOString() } : x)));

  /** Copie, ouvre le réseau, range : un seul geste (lib/post-to.ts). */
  function send(p: CoachScript) {
    sendToNetwork(p.platform, mainText(p));
    const comment = ownComment(p);
    if (!comment) return publish([p], `${t("Copié")}. ${networkName(p.platform)}`);
    // Il revient de LinkedIn : le commentaire l'attend, à copier d'un toucher.
    publish([p], t("Publie, puis colle ton commentaire dessous."), {
      stay: true, actionLabel: t("Copier"),
      onAction: () => void navigator.clipboard?.writeText(comment).catch(() => {}),
    });
  }

  function publish(items: CoachScript[], said?: string, options?: ToastOptions) {
    setStatus(items.map((p) => p.id), "publie");
    for (const p of items) count(p.platform, 1);
    setPicked(null);
    start(async () => {
      for (const p of items) {
        const res = await safeAction(() => publishScript(p.id));
        if (!res.error) continue;
        setStatus([p.id], p.status);
        count(p.platform, -1);
        toast(t(res.error), { error: true });
        return;
      }
      onBin(items.map(postedItem));
      toast(said ?? t("Posté, il part à la corbeille."), options ?? { onAction: () => items.forEach(reopen) });
    });
  }

  function reopen(p: CoachScript) {
    start(async () => {
      const res = await safeAction(() => reopenScript(p.id, "a_tourner"));
      if (res.error) return toast(t(res.error), { error: true });
      setStatus([p.id], "a_tourner");
      onBin([postedItem(p)], true);
      router.refresh(); // le compteur du jour repart du journal
      toast(t("De retour dans « À poster »."));
    });
  }

  // Supprimé : à la corbeille du Studio, d'où tout se remet (lib/script-bin.ts).
  function remove(ids: string[]) {
    setHidden((h) => new Set([...h, ...ids]));
    const show = () => setHidden((h) => new Set([...h].filter((x) => !ids.includes(x))));
    setPicked(null);
    setOpen(null);
    void safeAction(() => deleteScripts(ids, "autre")).then((res) => {
      const bin = res.bin;
      if (res.error || !bin) {
        show();
        toast(t(res.error ?? "Suppression impossible, réessaie."), { error: true });
        return;
      }
      onBin(bin);
      toast(t("À la corbeille."), {
        onAction: () => void safeAction(() => restoreScripts(bin.map((x) => x.id))).then((r) => {
          if (r.error) { toast(t(r.error), { error: true }); return; }
          show();
          onBin(bin, true);
        }),
      });
    });
  }

  const edited = (id: string, content: string) => setPosts((prev) => prev.map((x) => (x.id === id ? { ...x, content } : x)));

  const copyAll = (p: CoachScript) => void navigator.clipboard?.writeText(mainText(p)).then(() => toast(t("Copié"))).catch(() => toast(t("Impossible de copier."), { error: true }));
  const [hold, holdMenu, openMenu] = useHoldMenu<CoachScript>((p) => ({
    title: p.title,
    actions: [
      { label: "Ranger dans…", icon: FolderPlus, run: () => setFiling([p.id]) },
      { label: "Posté", icon: Send, run: () => publish([p]) },
      { label: "Copier", icon: Copy, run: () => copyAll(p) },
      { label: "Modifier", icon: Pencil, run: () => setOpen({ id: p.id, edit: true }) },
      { label: "Sélectionner", icon: CircleCheck, run: () => setPicked(new Set([p.id])) },
      { label: "Supprimer", icon: Trash2, danger: true, run: () => remove([p.id]) },
    ],
  }));
  const toggle = (id: string) => setPicked((cur) => { const next = new Set(cur); if (!next.delete(id)) next.add(id); return next; });

  const opened = open ? posts.find((p) => p.id === open.id) : undefined;
  const goal = active ? targets[active.id] ?? 0 : 0;
  const done = active ? today[active.id] ?? 0 : 0;
  const toFile = filing ? posts.filter((p) => filing.includes(p.id)) : [];

  return (
    <div>
      {searching && (
        <label className="ep-searchbar" data-fine style={{ marginBottom: 12 }}>
          <Search size={18} aria-hidden />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("Rechercher")} aria-label={t("Rechercher un post")} enterKeyHint="search" autoFocus />
        </label>
      )}
      {!searching && tabs.length > 1 && (
        <div role="tablist" aria-label={t("Type de post")} className="ep-chips" data-fine style={{ marginBottom: 8 }}>
          {tabs.map((w) => <button key={w.id} type="button" role="tab" className="ep-chip" aria-selected={w.id === active?.id} onClick={() => setTab(w.id)}>{t(w.plural)}</button>)}
        </div>
      )}
      {!searching && studio.show.includes("cats") && <CatChips chips={chips} open={openCat} onOpen={setCat} onManage={onManageCats} />}

      {goal > 0 && !searching && (
        <div className="ep-post-goal" aria-label={t("{n} postés sur {total} aujourd'hui", { n: done, total: goal })}>
          <span className="ep-meter" aria-hidden><i style={{ width: `${Math.min(100, (done / goal) * 100)}%` }} /></span>
          <small aria-hidden>{done}/{goal}</small>
        </div>
      )}

      {list.length > 0 ? (
        <ul className="ep-shots" data-pick={picked ? "" : undefined}>
          <AnimatePresence initial={false}>
            {list.slice(0, shown).map((p) => {
              const on = !!picked?.has(p.id);
              const line = (
                <button type="button" className="ep-shot" {...(picked ? { "aria-pressed": on, onClick: () => toggle(p.id) } : { ...hold(p), onClick: () => setOpen({ id: p.id }) })}>
                  {picked && <i className="ep-pick" data-on={on || undefined} aria-hidden>{on && <Check size={14} strokeWidth={3} />}</i>}
                  <strong>{frenchSpaces(p.title)}</strong>
                </button>
              );
              return (
                <motion.li key={p.id} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}>
                  {picked ? <div className="ep-swipe-row">{line}</div> : <SwipeRow icon={ArrowUpRight} label={t("Publier")} onDone={() => send(p)}>{line}</SwipeRow>}
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
      ) : (
        <div className="ep-empty"><p>{looking ? t("Aucun résultat") : openCat ? t("Rien dans cette catégorie") : t("Rien en attente.")}</p></div>
      )}
      {list.length > shown && <button type="button" className="ep-btn-secondary w-full" style={{ marginTop: 14 }} onClick={() => setShown((n) => n + 40)}>{t("Voir la suite")}</button>}

      {writing && <PostComposer platforms={writable} onClose={() => onWriteClose?.()} onSaved={() => router.refresh()} />}
      {opened && getWrittenPlatform(opened.platform) && (
        <PostSheet
          key={opened.id} post={opened} platform={getWrittenPlatform(opened.platform)!} editAtOpen={!!open?.edit}
          onClose={() => setOpen(null)} onEdited={(c) => edited(opened.id, c)}
          onPublished={() => { setOpen(null); send(opened); }}
          onMenu={() => openMenu(opened)}
        />
      )}
      {holdMenu}
      {toFile.length > 0 && (
        <FileSheet scripts={toFile.map((p) => p.id)} title={toFile.length === 1 ? toFile[0].title : t("{n} posts", { n: toFile.length })} prefs={studio} groups={[]} group={null} onGroup={() => {}} isIn={(id) => toFile.every((p) => isIn(p, id))} onChange={onStudio} onClose={() => { setFiling(null); setPicked(null); }} />
      )}
      {picked && !filing && <PickBar n={picked.size} onFile={() => setFiling([...picked])} onDone={() => publish(posts.filter((p) => picked.has(p.id)))} doneLabel="Posté" onDelete={() => remove([...picked])} onClose={() => setPicked(null)} />}
    </div>
  );
}

const mainText = (p: CoachScript) => ((getWrittenPlatform(p.platform)?.hasCaption ? p.instagram_caption : null) ?? p.content ?? "").trim();

function PostSheet({ post, platform, editAtOpen, onClose, onPublished, onMenu, onEdited }: {
  post: CoachScript;
  platform: WrittenPlatform;
  editAtOpen: boolean;
  onClose: () => void;
  onPublished: () => void;
  onMenu: () => void;
  onEdited: (content: string) => void;
}) {
  const t = useT();
  const formatId = effectiveFormat(post.platform, post.content_format);
  const f = getContentFormat(formatId);
  const content = (post.content ?? "").trim();
  const caption = (post.instagram_caption ?? "").trim();
  const isText = f.shape === "texte";
  const comment = ownComment(post);
  const [editing, setEditing] = useState(editAtOpen);
  // Seul ce qui bloquerait la publication se montre.
  const problems = checkWrittenPost({ platform: post.platform, content_format: post.content_format, content: post.content, instagram_caption: post.instagram_caption }).filter((c) => c.level === "erreur");

  async function save(text: string): Promise<string | null> {
    if (!text.trim()) return null;
    onEdited(text.trim());
    return (await safeAction(() => updateScript(post.id, { content: text.trim() }))).error ?? null;
  }

  return (
    <Sheet
      label={post.title}
      onClose={onClose}
      footer={
        <div className="ep-script-bar">
          <button type="button" className="ep-round-btn" data-push onClick={onMenu} aria-label={t("Plus")}><MoreHorizontal size={22} aria-hidden /></button>
          {post.status !== "publie" && <button type="button" className="ep-script-do" onClick={onPublished}>{t("Publier")}<ArrowUpRight size={17} aria-hidden /></button>}
        </div>
      }
    >
      <div style={{ height: 30 }} aria-hidden />
      {problems.map((c) => <p key={c.message} className="m-0 mb-2 text-[14px] text-(--ep-bad)">{t(c.message)}</p>)}
      {editing ? (
        <LiveText className="petit" value={content} label={t("Texte du post")} autoFocus onSave={save} onDone={() => setEditing(false)} />
      ) : (
        <div className="ep-post-text" role="button" tabIndex={0} aria-label={t("Modifier")} onClick={() => setEditing(true)} onKeyDown={(e) => { if (e.key === "Enter") setEditing(true); }}>
          {platform.hasCaption && caption && <p>{caption}</p>}
          {isText ? <p>{content}</p> : <ScriptBody formatId={formatId} content={content} />}
        </div>
      )}
      {comment && !editing && (
        <section className="ep-sec">
          <div className="ep-sec-head"><h2>{t("Ton commentaire dessous")}</h2><CopyButton text={comment} variant="round" label="Copier" /></div>
          <div className="ep-post-text"><p>{comment}</p></div>
        </section>
      )}
      {platform.hasCaption && !editing && content && <CopyButton text={content} label={f.shape === "slides" ? "Copier les slides" : "Copier le visuel"} />}
    </Sheet>
  );
}
