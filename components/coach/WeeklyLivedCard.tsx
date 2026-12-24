"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Mic } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import { WEEKLY_QUESTIONS, type WeeklyAnswers } from "@/lib/lived-content";
import { saveWeeklyLivedAction } from "@/app/actions/lived";

type SpeechRec = { lang: string; continuous: boolean; interimResults: boolean; start: () => void; stop: () => void; onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null; onend: (() => void) | null; onerror: (() => void) | null };

// « Qu'est-ce qui s'est passé cette semaine ? » : 4 questions courtes, texte ou
// voix, une fois par semaine. Les réponses deviennent une note #vécu, seule
// matière autorisée pour les contenus storytelling (rien n'est inventé).
// Repliée quand la semaine est déjà racontée, ouverte sinon.
export default function WeeklyLivedCard({ onDone }: { onDone: () => void }) {
  const t = useT();
  const router = useRouter();
  const [answers, setAnswers] = useState<WeeklyAnswers>({});
  const [listeningId, setListeningId] = useState<string | null>(null);
  const toast = useToast();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const recRef = useRef<SpeechRec | null>(null);

  const filled = WEEKLY_QUESTIONS.some((q) => (answers[q.id] ?? "").trim());

  function dictate(id: string) {
    if (listeningId) {
      recRef.current?.stop();
      if (listeningId === id) return;
    }
    const W = window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec };
    const Ctor = W.SpeechRecognition ?? W.webkitSpeechRecognition;
    if (!Ctor) return setError(t("La dictée n'est pas disponible sur ce navigateur. Utilise le micro du clavier de ton téléphone."));
    const rec = new Ctor();
    rec.lang = "fr-FR";
    rec.continuous = true;
    rec.interimResults = false;
    rec.onresult = (e) => {
      let text = "";
      for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) text += e.results[i][0].transcript;
      if (text) setAnswers((a) => ({ ...a, [id]: a[id] ? `${a[id].trimEnd()} ${text.trim()}` : text.trim() }));
    };
    rec.onend = () => setListeningId(null);
    rec.onerror = () => setListeningId(null);
    recRef.current = rec;
    rec.start();
    setListeningId(id);
  }

  function save() {
    setError(null);
    start(async () => {
      const res = await saveWeeklyLivedAction(answers);
      if (res.error) return setError(t(res.error));
      setAnswers({});
      toast(t("C'est dans tes notes."));
      onDone();
      router.refresh();
    });
  }

  return (
    <div className="ep-form">
      {WEEKLY_QUESTIONS.map((q) => (
        <label key={q.id} className="ep-field">
          <span>{t(q.label)}</span>
          <span className="flex items-end gap-2">
            <textarea value={answers[q.id] ?? ""} onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))} placeholder={t(q.placeholder)} rows={2} className="ep-input flex-1 min-w-0" style={{ resize: "vertical", fontSize: 16 }} />
            <button type="button" onClick={() => dictate(q.id)} aria-label={t("Dicter ma réponse")} aria-pressed={listeningId === q.id} className="ep-round-btn" style={listeningId === q.id ? { background: "var(--ep-accent)", color: "var(--ep-on-accent)" } : undefined}><Mic size={19} aria-hidden /></button>
          </span>
        </label>
      ))}
      {error && <p role="alert" className="m-0 text-[14px] text-(--ep-bad)">{error}</p>}
      <button type="button" onClick={save} disabled={!filled || pending} className="ep-btn-primary w-full">{t("Enregistrer")}</button>
    </div>
  );
}
