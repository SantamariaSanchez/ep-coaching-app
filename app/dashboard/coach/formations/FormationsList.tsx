"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ChevronRight, Eye, EyeOff, Pencil, Plus, Trash2 } from "lucide-react";
import Fab from "@/components/ui/Fab";
import Glyph from "@/components/ui/Glyph";
import Sheet from "@/components/ui/Sheet";
import { useHoldMenu } from "@/components/ui/useHoldMenu";
import { useConfirm, useToast } from "@/components/ui/ConfirmDialogProvider";
import { useT } from "@/components/i18n/I18nProvider";
import { safeAction } from "@/lib/safe-action";
import { createFormation, deleteFormation, updateFormation } from "./actions";

export interface FormationRow {
  id: string;
  title: string;
  emoji: string;
  published: boolean;
  /** Vidéos de la formation, celles en ligne, celles prêtes mais encore cachées. */
  videos: number;
  online: number;
  ready: number;
}

/** Les formations du coach : une ligne chacune, avec ce que les membres voient vraiment. */
export default function FormationsList({ initial }: { initial: FormationRow[] }) {
  const t = useT();
  const router = useRouter();
  const toast = useToast();
  const confirm = useConfirm();
  const [rows, setRows] = useState(initial);
  const [creating, setCreating] = useState(false);

  async function publish(f: FormationRow, on: boolean) {
    const put = (published: boolean) => setRows((prev) => prev.map((x) => (x.id === f.id ? { ...x, published } : x)));
    put(on);
    const r = await safeAction(async () => updateFormation(f.id, { is_published: on }));
    if (r.error) { put(!on); toast(t(r.error), { error: true }); return; }
    toast(t(on ? "En ligne" : "Repassée en brouillon"), { actionLabel: t("Annuler"), onAction: () => void publish(f, !on) });
  }

  // Supprimer emporte les vidéos et leur rangement : rien ne permet de revenir
  // en arrière, donc on demande avant.
  async function remove(f: FormationRow) {
    if (!(await confirm(t("Supprimer « {x} » et ses {n} vidéos ? C'est définitif.", { x: f.title, n: f.videos }), { confirmLabel: t("Supprimer"), danger: true }))) return;
    const before = rows;
    setRows((prev) => prev.filter((x) => x.id !== f.id));
    const r = await safeAction(async () => deleteFormation(f.id));
    if (r.error) { setRows(before); toast(t(r.error), { error: true }); }
  }

  const [hold, menu] = useHoldMenu((f: FormationRow) => ({
    title: f.title,
    actions: [
      { label: t("Modifier"), icon: Pencil, run: () => router.push(`/dashboard/coach/formations/${f.id}`) },
      f.published
        ? { label: t("Repasser en brouillon"), icon: EyeOff, run: () => void publish(f, false) }
        : { label: t("Mettre en ligne"), icon: Eye, run: () => void publish(f, true) },
      { label: t("Supprimer"), icon: Trash2, danger: true, run: () => void remove(f) },
    ],
  }));

  return (
    <>
      <div className="ep-group">
        {rows.map((f) => (
          <Link key={f.id} href={`/dashboard/coach/formations/${f.id}`} className="ep-group-row" {...hold(f)}>
            <span className="ep-group-icon" aria-hidden><Glyph value={f.emoji} /></span>
            <span className="ep-group-text">
              <strong>{f.title}</strong>
              <small>
                {f.videos === 0 ? t("Aucune vidéo pour l'instant") : <>{f.online} {t("sur")} {f.videos} {t(f.videos > 1 ? "vidéos en ligne" : "vidéo en ligne")}</>}
                {f.ready > 0 && <>, {t(f.ready > 1 ? "{n} prêtes mais cachées" : "{n} prête mais cachée", { n: f.ready })}</>}
              </small>
            </span>
            {!f.published && <span className="ep-group-side">{t("Brouillon")}</span>}
            <ChevronRight size={18} className="ep-tile-chev" aria-hidden />
          </Link>
        ))}
        {rows.length === 0 && (
          <button type="button" className="ep-group-row" onClick={() => setCreating(true)}>
            <Plus size={20} className="ep-group-icon" aria-hidden />
            <span className="ep-group-text"><strong>{t("Créer ta première formation")}</strong><small>{t("Tes vidéos YouTube rangées en modules, incluses ou vendues à part.")}</small></span>
          </button>
        )}
      </div>
      {rows.length > 0 && !creating && <Fab label={t("Nouvelle formation")} onClick={() => setCreating(true)}><Plus size={26} aria-hidden /></Fab>}
      {creating && <NewFormation onClose={() => setCreating(false)} />}
      {menu}
    </>
  );
}

function NewFormation({ onClose }: { onClose: () => void }) {
  const t = useT();
  const router = useRouter();
  const toast = useToast();
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);

  async function create() {
    if (!title.trim() || busy) return;
    setBusy(true);
    const r: { error?: string; id?: string } = await safeAction(() => createFormation(title.trim(), "📚"));
    if (r.id) { router.push(`/dashboard/coach/formations/${r.id}`); return; }
    setBusy(false);
    toast(t(r.error ?? "Ça n'a pas marché, réessaie."), { error: true });
  }

  return (
    <Sheet label={t("Nouvelle formation")} onClose={onClose} footer={<button type="button" className="ep-btn-primary" disabled={!title.trim() || busy} onClick={() => void create()}>{t("Créer")}</button>}>
      <h2 className="ep-sheet-title">{t("Nouvelle formation")}</h2>
      <input className="ep-input" style={{ marginTop: 18 }} autoFocus value={title} maxLength={120} aria-label={t("Titre")} placeholder={t("Débuter la musculation")}
        onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") void create(); }} />
    </Sheet>
  );
}
