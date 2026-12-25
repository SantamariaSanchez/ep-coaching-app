"use client";

import { Copy } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import { useHoldMenu } from "@/components/ui/useHoldMenu";

// Une demande toute prête pour Claude : toucher la ligne ouvre claude.ai avec
// la demande déjà écrite, l'appui long la copie. Aucune clé d'API : la
// personne se sert de son propre compte Claude, et du connecteur EP Coaching
// si elle l'a ajouté. À poser dans un `.ep-group`.
export default function ClaudePrompt({ title, hint, prompt }: { title: string; hint?: string; prompt: string }) {
  const t = useT();
  const toast = useToast();

  async function copy(say: boolean) {
    try {
      await navigator.clipboard.writeText(prompt);
      if (say) toast(t("Copié"));
    } catch {
      if (say) toast(t("Impossible de copier ici."), { error: true });
    }
  }

  const [hold, menu] = useHoldMenu(() => ({ title, actions: [{ label: "Copier", icon: Copy, run: () => void copy(true) }] }));

  // Au delà d'une certaine taille, le lien serait tronqué : on ouvre une
  // conversation vide et la personne colle le texte déjà copié.
  const href = prompt.length <= 1800 ? `https://claude.ai/new?q=${encodeURIComponent(prompt)}` : "https://claude.ai/new";

  return (
    <>
      <a href={href} target="_blank" rel="noopener noreferrer" onClick={() => copy(false)} className="ep-group-row" {...hold(null)}>
        <span className="ep-group-text"><strong>{title}</strong>{hint && <small>{hint}</small>}</span>
      </a>
      {menu}
    </>
  );
}
