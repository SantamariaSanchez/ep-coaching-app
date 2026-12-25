"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { useConfirm, useToast } from "@/components/ui/ConfirmDialogProvider";
import Pic from "@/components/ui/Pic";
import Sheet from "@/components/ui/Sheet";
import { useHoldMenu } from "@/components/ui/useHoldMenu";
import { EQUIPMENT_GROUPS, GYM_KIND_LABELS, GYM_TEMPLATES, equipmentLabel, type GymKind } from "@/lib/gym-equipment";
import type { PicName } from "@/lib/pics";
import { safeAction } from "@/lib/safe-action";
import type { TrainingGym } from "@/utils/training-gyms";
import { addGymPhoto, createTrainingGym, deleteGymPhoto, deleteTrainingGym, updateTrainingGym } from "@/app/actions/training-gyms";

const KIND_PIC: Record<GymKind, PicName> = { commerciale: "machine", crossfit: "kettlebell", home_gym: "haltere", poids_du_corps: "basket", custom: "machine" };

/** Ses salles. Ce qu'il y a dedans décide des exercices proposés. Le coach remplit aussi celles de sa cliente. */
export default function TrainingGymsManager({ ownerId, gyms, suggest }: {
  ownerId: string;
  gyms: TrainingGym[];
  /** Le nom donné à l'inscription, pour ne pas le redemander. */
  suggest?: string;
}) {
  const t = useT();
  const router = useRouter();
  const toast = useToast();
  const confirm = useConfirm();
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [gone, setGone] = useState<string[]>([]);
  const list = gyms.filter((g) => !gone.includes(g.id));
  const open = list.find((g) => g.id === openId);

  async function remove(g: TrainingGym) {
    if (!(await confirm(`${t("Supprimer")} « ${g.name} » ?`, { danger: true, confirmLabel: t("Supprimer") }))) return;
    setGone((x) => [...x, g.id]);
    const res = await safeAction(() => deleteTrainingGym(g.id));
    if (res.error) { setGone((x) => x.filter((id) => id !== g.id)); toast(t(res.error), { error: true }); return; }
    router.refresh();
  }

  const [hold, holdMenu] = useHoldMenu<TrainingGym>((g) => ({
    title: g.name,
    actions: [
      { label: "Modifier", icon: Pencil, run: () => setOpenId(g.id) },
      { label: "Supprimer", icon: Trash2, danger: true, run: () => void remove(g) },
    ],
  }));

  return (
    <div>
      {holdMenu}
      {list.length > 0 ? (
        <>
          <div className="ep-group" data-pics>
            {list.map((g) => (
              <button key={g.id} type="button" className="ep-group-row" {...hold(g)} onClick={() => setOpenId(g.id)}>
                <Pic name={KIND_PIC[g.kind]} size={48} />
                <span className="ep-group-text"><strong>{g.name}</strong><small>{[g.city, g.equipment.length > 0 ? `${g.equipment.length} ${t("équipements")}` : t(GYM_KIND_LABELS[g.kind])].filter(Boolean).join(" · ")}</small></span>
              </button>
            ))}
          </div>
          <button type="button" className="ep-btn-secondary w-full" style={{ marginTop: 16 }} onClick={() => setAdding(true)}><Plus size={19} aria-hidden />{t("Ajouter une salle")}</button>
        </>
      ) : (
        <div className="ep-empty">
          <Pic name="machine" size={104} bare />
          <strong>{t("Où tu t'entraînes ?")}</strong>
          <p>{t("Tu verras seulement les exercices que tu peux y faire.")}</p>
          <button type="button" className="ep-btn-primary" onClick={() => setAdding(true)}>{t("Ajouter une salle")}</button>
        </div>
      )}
      {adding && <NewGym ownerId={ownerId} suggest={list.length === 0 ? suggest : undefined} onClose={() => setAdding(false)} onMade={(id) => { setAdding(false); setOpenId(id); router.refresh(); }} />}
      {open && <GymSheet key={open.id} gym={open} onClose={() => { setOpenId(null); router.refresh(); }} />}
    </div>
  );
}

