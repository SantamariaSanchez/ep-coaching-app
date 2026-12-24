"use client";

import { useRef, useState } from "react";
import { ChevronRight, Gift, Sparkles, Target, UserRound } from "lucide-react";
import Sheet from "@/components/ui/Sheet";
import CopyButton from "@/components/ui/CopyButton";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import { useT } from "@/components/i18n/I18nProvider";
import ClaudePrompt from "@/components/ai/ClaudePrompt";
import AutoText from "@/components/coach/business/AutoText";
import { safeAction } from "@/lib/safe-action";
import { savePositioningAction } from "@/app/actions/positioning";
import { NICHE_PRESETS, bioLines, oneLiner, pillarList, positioningMarkdown, type NichePreset, type Positioning } from "@/lib/positioning";

type Field = { key: keyof Positioning; label: string; example: string };
type Part = { key: string; title: string; icon: typeof Target; fields: Field[] };

const PARTS: Part[] = [
  {
    key: "niche", title: "Ta promesse", icon: Target,
    fields: [
      { key: "niche", label: "Qui tu aides", example: "Les salariés de 30 à 45 ans qui n'ont pas le temps" },
      { key: "result", label: "Le résultat", example: "Perdre 6 à 10 kg de gras sans régime extrême" },
      { key: "timeframe", label: "En combien de temps", example: "12 semaines" },
      { key: "mechanism", label: "Comment tu fais", example: "3 séances de 45 min et un plan avec leurs plats habituels" },
    ],
  },
  {
    key: "avatar", title: "La personne que tu aides", icon: UserRound,
    fields: [
      { key: "avatarName", label: "Son prénom", example: "Écris pour une vraie personne, pas pour tout le monde" },
      { key: "avatarAge", label: "Âge, métier, famille", example: "37 ans, cadre, 2 enfants" },
      { key: "avatarSituation", label: "Sa vie en ce moment", example: "Mange au bureau, rentre tard, 12 kg de pris en 5 ans" },
      { key: "pains", label: "Ce qui lui pèse", example: "Ses pantalons ne ferment plus" },
      { key: "desires", label: "Ce qu'elle veut vraiment", example: "Avoir de l'énergie le soir avec ses enfants" },
      { key: "objections", label: "Ce qui la retient", example: "« J'ai pas le temps », « j'ai déjà essayé »" },
      { key: "tried", label: "Ce qu'elle a déjà essayé", example: "Régimes, applis, programmes gratuits" },
      { key: "words", label: "Ses mots exacts", example: "Les phrases qu'elle écrit en commentaire ou en message" },
      { key: "where", label: "Où elle passe son temps", example: "Instagram le soir, podcasts dans la voiture" },
    ],
  },
  {
    key: "offer", title: "Ton offre", icon: Gift,
    fields: [
      { key: "offerName", label: "Son nom", example: "Programme 12 semaines" },
      { key: "offerFormat", label: "Le format", example: "Suivi individuel, groupe, formation" },
      { key: "offerPrice", label: "Le prix", example: "200 € par mois" },
      { key: "offerIncludes", label: "Ce qui est dedans", example: "Programme, nutrition, bilan chaque semaine, messages" },
    ],
  },
  {
    key: "difference", title: "Ta différence", icon: Sparkles,
    fields: [
      { key: "difference", label: "Pourquoi toi", example: "Ton histoire, ta spécialité, ta façon de faire" },
      { key: "proof", label: "Tes preuves", example: "Résultats réels, diplômes, ta propre transformation" },
      { key: "enemy", label: "Ce que tu ne supportes plus", example: "Les régimes à 1 200 kcal, les programmes copiés-collés" },
      { key: "pillars", label: "Tes sujets de contenu", example: "Repas rapides, idées reçues, vie de la salle" },
    ],
  },
];

