"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { BookmarkPlus, CircleCheck, Heart, MessageCircle, Plus, Trash2 } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { useConfirm, useToast } from "@/components/ui/ConfirmDialogProvider";
import { useHoldMenu } from "@/components/ui/useHoldMenu";
import Face from "@/components/ui/Face";
import Pic from "@/components/ui/Pic";
import PostComments from "@/components/community/PostComments";
import PostComposer from "@/components/community/PostComposer";
import { saveQuestionAsNote } from "@/app/dashboard/coach/studio/actions";
import { safeAction } from "@/lib/safe-action";
import { timeAgo } from "@/lib/time-ago";
import type { CommunityPost, CommunityPostType } from "@/utils/community";

/** Une photo qui ne s'ouvre plus disparaît, au lieu d'une image cassée. */
function FeedPhoto({ src, alt }: { src: string; alt: string }) {
  const [broken, setBroken] = useState(false);
  if (broken) return null;
  // Une page déjà affichée a pu rater la photo avant que React écoute l'erreur.
  // eslint-disable-next-line @next/next/no-img-element
  return <img ref={(el) => { if (el?.complete && el.naturalWidth === 0 && el.currentSrc) setBroken(true); }} src={src} alt={alt} loading="lazy" onError={() => setBroken(true)} />;
}

