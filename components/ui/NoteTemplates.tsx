"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { useState } from "react";
import Link from "next/link";
import { Copy, Check, MessageCircle, Zap, TrendingUp, BarChart2, Heart, Flame, Send } from "lucide-react";
import { withAlpha } from "@/lib/theme-color";

interface Template {
  id: string;
  label: string;
  icon: React.ElementType;
  color: string;
  subject: string;
  body: string;
}

function buildTemplates(clientName: string): Template[] {
  const first = clientName.split(" ")[0] ?? clientName;
  return [
    {
      id: "checkin",
      label: "Check-in hebdo",
      icon: BarChart2,
      color: "var(--ep-info)",
      subject: "Check-in semaine",
      body: `Salut ${first},

C'est le check-in de la semaine. Envoie-moi :
- ton poids moyen de la semaine
- ton énergie sur 10
- comment se passent tes séances
- ta nutrition sur 10, honnêtement
- ce qui a coincé (sommeil, stress, une douleur, un resto)

Plus c'est précis, mieux j'ajuste.`,
    },
    {
      id: "positif",
      label: "Retour positif",
      icon: TrendingUp,
      color: "var(--ep-ok)",
      subject: "Ta semaine",
      body: `${first},

J'ai regardé ta semaine. Elle est bonne.

Ta moyenne descend, tes séances sont toutes faites. On change rien, on garde exactement le même plan la semaine prochaine.`,
    },
    {
      id: "recadrage",
      label: "Retour à recadrer",
      icon: Zap,
      color: "#f97316",
      subject: "On fait le point",
      body: `${first},

Cette semaine, on est loin de ce qu'on avait prévu. Je te le dis parce que c'est mon job.

Ce qui m'intéresse, c'est ce qui s'est passé. Dis-moi franchement ce qui a coincé, et on adapte le plan à ta vraie semaine.`,
    },
    {
      id: "calories",
      label: "Ajustement calorique",
      icon: Flame,
      color: "var(--ep-accent)",
      subject: "On change tes calories",
      body: `${first},

J'ai regardé tes dernières semaines, et on change tes calories.

Tout est dans tes notes de suivi : ton nouvel objectif, et tes macros si elles bougent.

Une question sur ce qui change ? Tu me l'écris ici.`,
    },
    {
      id: "motivation",
      label: "Motivation milieu de programme",
      icon: Heart,
      color: "#fb7185",
      subject: "La moitié est faite",
      body: `${first},

T'es à la moitié du programme. C'est souvent là que ça devient dur dans la tête : les premiers résultats sont là, et la fin paraît encore loin.

Regarde le chemin déjà fait. Et garde le même rythme, c'est lui qui fait le résultat.`,
    },
    {
      id: "refeed",
      label: "Refeed / Semaine de relâche",
      icon: MessageCircle,
      color: "var(--ep-warn)",
      subject: "Refeed cette semaine",
      body: `${first},

Cette semaine, on fait un refeed. En gros, tu remontes tes calories, surtout avec des glucides.

Tu devrais avoir plus d'énergie à la salle. C'est prévu dans ton plan, rien à rattraper derrière.

Le détail est dans tes notes. On repart en déficit la semaine d'après.`,
    },
  ];
}

function CopyButton({ text }: { text: string }) {
  const t = useT();
  const [copied, setCopied] = useState(false);
  // Le presse-papiers peut être refusé (navigateur, permissions, contexte
  // non sécurisé) : avant, l'échec était avalé et le bouton ne réagissait
  // simplement pas. On le dit, et le texte reste sélectionnable à la main.
  const [copyFailed, setCopyFailed] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopyFailed(false);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopyFailed(true);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        onClick={handleCopy}
        className={`flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest px-3 py-1.5 rounded-lg transition-all ${
          copied
            ? "bg-green-500/20 text-green-400 border border-green-500/30"
            : "bg-(--ep-ink)/5 text-(--ep-muted) hover:text-(--ep-ink)/70 hover:bg-(--ep-ink)/10 border border-(--ep-line)/20"
        }`}
      >
        {copied ? (
          <>
            <Check size={11} />
            {t("Copié")}
          </>
        ) : (
          <>
            <Copy size={11} />
            {t("Copier")}
          </>
        )}
      </button>
      {copyFailed && (
        <p role="alert" className="text-[11px] text-red-400">
          {t("Copie impossible ici, sélectionne le texte à la main.")}
        </p>
      )}
    </div>
  );
}

function TemplateCard({
  template,
  conversationHref,
}: {
  template: Template;
  conversationHref: string | null;
}) {
  const t = useT();
  const [expanded, setExpanded] = useState(false);
  const Icon = template.icon;

  return (
    <div className="bg-(--ep-s1)/60 border border-(--ep-line)/20 rounded-xl overflow-hidden">
      <button
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-center justify-between px-5 py-4 text-left hover:bg-(--ep-hi)/[0.02] transition-colors"
      >
        <div className="flex items-center gap-3">
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
            style={{ backgroundColor: `${withAlpha(template.color, "18")}`, border: `1px solid ${withAlpha(template.color, "30")}` }}
          >
            <Icon size={15} style={{ color: template.color }} />
          </div>
          <div>
            <p className="text-sm font-semibold text-(--ep-strong)">{template.label}</p>
            <p className="text-[11px] text-(--ep-muted) uppercase tracking-widest mt-0.5 font-semibold">
              {template.subject}
            </p>
          </div>
        </div>
        <svg
          width="14"
          height="14"
          viewBox="0 0 14 14"
          fill="none"
          className={`flex-shrink-0 transition-transform text-(--ep-muted) ${expanded ? "rotate-180" : ""}`}
        >
          <path
            d="M2.5 5L7 9.5L11.5 5"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      {expanded && (
        <div className="px-5 pb-5 border-t border-(--ep-line)/20">
          <pre className="mt-4 text-sm text-(--ep-ink)/75 whitespace-pre-wrap leading-relaxed font-sans bg-(--ep-shade)/20 rounded-lg px-4 py-3 border border-(--ep-line)/15">
            {template.body}
          </pre>
          {/* Copier puis ouvrir la conversation : le modèle contient des
              passages à personnaliser (chiffres, détails), il n'est donc
              jamais envoyé tel quel automatiquement. */}
          <div className="mt-3 flex flex-wrap items-start justify-end gap-2">
            {conversationHref && (
              <Link
                href={conversationHref}
                className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest px-3 py-1.5 rounded-lg bg-(--ep-accent)/15 text-(--ep-ink)/80 hover:text-(--ep-strong) hover:bg-(--ep-accent)/25 border border-(--ep-accent)/30 transition-colors"
              >
                <Send size={11} />
                {t("Ouvrir sa conversation")}
              </Link>
            )}
            <CopyButton text={template.body} />
          </div>
        </div>
      )}
    </div>
  );
}

export default function NoteTemplates({
  clientName,
  clientId,
}: {
  clientName: string;
  /** Si fourni, chaque modèle propose d'ouvrir directement la conversation du membre. */
  clientId?: string;
}) {
  const templates = buildTemplates(clientName);
  const conversationHref = clientId ? `/dashboard/coach/messages/${clientId}` : null;

  return (
    <div className="space-y-3">
      {templates.map((template) => (
        <TemplateCard key={template.id} template={template} conversationHref={conversationHref} />
      ))}
    </div>
  );
}
