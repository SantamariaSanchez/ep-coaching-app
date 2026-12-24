"use client";

import { useState } from "react";
import Link from "next/link";
import { ImagePlus, Loader2, X } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import Sheet from "@/components/ui/Sheet";
import type { CommunityPostType } from "@/utils/community";
import { POINTS } from "@/lib/gamification-types";

/** Écrire une victoire ou une question. */
export default function PostComposer({ type, initial, privateHref, onPosted, onClose }: {
  type: CommunityPostType;
  initial?: string;
  /** Côté cliente : la conversation avec son coach, pour ce qui est trop personnel. */
  privateHref?: string;
  onPosted: () => void;
  onClose: () => void;
}) {
  const t = useT();
  const toast = useToast();
  const [content, setContent] = useState(initial ?? "");
  const [image, setImage] = useState<{ file: File; url: string } | null>(null);
  // Jamais coché d'office : une victoire reste entre nous tant qu'elle ne
  // choisit pas de la montrer sur le site.
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const victory = type === "victory";

  async function post() {
    setBusy(true);
    const data = new FormData();
    data.append("type", type);
    data.append("content", content.trim());
    if (image) data.append("image", image.file);
    if (victory && open) data.append("is_public", "1");
    const res = await fetch("/api/community/posts", { method: "POST", body: data }).catch(() => null);
    setBusy(false);
    if (!res?.ok) {
      const json = await res?.json().catch(() => null);
      toast(t(json?.error ?? "Ça n'est pas parti. Réessaie."), { error: true });
      return;
    }
    toast(`${t("Publié")}, +${victory ? POINTS.community_victory : POINTS.community_question} ${t("points")}`);
    onPosted();
  }

  return (
    <Sheet
      label={t(victory ? "Ta victoire" : "Ta question")}
      onClose={onClose}
      footer={<button type="button" className="ep-btn-primary" style={{ width: "100%" }} disabled={!content.trim() || busy} onClick={() => void post()}>{busy ? <Loader2 size={20} className="animate-spin" aria-label={t("Envoi…")} /> : t("Publier")}</button>}
    >
      <h2 className="ep-sheet-title" style={{ paddingRight: 52 }}>{t(victory ? "Ta victoire" : "Ta question")}</h2>
      <textarea className="ep-write" rows={5} autoFocus value={content} onChange={(e) => setContent(e.target.value)} placeholder={t(victory ? "J'ai fini ma séance alors que j'avais pas envie d'y aller" : "Vous mangez quoi avant une séance le matin ?")} aria-label={t(victory ? "Ta victoire" : "Ta question")} />
      {image && (
        <div className="ep-photo" style={{ width: 132 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={image.url} alt="" />
          <button type="button" onClick={() => setImage(null)} aria-label={t("Retirer la photo")}><X size={18} aria-hidden /></button>
        </div>
      )}
      {victory ? (
        <div className="ep-group" data-inset style={{ marginTop: 14 }}>
          {!image && (
            <label className="ep-group-row" style={{ cursor: "pointer" }}>
              <ImagePlus size={21} strokeWidth={1.8} className="ep-group-icon" aria-hidden />
              <span className="ep-group-text"><strong>{t("Ajouter une photo")}</strong></span>
              <input type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) setImage({ file: f, url: URL.createObjectURL(f) }); }} />
            </label>
          )}
          <button type="button" role="switch" aria-checked={open} className="ep-group-row" onClick={() => setOpen(!open)}>
            <span className="ep-group-text"><strong>{t("La montrer sur le site")}</strong><small>{t("Avec ton prénom seulement")}</small></span>
            <span className="ep-switch" data-on={open || undefined} aria-hidden><i /></span>
          </button>
        </div>
      ) : (
        <p style={{ margin: "14px 0 0", fontSize: 15, color: "var(--ep-muted)" }}>
          {t("Tout le monde la voit.")} {privateHref && <Link href={privateHref} className="ep-link">{t("Trop perso ? Écris à ton coach")}</Link>}
        </p>
      )}
    </Sheet>
  );
}