/** Le fil : un visage, une phrase, une photo. Le reste dans l'appui long. */
export default function CommunityFeed({ type, initialPosts, initialNextCursor, isCoach, canWriteCoach = false, isPlatformOwner = false, currentUserId, initialShareText }: {
  type: CommunityPostType;
  initialPosts: CommunityPost[];
  initialNextCursor: string | null;
  isCoach: boolean;
  /** Sans coach, on n'envoie personne vers une messagerie fermée. */
  canWriteCoach?: boolean;
  isPlatformOwner?: boolean;
  currentUserId?: string | null;
  initialShareText?: string;
}) {
  const t = useT();
  const toast = useToast();
  const confirm = useConfirm();
  const [posts, setPosts] = useState(initialPosts);
  const [cursor, setCursor] = useState(initialNextCursor);
  const [writing, setWriting] = useState(!!initialShareText);
  const [talk, setTalk] = useState<string | null>(null);
  const loading = useRef(false);
  const sentinel = useRef<HTMLDivElement>(null);
  const basePath = isCoach ? "/dashboard/coach" : "/dashboard/client";
  const victory = type === "victory";

  const patch = (id: string, change: (p: CommunityPost) => Partial<CommunityPost>) => setPosts((l) => l.map((p) => (p.id === id ? { ...p, ...change(p) } : p)));

  const more = useCallback(async () => {
    if (loading.current || !cursor) return;
    loading.current = true;
    const res = await fetch(`/api/community/posts?type=${type}&cursor=${encodeURIComponent(cursor)}`).catch(() => null);
    if (res?.ok) {
      const data = await res.json();
      setPosts((l) => [...l, ...data.posts]);
      setCursor(data.nextCursor);
    }
    loading.current = false;
  }, [cursor, type]);

  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    const seen = new IntersectionObserver(([e]) => { if (e.isIntersecting) void more(); }, { rootMargin: "400px" });
    seen.observe(el);
    return () => seen.disconnect();
  }, [more]);

  async function reload() {
    setWriting(false);
    const res = await fetch(`/api/community/posts?type=${type}`).catch(() => null);
    if (!res?.ok) return;
    const data = await res.json();
    setPosts(data.posts);
    setCursor(data.nextCursor);
  }

  async function like(post: CommunityPost) {
    navigator.vibrate?.(6);
    const before = { reacted_by_me: post.reacted_by_me, reaction_count: post.reaction_count };
    patch(post.id, () => ({ reacted_by_me: !before.reacted_by_me, reaction_count: before.reaction_count + (before.reacted_by_me ? -1 : 1) }));
    const res = await fetch(`/api/community/posts/${post.id}/reactions`, { method: "POST" }).catch(() => null);
    if (!res?.ok) { patch(post.id, () => before); return; }
    const data = await res.json();
    patch(post.id, () => ({ reacted_by_me: data.reacted, reaction_count: data.count }));
  }

  async function answered(post: CommunityPost) {
    const status = post.status === "answered" ? "open" : "answered";
    patch(post.id, () => ({ status }));
    const res = await fetch(`/api/community/posts/${post.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }) }).catch(() => null);
    if (!res?.ok) { patch(post.id, () => ({ status: post.status })); toast(t("Ça n'a pas marché. Réessaie."), { error: true }); }
  }

  async function keep(post: CommunityPost) {
    const res = await safeAction(() => saveQuestionAsNote(post.content));
    toast(t(res.error ?? "Dans tes notes"), res.error ? { error: true } : undefined);
  }

  async function remove(post: CommunityPost) {
    if (!(await confirm(t("Supprimer ce post ?"), { danger: true, confirmLabel: t("Supprimer") }))) return;
    const all = posts;
    setPosts((l) => l.filter((p) => p.id !== post.id));
    const res = await fetch(`/api/community/posts/${post.id}`, { method: "DELETE" }).catch(() => null);
    if (!res?.ok) { setPosts(all); toast(t("Ça n'a pas marché. Réessaie."), { error: true }); }
  }

  // Supprimer : ses propres posts, et tous pour le fondateur.
  const [hold, menu] = useHoldMenu<CommunityPost>((p) => ({
    title: p.author_name,
    actions: [
      { label: "Répondre", icon: MessageCircle, run: () => setTalk(p.id) },
      isCoach && p.type === "question" && { label: p.status === "answered" ? "Pas encore répondu" : "C'est répondu", icon: CircleCheck, run: () => void answered(p) },
      isCoach && { label: "Garder en note", icon: BookmarkPlus, run: () => void keep(p) },
      (isPlatformOwner || currentUserId === p.author_id) && { label: "Supprimer", icon: Trash2, danger: true, run: () => void remove(p) },
    ],
  }));
  const open = posts.find((p) => p.id === talk);

  return (
    <>
      {menu}
      {/* L'onglet du haut dit déjà le nom de la page. */}
      <h1 className="sr-only">{t(victory ? "Victoires" : "Questions")}</h1>
      <div className="ep-page-head" style={{ justifyContent: "flex-end", margin: posts.length > 0 ? undefined : 0 }}>
        {posts.length > 0 && <button type="button" className="ep-round-btn" onClick={() => setWriting(true)} aria-label={t(victory ? "Partager une victoire" : "Poser une question")}><Plus size={22} aria-hidden /></button>}
      </div>

      {posts.length === 0 ? (
        <div className="ep-empty">
          <Pic name={victory ? "trophee" : "messages"} size={104} bare />
          <strong>{t(victory ? "Partage la première" : "Pose la première")}</strong>
          <p style={{ margin: 0, maxWidth: "32ch", color: "var(--ep-muted)" }}>{t(victory ? "Une séance finie alors que t'avais pas envie, ça compte." : "Y'a pas de question bête.")}</p>
          <button type="button" className="ep-btn-primary" onClick={() => setWriting(true)}>{t("Écrire")}</button>
        </div>
      ) : (
        <div className="ep-feed">
          {posts.map((p) => (
            <article key={p.id} {...hold(p)}>
              <header>
                <Link href={`${basePath}/profile/${p.author_id}`} aria-label={p.author_name}><Face name={p.author_name} src={p.author_avatar_url} /></Link>
                <span><Link href={`${basePath}/profile/${p.author_id}`}>{p.author_name}</Link><small suppressHydrationWarning>{p.author_role === "coach" ? `${t("Coach")}, ` : ""}{timeAgo(p.created_at)}</small></span>
                {p.type === "question" && p.status === "answered" && <CircleCheck size={20} className="ep-feed-ok" aria-label={t("Répondu")} />}
              </header>
              <p>{p.content}</p>
              {p.image_url && <FeedPhoto src={p.image_url} alt={`${t("Photo de")} ${p.author_name}`} />}
              <footer>
                <button type="button" aria-pressed={p.reacted_by_me} aria-label={t("Bravo")} onClick={() => void like(p)}><Heart size={24} strokeWidth={1.8} fill={p.reacted_by_me ? "currentColor" : "none"} aria-hidden />{p.reaction_count > 0 && p.reaction_count}</button>
                <button type="button" aria-label={t("Réponses")} onClick={() => setTalk(p.id)}><MessageCircle size={23} strokeWidth={1.8} aria-hidden />{p.comment_count > 0 && p.comment_count}</button>
              </footer>
            </article>
          ))}
          <div ref={sentinel} style={{ height: 1 }} />
        </div>
      )}

      {writing && <PostComposer type={type} initial={initialShareText} privateHref={canWriteCoach ? `${basePath}/messages` : undefined} onPosted={() => void reload()} onClose={() => setWriting(false)} />}
      {open && (
        <PostComments
          post={open}
          basePath={basePath}
          onCount={(d) => patch(open.id, (p) => ({ comment_count: Math.max(0, p.comment_count + d) }))}
          onAnswered={() => patch(open.id, () => ({ status: "answered" }))}
          onClose={() => setTalk(null)}
        />
      )}
    </>
  );
}