/** Ma niche : une page qui se lit, et une fiche par partie pour la modifier. Tout s'enregistre seul. */
export default function PositioningBuilder({ initial, hasClaudeKey }: { initial: Positioning; hasClaudeKey: boolean }) {
  const t = useT();
  const toast = useToast();
  const [data, setData] = useState<Positioning>(initial);
  const [open, setOpen] = useState<Part | null>(null);

  // Deux champs peuvent partir presque en même temps : la fiche entière part
  // toujours à jour, un envoi après l'autre.
  const latest = useRef(initial);
  const queue = useRef<Promise<{ error?: string }>>(Promise.resolve({}));
  function keep(patch: Partial<Positioning>) {
    latest.current = { ...latest.current, ...patch };
    setData(latest.current);
    queue.current = queue.current.then(() => safeAction(() => savePositioningAction(latest.current)));
    return queue.current;
  }

  async function startFrom(p: NichePreset) {
    const before = latest.current;
    const fill: Partial<Positioning> = { nicheKey: p.key };
    for (const [k, v] of Object.entries(p.example)) if (typeof v === "string" && !before[k as keyof Positioning].trim()) fill[k as keyof Positioning] = v;
    const r = await keep(fill);
    if (r.error) { latest.current = before; setData(before); toast(t(r.error), { error: true }); return; }
    toast(t("Exemple posé, change ce qui ne te ressemble pas"), { actionLabel: t("Annuler"), onAction: () => void keep(before) });
  }

  const line = oneLiner(data);
  const bio = bioLines(data);
  const pillars = pillarList(data);
  const md = positioningMarkdown(data);
  const empty = !data.niche.trim() && !data.result.trim();
  const count = (p: Part) => p.fields.filter((f) => data[f.key].trim()).length;

  return (
    <>
      {line ? (
        <section className="ep-niche">
          <p>{line}</p>
          <CopyButton text={line} variant="round" label={t("Copier la phrase")} />
        </section>
      ) : empty && (
        <section className="ep-sec">
          <div className="ep-sec-head"><h2>{t("Pars d'un exemple")}</h2></div>
          <div className="ep-chips" data-wrap>
            {NICHE_PRESETS.map((p) => <button key={p.key} type="button" className="ep-chip" onClick={() => void startFrom(p)}>{t(p.label)}</button>)}
          </div>
        </section>
      )}

      <div className="ep-group">
        {PARTS.map((p) => {
          const n = count(p);
          const first = p.fields.map((f) => data[f.key].trim()).find(Boolean);
          return (
            <button key={p.key} type="button" className="ep-group-row" onClick={() => setOpen(p)}>
              <p.icon size={20} className="ep-group-icon" aria-hidden />
              <span className="ep-group-text"><strong>{t(p.title)}</strong>{first && <small className="ep-clamp-2">{first}</small>}</span>
              <span className="ep-group-side">{n} {t("sur")} {p.fields.length}</span>
              <ChevronRight size={18} className="ep-tile-chev" aria-hidden />
            </button>
          );
        })}
      </div>

      {bio.length > 0 && (
        <section className="ep-sec">
          <div className="ep-sec-head"><h2>{t("Ta bio")}</h2><CopyButton text={bio.join("\n")} variant="round" label={t("Copier la bio")} /></div>
          <p className="ep-niche-bio ep-selectable">{bio.join("\n")}</p>
        </section>
      )}

      {pillars.length > 0 && (
        <section className="ep-sec">
          <div className="ep-sec-head"><h2>{t("Tes sujets")}</h2></div>
          <ul className="ep-bullets">{pillars.map((p) => <li key={p}>{p}</li>)}</ul>
        </section>
      )}

      {!empty && (
        <section className="ep-sec">
          <div className="ep-sec-head"><h2>{t("Avec Claude")}</h2><CopyButton text={md} variant="round" label={t("Copier toute la fiche")} /></div>
          <div className="ep-group">
            <ClaudePrompt
              title={t("Rendre ma niche plus forte")}
              prompt={`Voici mon positionnement de coach :\n\n${md}\n\nChallenge-le comme un consultant exigeant : ma niche est-elle assez précise, mon résultat est-il désirable, mesurable et crédible, mon offre est-elle claire, qu'est-ce qui me rend vraiment différent ? Propose 3 versions plus fortes de ma phrase de positionnement et dis laquelle tu choisirais et pourquoi. ${hasClaudeKey ? "Quand j'en choisis une, enregistre-la avec l'outil enregistrer_positionnement." : ""}`}
            />
            <ClaudePrompt
              title={t("Écrire 5 scripts pour cette personne")}
              prompt={`Voici mon positionnement de coach :\n\n${md}\n\nÉcris 5 scripts de reels de 1 à 2 minutes pour cette personne : une première phrase avec ses mots exacts, le développement, et une fin qui l'invite à m'écrire. Aucun chiffre inventé, aucune histoire inventée. ${hasClaudeKey ? "Lis d'abord les questions de mes clientes avec questions_clientes, puis range chaque script avec ajouter_script." : ""}`}
            />
            <ClaudePrompt
              title={t("En faire une page Notion")}
              prompt={`Voici mon positionnement de coach (fiche EP Coaching) :\n\n${md}\n\nAvec Notion, crée une page « Mon positionnement » qui contient : ma phrase de positionnement, la personne que j'aide en détail, une réponse à chaque objection, mon offre, ce qui me rend différent, et 30 idées de contenu rangées par sujet. Écris en français simple, avec ses mots à elle.`}
            />
          </div>
        </section>
      )}

      {open && (
        <Sheet label={t(open.title)} onClose={() => setOpen(null)}>
          <h2 className="ep-sheet-title">{t(open.title)}</h2>
          <div className="ep-form" style={{ marginTop: 18 }}>
            {open.fields.map((f) => (
              <div key={f.key} className="ep-field">
                <span>{t(f.label)}</span>
                <AutoText rows={1} maxLength={2000} value={data[f.key]} label={t(f.label)} placeholder={t(f.example)} onSave={(text) => keep({ [f.key]: text })} />
              </div>
            ))}
          </div>
        </Sheet>
      )}
    </>
  );
}
