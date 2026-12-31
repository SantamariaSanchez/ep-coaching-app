"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { Camera, Columns2, Medal, Trash2, Video } from "lucide-react";
import { useLocale, useT } from "@/components/i18n/I18nProvider";
import { intlLocale } from "@/lib/i18n";
import { useConfirm, useToast } from "@/components/ui/ConfirmDialogProvider";
import { useHoldMenu } from "@/components/ui/useHoldMenu";
import EmbeddedVideo from "@/components/ui/EmbeddedVideo";
import MeasurementsSection, { type LogMeasurementInput } from "@/components/ui/MeasurementsSection";
import Pic from "@/components/ui/Pic";
import Sheet from "@/components/ui/Sheet";
import AddPhotosSheet, { type PhotoSend } from "@/components/photos/AddPhotosSheet";
import PhotoCompareLauncher from "@/components/photos/PhotoCompareLauncher";
import { POSING_CATEGORIES } from "@/lib/posing-data";
import { daysBetween, type PhotoSet, formatSetDate } from "@/lib/photo-sets";
import { todayInParis } from "@/lib/dates";
import { safeAction } from "@/lib/safe-action";
import type { Measurement } from "@/utils/measurements";

const PhotoComparator = dynamic(() => import("./PhotoComparator"), { ssr: false });

/** Ce qui accompagne une séance photo : la note, le retour du coach, la vidéo. */
export interface PhotoSetInfo {
  notes?: string | null;
  feedback?: string | null;
  video?: string | null;
  /** Ses propres photos : on peut les supprimer. */
  own?: { id: string; path: string }[];
}

