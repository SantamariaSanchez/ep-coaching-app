"use client";

import { useState } from "react";
import { Medal, Video } from "lucide-react";
import PhotoCompareLauncher from "@/components/photos/PhotoCompareLauncher";
import DateField from "@/components/ui/DateField";
import EmbeddedVideo from "@/components/ui/EmbeddedVideo";
import Select from "@/components/ui/Select";
import Sheet from "@/components/ui/Sheet";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import { useT } from "@/components/i18n/I18nProvider";
import { CATEGORIES_BY_GENDER } from "@/lib/posing-data";
import { formatSetDate, mergePhotoSets, photoUpdateSets, type PhotoSet } from "@/lib/photo-sets";
import { safeAction } from "@/lib/safe-action";
import { safeExternalUrl } from "@/lib/sanitize";
import type { Profile } from "@/utils/auth";
import type { PhotoUpdate } from "@/utils/photos";

type ActionState = { error?: string; success?: boolean } | null;

/** Les photos de la cliente, vues par le coach : comparer, regarder, répondre. */
export default function CoachClientPhotosView({ client, photos, saveCompetitionSettings, sendPhotoFeedback, compareSets }: {
  client: Profile;
  photos: PhotoUpdate[];
  saveCompetitionSettings: (clientId: string, _prev: ActionState, formData: FormData) => Promise<ActionState>;
  sendPhotoFeedback: (photoId: string, clientId: string, _prev: ActionState, formData: FormData) => Promise<ActionState>;
  /** Séances photo (bilans + envois) ; à défaut, seulement les envois de cette page. */
  compareSets?: PhotoSet[];
}) {
  const t = useT();
  const sets = compareSets ?? mergePhotoSets(photoUpdateSets(photos));
  const firstName = (client.full_name ?? "").split(" ")[0] || null;
  // Le retour envoyé s'affiche tout de suite, sans attendre le serveur ; un
  // brouillon survit à la fermeture de la feuille.
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [open, setOpen] = useState<PhotoUpdate | null>(null);
  const [competition, setCompetition] = useState(false);
  const answerOf = (p: PhotoUpdate) => answers[p.id] ?? p.coach_feedback;
  const waiting = (p: PhotoUpdate) => !p.coach_replied_at && !answers[p.id];
  const ordered = [...photos].sort((a, b) => Number(waiting(b)) - Number(waiting(a)) || b.submitted_at.localeCompare(a.submitted_at));

  return (
    <div className="ep-stack">
      <PhotoCompareLauncher sets={sets} audience="coach" subjectName={firstName} />

      {photos.length === 0 && sets.length < 2 && (
        <div className="ep-empty"><strong>{t("Pas encore de photo")}</strong></div>
      )}

      {ordered.length > 0 && (
        <div className="ep-group" data-pics>
          {ordered.map((p) => (
            <button key={p.id} type="button" className="ep-group-row" onClick={() => setOpen(p)}>
              {p.photo_urls[0]
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={p.photo_urls[0]} alt="" loading="lazy" className="ep-thumb" />
                : <span className="ep-thumb" aria-hidden><Video size={20} /></span>}
              <span className="ep-group-text">
                <strong>{formatSetDate(p.submitted_at, true)}</strong>
                {(answerOf(p) || p.notes) && <small className="ep-clamp-2">{answerOf(p) || p.notes}</small>}
              </span>
              {waiting(p) && <span className="ep-group-side" data-tone="accent">{t("À regarder")}</span>}
            </button>
          ))}
        </div>
      )}

      <div className="ep-group ep-settings" style={{ marginTop: 14 }}>
        <button type="button" className="ep-group-row" onClick={() => setCompetition(true)}>
          <Medal size={21} strokeWidth={1.8} className="ep-group-icon" aria-hidden />
          <span className="ep-group-text"><strong>{t("Compétition")}</strong></span>
          <span className="ep-group-side">{client.competition_category || t("Aucune")}</span>
        </button>
      </div>

      {open && (
        <PhotoSheet photo={open} answer={answerOf(open)} waiting={waiting(open)} draft={drafts[open.id] ?? ""}
          onDraft={(v) => setDrafts((d) => ({ ...d, [open.id]: v }))} onClose={() => setOpen(null)}
          onSent={(v) => setAnswers((a) => ({ ...a, [open.id]: v }))}
          send={(form) => sendPhotoFeedback(open.id, client.id, null, form)} />
      )}
      {competition && <CompetitionSheet client={client} save={(form) => saveCompetitionSettings(client.id, null, form)} onClose={() => setCompetition(false)} />}
    </div>
  );
}