function NewGym({ ownerId, suggest, onClose, onMade }: { ownerId: string; suggest?: string; onClose: () => void; onMade: (id: string) => void }) {
  const t = useT();
  const toast = useToast();
  const [name, setName] = useState(suggest ?? "");
  const [kind, setKind] = useState<GymKind>("commerciale");
  const [busy, setBusy] = useState(false);

  async function create() {
    setBusy(true);
    const res = await safeAction(() => createTrainingGym({ ownerId, name: name.trim() || t(GYM_KIND_LABELS[kind]), kind }));
    setBusy(false);
    if (!res.id) { toast(t(res.error ?? "Ça n'a pas marché. Réessaie."), { error: true }); return; }
    onMade(res.id);
  }

  return (
    <Sheet label={t("Nouvelle salle")} onClose={onClose} footer={<button type="button" className="ep-btn-primary w-full" disabled={busy} onClick={() => void create()}>{busy ? <Loader2 size={20} className="animate-spin" aria-label={t("Enregistrement…")} /> : t("Créer")}</button>}>
      <h2 className="ep-sheet-title" style={{ paddingRight: 52 }}>{t("Nouvelle salle")}</h2>
      <div className="ep-form" style={{ marginTop: 18 }}>
        <label className="ep-field"><span>{t("Nom")}</span><input className="ep-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Basic-Fit Annecy" autoFocus={!suggest} maxLength={80} autoComplete="off" /></label>
        <div className="ep-group" data-inset data-pics role="radiogroup" aria-label={t("Genre de salle")}>
          {GYM_TEMPLATES.map((tpl) => (
            <button key={tpl.kind} type="button" role="radio" aria-checked={kind === tpl.kind} className="ep-group-row" onClick={() => setKind(tpl.kind)}>
              <Pic name={KIND_PIC[tpl.kind]} size={44} />
              <span className="ep-group-text"><strong>{t(GYM_KIND_LABELS[tpl.kind])}</strong></span>
              <span className="ep-radio" data-on={kind === tpl.kind || undefined} aria-hidden />
            </button>
          ))}
        </div>
      </div>
    </Sheet>
  );
}