/** Ses photos, comme une grille Instagram : la plus récente en haut. */
export default function PhotosView({ sets, videos = [], info, send, remove, compare, measures, posingCategory, competitionDate }: {
  /** De la plus ancienne à la plus récente. */
  sets: PhotoSet[];
  /** Routines filmées, sans photo. */
  videos?: PhotoSet[];
  info: Record<string, PhotoSetInfo>;
  send: PhotoSend;
  remove?: (id: string, path: string) => Promise<{ error?: string }>;
  compare: boolean;
  measures: { rows: Measurement[]; log: (input: LogMeasurementInput) => Promise<{ error?: string }>; circumferences: boolean; bodyFat: boolean } | null;
  posingCategory?: string | null;
  competitionDate?: string | null;
}) {
  const t = useT();
  const lang = intlLocale(useLocale());
  const router = useRouter();
  const toast = useToast();
  const confirm = useConfirm();
  const [adding, setAdding] = useState(false);
  const [shown, setShown] = useState<PhotoSet | null>(null);
  const [comparing, setComparing] = useState<string | null>(null);
  const [posingOpen, setPosingOpen] = useState(false);
  const [gone, setGone] = useState<string[]>([]);

  const list = sets.filter((s) => !gone.includes(s.id));
  const posing = posingCategory ? POSING_CATEGORIES[posingCategory] ?? null : null;
  const daysLeft = competitionDate ? daysBetween(todayInParis(), competitionDate) : null;

  async function del(s: PhotoSet) {
    const own = info[s.id]?.own;
    if (!remove || !own) return;
    if (!(await confirm(t(own.length > 1 ? "Supprimer ces photos ?" : "Supprimer cette photo ?"), { danger: true, confirmLabel: t("Supprimer") }))) return;
    setShown(null);
    setGone((g) => [...g, s.id]);
    for (const p of own) {
      const res = await safeAction(() => remove(p.id, p.path));
      if (res.error) { setGone((g) => g.filter((x) => x !== s.id)); toast(t(res.error), { error: true }); return; }
    }
    router.refresh();
  }

  const [hold, holdMenu] = useHoldMenu<PhotoSet>((s) => ({
    title: formatSetDate(s.date, true, lang),
    actions: [
      ...(compare && list.length > 1 ? [{ label: "Comparer", icon: Columns2, run: () => setComparing(s.id) }] : []),
      ...(info[s.id]?.own ? [{ label: "Supprimer", icon: Trash2, danger: true, run: () => void del(s) }] : []),
    ],
  }));

  const detail = shown ? info[shown.id] : null;

  return (
    <div className="page-transition ep-page-medium" style={{ padding: "16px 16px 96px" }}>
      {holdMenu}
      <div className="ep-page-head">
        <h1 className="ep-page-title">{t("Photos")}</h1>
        {list.length > 0 && <button type="button" className="ep-round-btn" aria-label={t("Ajouter des photos")} onClick={() => setAdding(true)}><Camera size={21} aria-hidden /></button>}
      </div>

      {list.length === 0 ? (
        <div className="ep-empty">
          <Pic name="photo" size={104} bare />
          <strong>{t("Ta première photo")}</strong>
          <p style={{ margin: 0, maxWidth: "32ch", color: "var(--ep-muted)" }}>{t("Dans 2 mois, t'auras de quoi comparer.")}</p>
          <button type="button" className="ep-btn-primary" onClick={() => setAdding(true)}><Camera size={19} aria-hidden /> {t("Ajouter")}</button>
        </div>
      ) : (
        <>
          {compare && <PhotoCompareLauncher sets={list} audience="self" />}
          <div className="ep-wall">
            {[...list].reverse().flatMap((s) => s.urls.map((u, i) => (
              <button key={`${s.id}-${i}`} type="button" {...hold(s)} onClick={() => setShown(s)} aria-label={`${t("Photo du")} ${formatSetDate(s.date, true, lang)}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={u} alt="" loading="lazy" />
                {i === 0 && <small>{formatSetDate(s.date, false, lang)}</small>}
              </button>
            )))}
          </div>
        </>
      )}

      {(posing || measures || videos.length > 0) && (
        <div className="ep-group ep-settings" style={{ marginTop: 28 }}>
          {measures && <MeasurementsSection measurements={measures.rows} logMeasurement={measures.log} showCircumferences={measures.circumferences} showBodyFat={measures.bodyFat} />}
          {videos.map((v) => (
            <button key={v.id} type="button" className="ep-group-row" onClick={() => setShown(v)}>
              <Video size={21} strokeWidth={1.8} className="ep-group-icon" aria-hidden />
              <span className="ep-group-text"><strong>{t("Routine")}</strong></span>
              <span className="ep-group-side">{formatSetDate(v.date, false, lang)}</span>
            </button>
          ))}
          {posing && (
            <button type="button" className="ep-group-row" onClick={() => setPosingOpen(true)}>
              <Medal size={21} strokeWidth={1.8} className="ep-group-icon" aria-hidden />
              <span className="ep-group-text"><strong>{posingCategory}</strong></span>
              {daysLeft != null && daysLeft >= 0 && <span className="ep-group-side">{daysLeft === 0 ? t("Jour J") : daysLeft < 60 ? `J-${daysLeft}` : `${Math.round(daysLeft / 30.44)} ${t("mois")}`}</span>}
            </button>
          )}
        </div>
      )}

      {adding && <AddPhotosSheet send={send} last={list.at(-1)?.urls} posing={send.kind === "coach" && !!posing} onCompare={compare && list.length > 0 ? () => setComparing("last") : undefined} onClose={() => setAdding(false)} onDone={() => { setAdding(false); router.refresh(); }} />}

      {shown && (
        <Sheet label={formatSetDate(shown.date, true, lang)} onClose={() => setShown(null)}>
          <h2 className="ep-sheet-title" style={{ paddingRight: 52 }}>{formatSetDate(shown.date, true, lang)}</h2>
          {shown.urls.length > 0 && (
            <div className="ep-reel-row">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {shown.urls.map((u, i) => <img key={i} src={u} alt={`${t("Photo")} ${i + 1}`} />)}
            </div>
          )}
          {detail?.video && <div style={{ marginTop: 14 }}><EmbeddedVideo url={detail.video} maxWidth={480} /></div>}
          {detail?.feedback && <blockquote className="ep-said"><b>{t("Ton coach")}</b>{detail.feedback}</blockquote>}
          {detail?.notes && <p style={{ margin: "14px 0 0", color: "var(--ep-muted)", whiteSpace: "pre-wrap" }}>{detail.notes}</p>}
          <div style={{ display: "flex", flexWrap: "wrap", gap: 16, marginTop: 20 }}>
            {compare && list.length > 1 && shown.urls.length > 0 && <button type="button" className="ep-btn-secondary" style={{ flex: 1 }} onClick={() => { setComparing(shown.id); setShown(null); }}><Columns2 size={18} aria-hidden /> {t("Comparer")}</button>}
            {detail?.own && <button type="button" className="ep-link-danger" onClick={() => void del(shown)}><Trash2 size={18} aria-hidden /> {t("Supprimer")}</button>}
          </div>
        </Sheet>
      )}
      {comparing && list.length > 1 && <PhotoComparator sets={list} audience="self" initialAfterId={comparing} onClose={() => setComparing(null)} />}

      {posingOpen && posing && (
        <Sheet label={posingCategory!} onClose={() => setPosingOpen(false)}>
          <h2 className="ep-sheet-title" style={{ paddingRight: 52 }}>{posingCategory}</h2>
          <ol className="ep-steps" style={{ marginTop: 16 }}>{posing.mandatory_poses.map((p) => <li key={p}>{p}</li>)}</ol>
          <h3 className="ep-sheet-h">{t("Routine")}, {posing.posing_routine.duration}</h3>
          <p style={{ margin: 0, color: "var(--ep-muted)" }}>{posing.posing_routine.instructions}</p>
          {posing.tips.map((x) => <p key={x} style={{ margin: "12px 0 0", color: "var(--ep-muted)" }}>{x}</p>)}
        </Sheet>
      )}
    </div>
  );
}
