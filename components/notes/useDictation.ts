"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";

type SpeechRec = { lang: string; continuous: boolean; interimResults: boolean; start: () => void; stop: () => void; onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null; onend: (() => void) | null; onerror: (() => void) | null };

/** Dictée du navigateur : chaque phrase finie est rendue à `onText`. */
export function useDictation(onText: (text: string) => void) {
  const t = useT();
  const toast = useToast();
  const [listening, setListening] = useState(false);
  const rec = useRef<SpeechRec | null>(null);
  const out = useRef(onText);
  useEffect(() => { out.current = onText; });
  useEffect(() => () => rec.current?.stop(), []);

  const toggle = useCallback(() => {
    if (rec.current) { rec.current.stop(); return; }
    const w = window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec };
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Ctor) { toast(t("Utilise le micro de ton clavier."), { error: true }); return; }
    const r = new Ctor();
    r.lang = "fr-FR";
    r.continuous = true;
    r.interimResults = false;
    r.onresult = (e) => {
      let text = "";
      for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) text += e.results[i][0].transcript;
      if (text.trim()) out.current(text.trim());
    };
    r.onend = r.onerror = () => { rec.current = null; setListening(false); };
    rec.current = r;
    r.start();
    setListening(true);
  }, [t, toast]);
  return { listening, toggle };
}