function GymSheet({ gym, onClose }: { gym: TrainingGym; onClose: () => void }) {
  const t = useT();
  const toast = useToast();
  const [name, setName] = useState(gym.name);
  const [city, setCity] = useState(gym.city ?? "");
  const [have, setHave] = useState<string[]>(gym.equipment);
  const [group, setGroup] = useState("jambes");
  const [photos, setPhotos] = useState(gym.photos);
  /** Photo choisie, avec le matériel reconnu dessus : elle garde ou enlève avant d'ajouter. */
  const [shot, setShot] = useState<{ file: File; url: string; seen: string[]; keep: string[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const shown = EQUIPMENT_GROUPS.find((g) => g.key === group)!;

  async function save(patch: Parameters<typeof updateTrainingGym>[1]) {
    const res = await safeAction(() => updateTrainingGym(gym.id, patch));
    if (res.error) toast(t(res.error), { error: true });
  }
  function toggle(key: string) {
    const next = have.includes(key) ? have.filter((k) => k !== key) : [...have, key];
    setHave(next);
    void save({ equipment: next });
  }

  async function look(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    const form = new FormData();
    form.append("photo", file);
    const seen = await fetch("/api/ai/analyze-gym-photo", { method: "POST", body: form }).then((r) => r.json()).then((j: { equipment?: string[] }) => j.equipment ?? []).catch(() => [] as string[]);
    setBusy(false);
    setShot({ file, url: URL.createObjectURL(file), seen, keep: seen });
  }
  async function addShot() {
    if (!shot) return;
    setBusy(true);
    const form = new FormData();
    form.append("photo", shot.file);
    form.append("equipment", JSON.stringify(shot.keep));
    const res = await safeAction<{ error?: string; photo?: { id: string; url: string; equipment: string[] } }>(() => addGymPhoto(gym.id, form));
    setBusy(false);
    if (!res.photo) { toast(t(res.error ?? "L'envoi n'a pas marché. Réessaie."), { error: true }); return; }
    setPhotos((p) => [...p, res.photo!]);
    setHave((h) => [...new Set([...h, ...shot.keep])]);
    setShot(null);
  }
  async function dropPhoto(id: string) {
    const was = photos;
    setPhotos((p) => p.filter((x) => x.id !== id));
    const res = await safeAction(() => deleteGymPhoto(id));
    if (res.error) { setPhotos(was); toast(t(res.error), { error: true }); }
  }

  if (shot) {
    return (
      <Sheet label={t("Photo de la salle")} onClose={() => setShot(null)} footer={<button type="button" className="ep-btn-primary w-full" disabled={busy} onClick={() => void addShot()}>{busy ? <Loader2 size={20} className="animate-spin" aria-label={t("Envoi…")} /> : t("Ajouter")}</button>}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={shot.url} alt="" style={{ width: "100%", maxHeight: 320, objectFit: "cover", borderRadius: 20 }} />
        {shot.seen.length > 0 && (
          <>
            <h3 className="ep-sheet-h">{t("Reconnu sur la photo")}</h3>
            <div className="ep-chips" data-wrap>
              {shot.seen.map((k) => <button key={k} type="button" className="ep-chip ep-chip-field" aria-pressed={shot.keep.includes(k)} onClick={() => setShot({ ...shot, keep: shot.keep.includes(k) ? shot.keep.filter((x) => x !== k) : [...shot.keep, k] })}>{t(equipmentLabel(k))}</button>)}
            </div>
          </>
        )}
      </Sheet>
    );
  }

  return (
    <Sheet label={gym.name} onClose={onClose}>
      <input data-big className="ep-title-input" value={name} onChange={(e) => setName(e.target.value)} onBlur={() => name.trim() && name !== gym.name && void save({ name })} aria-label={t("Nom de la salle")} maxLength={80} />
      <input className="ep-sub-input" value={city} onChange={(e) => setCity(e.target.value)} onBlur={() => city !== (gym.city ?? "") && void save({ city })} placeholder={t("Ville")} aria-label={t("Ville")} maxLength={80} />

      <h3 className="ep-sheet-h">{t("Ce qu'il y a dedans")}</h3>
      <div className="ep-chips" style={{ marginInline: -20, paddingInline: 20 }}>
        {EQUIPMENT_GROUPS.map((g) => {
          const n = g.items.filter((i) => have.includes(i.key)).length;
          return <button key={g.key} type="button" className="ep-chip ep-chip-field" aria-pressed={group === g.key} onClick={() => setGroup(g.key)}>{t(g.label)}{n > 0 && <small style={{ opacity: 0.6 }}>{n}</small>}</button>;
        })}
      </div>
      <div className="ep-group" data-inset data-plain style={{ marginTop: 12 }}>
        {shown.items.map((i) => (
          <button key={i.key} type="button" role="checkbox" aria-checked={have.includes(i.key)} className="ep-group-row" style={{ minHeight: 50 }} onClick={() => toggle(i.key)}>
            <span className="ep-group-text"><strong>{t(i.label)}</strong></span>
            <span className="ep-radio" data-on={have.includes(i.key) || undefined} aria-hidden />
          </button>
        ))}
      </div>

      <h3 className="ep-sheet-h">{t("Photos des machines")}</h3>
      <div className="ep-photo-grid" data-three>
        {photos.map((p) => (
          <div key={p.id} className="ep-photo">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.url} alt={p.equipment.map((k) => t(equipmentLabel(k))).join(", ")} loading="lazy" />
            <button type="button" onClick={() => void dropPhoto(p.id)} aria-label={t("Supprimer la photo")}><X size={18} aria-hidden /></button>
          </div>
        ))}
        <label className="ep-photo ep-photo-add">
          {busy ? <Loader2 size={24} className="animate-spin" aria-label={t("Je regarde la photo")} /> : <Camera size={24} aria-label={t("Ajouter une photo")} />}
          <input type="file" accept="image/*" hidden disabled={busy} onChange={(e) => { void look(e.target.files?.[0]); e.target.value = ""; }} />
        </label>
      </div>
    </Sheet>
  );
}
