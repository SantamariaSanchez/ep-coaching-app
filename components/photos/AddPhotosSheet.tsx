"use client";

import { useRef, useState } from "react";
import { Camera, Loader2, Video, X } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import Sheet from "@/components/ui/Sheet";
import { createClientSupabase } from "@/lib/supabase-client";
import { safeAction } from "@/lib/safe-action";

type Result = { error?: string };
export type PhotoSend =
  | { kind: "coach"; submit: (data: FormData) => Promise<Result> }
  | { kind: "self"; upload: (data: FormData) => Promise<Result> };

const ANGLES = ["Face", "Profil", "Dos"];

// Directement vers le stockage : une action serveur refuse les gros fichiers.
// Rangé dans le dossier de la cliente, seul endroit où elle et son coach lisent.
async function store(file: File): Promise<string | null> {
  try {
    const supabase = createClientSupabase();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return null;
    const ext = file.name.split(".").pop() || (file.type.startsWith("video") ? "mp4" : "jpg");
    const path = `${user.id}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
    const { error } = await supabase.storage.from("photo-updates-media").upload(path, file, { contentType: file.type || undefined, upsert: false });
    return error ? null : path;
  } catch {
    return null;
  }
}

/** Face, profil, dos : 3 cases, dans l'ordre que lit le comparateur. */
export default function AddPhotosSheet({ send, last = [], posing, onCompare, onDone, onClose }: {
  send: PhotoSend;
  /** Ses dernières photos (face, profil, dos) : en transparence dans la case, pour reprendre la même pose au même endroit. */
  last?: string[];
  /** Prépare une compétition : elle peut aussi envoyer sa routine filmée. */
  posing: boolean;
  /** Elle a déjà des photos : elle peut comparer tout de suite. */
  onCompare?: () => void;
  onDone: () => void;
  onClose: () => void;
}) {
  const t = useT();
  const toast = useToast();
  const [files, setFiles] = useState<(File | null)[]>([null, null, null]);
  const [urls, setUrls] = useState<(string | null)[]>([null, null, null]);
  const [video, setVideo] = useState<File | null>(null);
  const [link, setLink] = useState("");
  const [routine, setRoutine] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const slot = useRef(0);

  const ready = routine ? !!video || !!link.trim() : files.some(Boolean);

  // 1 case touchée, 1 à 3 photos choisies : elles remplissent la suite.
  function pick(list: FileList | null) {
    if (!list?.length) return;
    const nextFiles = [...files], nextUrls = [...urls];
    [...list].slice(0, 3 - slot.current).forEach((f, i) => { nextFiles[slot.current + i] = f; nextUrls[slot.current + i] = URL.createObjectURL(f); });
    setFiles(nextFiles);
    setUrls(nextUrls);
  }
  function clear(i: number) {
    setFiles((p) => p.map((f, j) => (j === i ? null : f)));
    setUrls((p) => p.map((u, j) => (j === i ? null : u)));
  }

  async function save() {
    setBusy(true);
    const error = await run();
    setBusy(false);
    if (error) { toast(t(error), { error: true }); return; }
    toast(t(send.kind === "coach" ? "Envoyé à ton coach" : "Photos ajoutées"), onCompare && !routine ? { actionLabel: t("Comparer"), onAction: onCompare } : undefined);
    onDone();
  }
  async function run(): Promise<string | undefined> {
    const photos = files.filter((f): f is File => !!f);
    if (send.kind === "self") {
      // L'une après l'autre : l'heure d'envoi fait l'ordre des angles.
      for (const f of photos) {
        const data = new FormData();
        data.set("photo", f);
        data.set("notes", note.trim());
        const res = await safeAction(() => send.upload(data));
        if (res.error) return res.error;
      }
      return;
    }
    const data = new FormData();
    data.set("type", routine ? "posing_routine" : "mandatory_poses");
    data.set("notes", note.trim());
    if (routine) {
      const path = video ? await store(video) : null;
      if (video && !path) return "La vidéo n'est pas partie. Réessaie.";
      if (path) data.set("video_path", path); else data.set("video_link", link.trim());
    } else {
      const paths = await Promise.all(photos.map(store));
      if (paths.some((p) => !p)) return "Une photo n'est pas partie. Réessaie.";
      paths.forEach((p) => data.append("photo_paths", p!));
    }
    return (await safeAction(() => send.submit(data))).error;
  }

  return (
    <Sheet
      label={t("Ajouter des photos")}
      onClose={onClose}
      footer={
        <button type="button" className="ep-btn-primary" style={{ width: "100%" }} disabled={!ready || busy} onClick={() => void save()}>
          {busy ? <Loader2 size={20} className="animate-spin" aria-label={t("Envoi…")} /> : t(send.kind === "coach" ? "Envoyer à mon coach" : "Enregistrer")}
        </button>
      }
    >
      <h2 className="ep-sheet-title" style={{ paddingRight: 52 }}>{t("Tes photos du jour")}</h2>
      <p className="ep-sheet-sub">{t(last.length > 0 ? "Reprends la même pose, au même endroit, et pas juste après ta séance." : "Devant un mur vide, à la lumière du jour, et pas juste après ta séance.")}</p>
      {posing && (
        <div className="ep-seg" role="group" aria-label={t("Photos ou routine")} style={{ marginTop: 16 }}>
          <button type="button" aria-pressed={!routine} onClick={() => setRoutine(false)}>{t("Photos")}</button>
          <button type="button" aria-pressed={routine} onClick={() => setRoutine(true)}>{t("Routine")}</button>
        </div>
      )}
      {routine ? (
        <div className="ep-form" style={{ marginTop: 16 }}>
          <label className="ep-btn-secondary" style={{ cursor: "pointer" }}>
            <Video size={19} aria-hidden /> {video ? video.name : t("Choisir la vidéo")}
            <input type="file" accept="video/*" hidden onChange={(e) => setVideo(e.target.files?.[0] ?? null)} />
          </label>
          {!video && <input className="ep-input" type="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder={t("Ou colle un lien")} aria-label={t("Lien de la vidéo")} />}
        </div>
      ) : (
        <div className="ep-photo-grid" data-three style={{ marginTop: 16 }}>
          {ANGLES.map((a, i) => urls[i] ? (
            <div key={a} className="ep-photo">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={urls[i]!} alt={t(a)} />
              <button type="button" onClick={() => clear(i)} aria-label={`${t("Retirer")} ${t(a)}`}><X size={18} aria-hidden /></button>
            </div>
          ) : (
            <button key={a} type="button" className="ep-photo ep-photo-add" onClick={() => { slot.current = i; input.current?.click(); }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {last[i] && <img src={last[i]} alt="" />}
              <span><Camera size={24} strokeWidth={1.7} aria-hidden />{t(a)}</span>
            </button>
          ))}
        </div>
      )}
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden aria-label={t("Choisir des photos")} onChange={(e) => { pick(e.target.files); e.target.value = ""; }} />
      <textarea className="ep-input" rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t(send.kind === "coach" ? "Un mot pour ton coach" : "Une note")} aria-label={t("Note")} style={{ marginTop: 16 }} />
    </Sheet>
  );
}
