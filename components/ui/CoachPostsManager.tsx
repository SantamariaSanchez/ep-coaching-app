"use client";

import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { useConfirm, useToast } from "@/components/ui/ConfirmDialogProvider";
import { useHoldMenu } from "@/components/ui/useHoldMenu";
import Pic from "@/components/ui/Pic";
import Sheet from "@/components/ui/Sheet";
import type { CoachPost } from "@/utils/coach-posts";
import { safeAction } from "@/lib/safe-action";
import { timeAgo } from "@/lib/time-ago";

/** Les annonces du coach : il écrit, ses membres sont prévenues. */
export default function CoachPostsManager({ posts, viewCounts, totalMembers, createCoachPost, updateCoachPost, deleteCoachPost }: {
  posts: CoachPost[];
  viewCounts: Record<string, number>;
  totalMembers: number;
  createCoachPost: (title: string, content: string) => Promise<{ error?: string; id?: string; notifiedCount?: number }>;
  updateCoachPost: (postId: string, title: string, content: string) => Promise<{ error?: string }>;
  deleteCoachPost: (postId: string) => Promise<{ error?: string }>;
}) {
  const t = useT();
  const toast = useToast();
  const confirm = useConfirm();
  const [edit, setEdit] = useState<{ id: string | null; title: string; content: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function save() {
    if (!edit) return;
    setBusy(true);
    const res: { error?: string; notifiedCount?: number } = await safeAction(() => edit.id ? updateCoachPost(edit.id, edit.title.trim(), edit.content.trim()) : createCoachPost(edit.title.trim(), edit.content.trim()));
    setBusy(false);
    if (res.error) { toast(t(res.error), { error: true }); return; }
    toast(edit.id ? t("Enregistré") : `${t("Publié")}, ${res.notifiedCount ?? 0} ${t("prévenues")}`);
    setEdit(null);
  }
  async function remove(p: CoachPost) {
    if (!(await confirm(`${t("Supprimer")} « ${p.title} » ?`, { danger: true, confirmLabel: t("Supprimer") }))) return;
    const res = await safeAction(() => deleteCoachPost(p.id));
    if (res.error) toast(t(res.error), { error: true });
  }
  const [hold, menu] = useHoldMenu<CoachPost>((p) => ({
    title: p.title,
    actions: [
      { label: "Modifier", icon: Pencil, run: () => setEdit({ id: p.id, title: p.title, content: p.content }) },
      { label: "Supprimer", icon: Trash2, danger: true, run: () => void remove(p) },
    ],
  }));
  const write = () => setEdit({ id: null, title: "", content: "" });

  return (
    <>
      {menu}
      <div className="ep-page-head">
        <h1 className="ep-page-title">{t("Annonces")}</h1>
        {posts.length > 0 && <button type="button" className="ep-round-btn" onClick={write} aria-label={t("Nouvelle annonce")}><Plus size={22} aria-hidden /></button>}
      </div>
      {posts.length === 0 ? (
        <div className="ep-empty">
          <Pic name="messages" size={104} bare />
          <strong>{t("Écris à toutes d'un coup")}</strong>
          <button type="button" className="ep-btn-primary" onClick={write}>{t("Écrire")}</button>
        </div>
      ) : (
        <div className="ep-feed">
          {posts.map((p) => (
            <article key={p.id} {...hold(p)}>
              <h2>{p.title}</h2>
              <p>{p.content}</p>
              <small>{timeAgo(p.created_at)}, {t("lue par")} {viewCounts[p.id] ?? 0}/{totalMembers}</small>
            </article>
          ))}
        </div>
      )}
      {edit && (
        <Sheet
          label={t("Annonce")}
          onClose={() => setEdit(null)}
          footer={<button type="button" className="ep-btn-primary" style={{ width: "100%" }} disabled={busy || !edit.title.trim() || !edit.content.trim()} onClick={() => void save()}>{t(edit.id ? "Enregistrer" : "Publier")}</button>}
        >
          <input className="ep-write-title" autoFocus value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} placeholder={t("Titre")} aria-label={t("Titre")} />
          <textarea className="ep-write" rows={9} value={edit.content} onChange={(e) => setEdit({ ...edit, content: e.target.value })} placeholder={t("Ton message")} aria-label={t("Ton message")} />
        </Sheet>
      )}
    </>
  );
}
