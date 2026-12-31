"use client";

import { useEffect, useState } from "react";
import { ChevronRight, Download, Share } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import Pic from "@/components/ui/Pic";
import Sheet from "@/components/ui/Sheet";
import { todayInParis } from "@/lib/dates";
import { YEAR_CARD_MIN_SESSIONS, yearToShow } from "@/lib/year-card";

/** Autour du nouvel an : son année à la salle, en image à poster. Rien le reste du temps. */
export default function YearCardRow({ sessions }: { sessions: { session_date: string; is_completed: boolean }[] }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const year = yearToShow(todayInParis());
  const done = year ? sessions.filter((s) => s.is_completed && s.session_date.startsWith(`${year}-`)).length : 0;
  if (!year || done < YEAR_CARD_MIN_SESSIONS) return null;
  const title = t("Mon année {y}").replace("{y}", String(year));

  return (
    <div className="ep-group mb-8">
      <button type="button" className="ep-group-row" onClick={() => setOpen(true)}>
        <Pic name="fete" size={44} />
        <span className="ep-group-text"><strong>{title}</strong><small>{t("Une image à poster en story")}</small></span>
        <ChevronRight size={18} className="ep-tile-chev" aria-hidden />
      </button>
      {open && <YearSheet title={title} year={year} onClose={() => setOpen(false)} />}
    </div>
  );
}

function YearSheet({ title, year, onClose }: { title: string; year: number; onClose: () => void }) {
  const t = useT();
  const toast = useToast();
  const [image, setImage] = useState<{ file: File; url: string } | null>(null);

  // L'image est prête avant le tap : l'iPhone refuse un partage qui attend le réseau.
  useEffect(() => {
    let url = "";
    let gone = false;
    fetch("/api/client/year-card")
      .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(String(r.status)))))
      .then((blob) => {
        if (gone) return;
        url = URL.createObjectURL(blob);
        setImage({ file: new File([blob], `mon-annee-${year}.png`, { type: "image/png" }), url });
      })
      .catch(() => { if (!gone) { toast(t("L'image n'a pas pu se faire."), { error: true }); onClose(); } });
    return () => { gone = true; if (url) URL.revokeObjectURL(url); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- une seule image par ouverture
  }, [year]);

  const canShare = !!image && !!navigator.canShare?.({ files: [image.file] });
  function send() {
    if (!image) return;
    if (canShare) { void navigator.share({ files: [image.file] }).catch(() => {}); return; }
    const a = document.createElement("a");
    a.href = image.url;
    a.download = image.file.name;
    a.click();
  }

  return (
    <Sheet
      label={title}
      onClose={onClose}
      footer={
        <button type="button" className="ep-btn-primary w-full" disabled={!image} onClick={send}>
          {image && !canShare ? <Download size={18} aria-hidden /> : <Share size={18} aria-hidden />} {t(image && !canShare ? "Télécharger" : "Partager")}
        </button>
      }
    >
      <h2 className="sr-only">{title}</h2>
      <div className="ep-year-card">
        {/* eslint-disable-next-line @next/next/no-img-element -- image faite à l'instant, en mémoire */}
        {image && <img src={image.url} alt={title} />}
      </div>
    </Sheet>
  );
}
