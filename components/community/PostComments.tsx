"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { SendHorizontal } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import Face from "@/components/ui/Face";
import Sheet from "@/components/ui/Sheet";
import { Skeleton } from "@/components/ui/Skeleton";
import { timeAgo } from "@/lib/time-ago";
import type { CommunityComment, CommunityPost } from "@/utils/community";

/** Les réponses à un post, comme les commentaires d'un reel. */
export default function PostComments({ post, basePath, onCount, onAnswered, onClose }: {
  post: CommunityPost;
  basePath: string;
  onCount: (delta: 1 | -1) => void;
  onAnswered: () => void;
  onClose: () => void;
}) {
  const t = useT();
  const toast = useToast();
  const [list, setList] = useState<CommunityComment[] | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    fetch(`/api/community/posts/${post.id}/comments`)
      .then((r) => (r.ok ? r.json() : { comments: [] }))
      .catch(() => ({ comments: [] }))
      .then((d: { comments: CommunityComment[] }) => { if (alive) setList((sent) => [...d.comments, ...(sent ?? [])]); });
    return () => { alive = false; };
  }, [post.id]);

  // La réponse s'affiche tout de suite. Si l'envoi rate, on la retire et on
  // rend son texte à la personne.
  async function send() {
    const content = text.trim();
    if (!content || busy) return;
    const id = `envoi-${crypto.randomUUID()}`;
    setBusy(true);
    setText("");
    setList((l) => [...(l ?? []), { id, post_id: post.id, author_id: "", author_name: t("Toi"), author_role: "client", author_subscription_status: "free", author_avatar_url: null, author_points: null, content, created_at: new Date().toISOString() }]);
    onCount(1);
    requestAnimationFrame(() => end.current?.scrollIntoView({ behavior: "smooth", block: "end" }));
    const res = await fetch(`/api/community/posts/${post.id}/comments`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ content }) }).catch(() => null);
    const json = await res?.json().catch(() => null);
    setBusy(false);
    if (!res?.ok) {
      setList((l) => (l ?? []).filter((c) => c.id !== id));
      onCount(-1);
      setText((now) => now || content);
      toast(t(json?.error ?? "Ça n'est pas parti. Réessaie."), { error: true });
      return;
    }
    if (json?.autoAnswered) onAnswered();
  }

  return (
    <Sheet
      label={t("Réponses")}
      onClose={onClose}
      footer={
        <form className="ep-say" onSubmit={(e) => { e.preventDefault(); void send(); }}>
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder={t("Répondre à")+" "+post.author_name.split(" ")[0]} aria-label={t("Ta réponse")} />
          <button type="submit" disabled={!text.trim() || busy} aria-label={t("Envoyer")}><SendHorizontal size={20} aria-hidden /></button>
        </form>
      }
    >
      <h2 className="ep-sheet-title" style={{ paddingRight: 52 }}>{t("Réponses")}</h2>
      <p className="ep-sheet-sub" style={{ whiteSpace: "pre-wrap" }}>{post.content}</p>
      <div className="ep-talk">
        {!list && [0, 1].map((i) => <div key={i} className="ep-talk-one"><Skeleton className="w-9 h-9 rounded-full" /><Skeleton className="h-9 flex-1 rounded-xl" /></div>)}
        {list?.map((c) => (
          <div key={c.id} className="ep-talk-one">
            <Face name={c.author_name} src={c.author_avatar_url} size={36} />
            <p>
              <span>{c.author_id ? <Link href={`${basePath}/profile/${c.author_id}`}>{c.author_name}</Link> : <b>{c.author_name}</b>}{c.author_role === "coach" && ` ${t("Coach")}`} {timeAgo(c.created_at)}</span>
              {c.content}
            </p>
          </div>
        ))}
        {list?.length === 0 && <p style={{ padding: "18px 0", textAlign: "center", color: "var(--ep-muted)" }}>{t("Réponds-lui en premier.")}</p>}
        <div ref={end} />
      </div>
    </Sheet>
  );
}