function PhotoSheet({ photo, answer, waiting, draft, onDraft, onSent, onClose, send }: {
  photo: PhotoUpdate; answer: string | null; waiting: boolean; draft: string;
  onDraft: (v: string) => void; onSent: (v: string) => void; onClose: () => void; send: (form: FormData) => Promise<ActionState>;
}) {
  const t = useT();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const date = formatSetDate(photo.submitted_at, true);

  async function submit() {
    const text = draft.trim();
    if (!text || busy) return;
    setBusy(true);
    const form = new FormData();
    form.set("coach_feedback", text);
    const r: { error?: string } = await safeAction(async () => (await send(form)) ?? {});
    setBusy(false);
    if (r.error) { toast(t(r.error), { error: true }); return; }
    onSent(text);
    onDraft("");
    onClose();
    toast(t("Retour envoyé"));
  }

  return (
    <Sheet label={date} onClose={onClose}
      footer={waiting ? <button type="button" className="ep-btn-primary" disabled={!draft.trim() || busy} onClick={() => void submit()}>{t("Envoyer")}</button> : undefined}>
      <h2 className="ep-sheet-title" style={{ paddingRight: 52 }}>{date}</h2>
      {photo.photo_urls.length > 0 && (
        <div className="ep-reel-row">
          {photo.photo_urls.map((u, i) => (
            <a key={u} href={safeExternalUrl(u) ?? "#"} target="_blank" rel="noopener noreferrer" style={{ display: "contents" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={u} alt={`${t("Photo")} ${i + 1}`} />
            </a>
          ))}
        </div>
      )}
      {photo.video_url
        ? <video src={photo.video_url} controls playsInline style={{ width: "100%", marginTop: 14, borderRadius: 20 }} />
        : photo.video_link && <EmbeddedVideo url={photo.video_link} maxWidth={480} />}
      {photo.drive_link && <a href={safeExternalUrl(photo.drive_link) ?? "#"} target="_blank" rel="noopener noreferrer" className="ep-tile-link">{t("Ouvrir dans Drive")}</a>}
      {photo.notes && <p className="ep-form-hint" style={{ marginTop: 14, whiteSpace: "pre-wrap" }}>{photo.notes}</p>}
      {answer && <blockquote className="ep-said"><b>{t("Ton retour")}</b>{answer}</blockquote>}
      {waiting && (
        <textarea className="ep-input ep-autogrow" rows={3} style={{ marginTop: 18 }} value={draft} maxLength={2000} onChange={(e) => onDraft(e.target.value)}
          aria-label={t("Ton retour")} placeholder={t("Ce qui a changé, et la suite")} />
      )}
    </Sheet>
  );
}

function CompetitionSheet({ client, save, onClose }: { client: Profile; save: (form: FormData) => Promise<ActionState>; onClose: () => void }) {
  const t = useT();
  const toast = useToast();
  const [category, setCategory] = useState(client.competition_category ?? "");
  const [date, setDate] = useState(client.competition_date ?? "");
  const [mode, setMode] = useState<string>(client.season_mode ?? "off_season");
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    const form = new FormData();
    form.set("competition_category", category);
    form.set("competition_date", date);
    form.set("season_mode", mode);
    const r: { error?: string } = await safeAction(async () => (await save(form)) ?? {});
    setBusy(false);
    if (r.error) { toast(t(r.error), { error: true }); return; }
    toast(t("Enregistré"));
    onClose();
  }

  return (
    <Sheet label={t("Compétition")} onClose={onClose} footer={<button type="button" className="ep-btn-primary" disabled={busy} onClick={() => void submit()}>{t("Enregistrer")}</button>}>
      <h2 className="ep-sheet-title">{t("Compétition")}</h2>
      <div className="ep-group ep-settings" data-inset style={{ marginTop: 16 }}>
        <div className="ep-group-row">
          <span className="ep-group-text"><strong>{t("Catégorie")}</strong></span>
          <Select aria-label={t("Catégorie")} value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">{t("Aucune")}</option>
            <optgroup label={t("Femmes")}>{CATEGORIES_BY_GENDER.femme.map((c) => <option key={c} value={c}>{c}</option>)}</optgroup>
            <optgroup label={t("Hommes")}>{CATEGORIES_BY_GENDER.homme.map((c) => <option key={c} value={c}>{c}</option>)}</optgroup>
          </Select>
        </div>
        <div className="ep-group-row">
          <span className="ep-group-text"><strong>{t("Date")}</strong><small>{t("À 30 jours, les photos passent à une par jour.")}</small></span>
          <DateField label={t("Date de compétition")} value={date} onChange={setDate} placeholder={t("Choisir")} />
        </div>
      </div>
      <div className="ep-seg" role="group" aria-label={t("Période")} style={{ marginTop: 16 }}>
        {[["off_season", "Hors préparation"], ["prep", "Préparation"]].map(([value, label]) => (
          <button key={value} type="button" aria-pressed={mode === value} onClick={() => setMode(value)}>{t(label)}</button>
        ))}
      </div>
    </Sheet>
  );
}
