"use client";

import { ChevronDown } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import ClaudeConnect from "@/components/notes/ClaudeConnect";
import ClaudePrompt from "@/components/ai/ClaudePrompt";
import { promptGroupsFor, type ClaudeRole } from "@/lib/claude-prompts";

type Token = { id: string; name: string; created_at: string; last_used_at: string | null };

const FAQ: [string, string][] = [
  ["Faut-il une clé d'API ou savoir coder ?", "Non. Tu utilises ton propre compte Claude et une adresse de connecteur générée ici. Tout se fait en cliquant et en parlant normalement."],
  ["Faut-il payer Claude ?", "Il te faut un compte Claude. Selon ton offre Claude, l'ajout de connecteurs peut être limité : les demandes toutes prêtes de cette page marchent aussi sans connecteur, il suffit de coller tes infos dans la conversation."],
  ["Qu'est-ce que Claude peut faire dans mon compte ?", "Lire tes chiffres, et ajouter des notes, un bilan du jour, des repas, des scripts et ton positionnement. Il ne peut rien supprimer."],
  ["Mes données sont-elles protégées ?", "Ta clé ne donne accès qu'à tes propres données (et à celles de tes clients si tu es coach). Supprime-la ici à tout moment : Claude perd l'accès immédiatement."],
  ["Et Notion ?", "Ajoute aussi le connecteur Notion officiel dans Claude. Dans une conversation, active EP Coaching et Notion : Claude fait le lien entre les 2, sans copier-coller."],
];

// Page « Claude » : relier son compte Claude en 2 minutes, puis
// des demandes toutes prêtes adaptées au rôle (coach, client, métier).
export default function ClaudeHub({ role, tokens }: { role: ClaudeRole; tokens: Token[] }) {
  const t = useT();
  const groups = promptGroupsFor(role);

  return (
    <div className="ep-stack">
      <ClaudeConnect tokens={tokens} defaultOpen={false} />

      {groups.map((g) => (
        <section key={g.title} className="ep-sec">
          <div className="ep-sec-head"><h2>{t(g.title)}</h2></div>
          <div className="ep-group">
            {g.cards.map((c) => (
              <ClaudePrompt key={c.title} title={t(c.title)} hint={t(c.hint)} prompt={t(c.prompt)} />
            ))}
          </div>
        </section>
      ))}

      <section className="ep-sec">
        <div className="ep-sec-head"><h2>{t("Questions fréquentes")}</h2></div>
        <div className="ep-group ep-faq">
          {FAQ.map(([q, a]) => (
            <details key={q}>
              <summary className="ep-group-row">
                <span className="ep-group-text"><strong>{t(q)}</strong></span>
                <ChevronDown size={18} className="ep-tile-chev" aria-hidden />
              </summary>
              <p>{t(a)}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
