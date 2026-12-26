"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { MessageCircleQuestion, Search, X } from "lucide-react";
import Sheet from "@/components/ui/Sheet";
import { useT } from "@/components/i18n/I18nProvider";
import { useQuietFood } from "@/components/nutrition/QuietFood";
import { fuzzyMatchAny } from "@/lib/fuzzy-search";
import { QUESTION_THEMES, questionsFor, questionText, type MemberQuestion } from "@/lib/member-questions";

/** « ? » ne passe jamais seul à la ligne. */
const ask = (q: string) => q.replace(/ \?$/, "\u00a0?");

// « Réponses » : elle tape sa question ou la reconnaît dans la liste, la réponse
// courte est déjà sous la question. Un tap ouvre la suite.
export default function AnswersView({ query = "", gender = null }: { query?: string; gender?: string | null }) {
  const t = useT();
  const quiet = useQuietFood();
  // Un lien peut viser une réponse précise (?q=flemme-ou-fatigue) : elle s'ouvre.
  const [aimed] = useState(() => questionsFor(gender, quiet).find((x) => x.id === query) ?? null);
  const [q, setQ] = useState(aimed ? "" : query);
  const [open, setOpen] = useState<MemberQuestion | null>(null);
  // Après le premier affichage : la fiche se pose sur la page, qui n'existe pas côté serveur.
  useEffect(() => {
    const id = requestAnimationFrame(() => setOpen(aimed));
    return () => cancelAnimationFrame(id);
  }, [aimed]);
  const found = useMemo(() => {
    const s = q.trim();
    const mine = questionsFor(gender, quiet);
    return s ? mine.filter((x) => fuzzyMatchAny(questionText(x), s)) : mine;
  }, [q, gender, quiet]);

  const row = (x: MemberQuestion) => (
    <button key={x.id} type="button" className="ep-group-row" onClick={() => setOpen(x)}>
      <span className="ep-group-text">
        <strong>{ask(t(x.q))}</strong>
        <small>{t(x.short)}</small>
      </span>
    </button>
  );

  return (
    <>
      <div className="ep-searchbar">
        <Search size={19} aria-hidden />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Ta question")} aria-label={t("Ta question")} enterKeyHint="search" />
        {q && <button type="button" onClick={() => setQ("")} aria-label={t("Effacer")} className="ep-search-clear"><X size={18} aria-hidden /></button>}
      </div>

      {QUESTION_THEMES.map((theme) => {
        const list = found.filter((x) => x.theme === theme.id);
        if (list.length === 0) return null;
        return (
          <section key={theme.id} className="ep-sec">
            <div className="ep-sec-head"><h2>{t(theme.label)}</h2></div>
            <div className="ep-group">{list.map(row)}</div>
          </section>
        );
      })}

      <div className="ep-group">
        <Link href="/dashboard/client/communaute/questions" className="ep-group-row">
          <MessageCircleQuestion size={20} strokeWidth={1.9} className="ep-group-icon" aria-hidden />
          <span className="ep-group-text">
            <strong>{ask(t(found.length === 0 ? "Cette question n'y est pas encore" : "Ta question n'est pas là ?"))}</strong>
            <small>{t("Pose-la, on te répond.")}</small>
          </span>
        </Link>
      </div>

      {open && (
        <Sheet
          label={t(open.q)}
          onClose={() => setOpen(null)}
          footer={open.link && <Link href={`/dashboard/client/${open.link.path}`} className="ep-btn-primary">{t(open.link.label)}</Link>}
        >
          <div className="ep-answer">
            <h2>{ask(t(open.q))}</h2>
            <strong>{t(open.short)}</strong>
            <p className="ep-read">{t(open.a)}</p>
          </div>
        </Sheet>
      )}
    </>
  );
}
