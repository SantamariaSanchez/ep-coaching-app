"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Sheet from "@/components/ui/Sheet";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import { useT } from "@/components/i18n/I18nProvider";

const buildTemplates = (first: string) => [
  { id: "checkin", label: "Bilan de la semaine", body: `Salut ${first},

C'est le bilan de la semaine. Envoie-moi :
- ton poids moyen de la semaine
- comment t'étais, en forme ou sans énergie
- comment se passent tes séances
- comment t'as mangé, honnêtement
- ce qui a coincé (sommeil, stress, une douleur, un resto)

Plus c'est précis, mieux j'ajuste.` },
  { id: "positif", label: "Tout va bien", body: `${first},

J'ai regardé ta semaine. Elle est bonne.

Tes séances sont toutes faites et ça avance dans le bon sens. On change rien, on garde exactement le même plan la semaine prochaine.` },
  { id: "recadrage", label: "Semaine compliquée", body: `${first},

Cette semaine, on est loin de ce qu'on avait prévu. Je te le dis parce que c'est mon job.

Ce qui m'intéresse, c'est ce qui s'est passé. Dis-moi franchement ce qui a coincé, et on adapte le plan à ta vraie semaine.` },
  { id: "calories", label: "On change tes calories", body: `${first},

J'ai regardé tes dernières semaines, et on change tes calories.

Ton nouvel objectif est déjà dans l'appli, dans Nutrition, avec tes protéines, tes glucides et tes lipides.

Une question sur ce qui change ? Tu me l'écris ici.` },
  { id: "motivation", label: "La moitié est faite", body: `${first},

T'es à la moitié du programme. C'est souvent là que ça devient dur dans la tête : les premiers résultats sont là, et la fin paraît encore loin.

Va regarder tes charges de la première semaine, et celles d'hier. Garde le même rythme, c'est tout ce que je te demande.` },
  { id: "refeed", label: "Semaine avec plus de glucides", body: `${first},

Cette semaine, tu remontes tes calories, surtout avec des glucides.

Tu devrais avoir plus d'énergie à la salle. C'est prévu dans ton plan, t'as rien à rattraper derrière.

On reprend comme avant la semaine d'après.` },
];

/** Des messages prêts : on ouvre, on copie, on l'écrit dans sa conversation. Jamais envoyés tout seuls. */
export default function NoteTemplates({ clientName, clientId }: { clientName: string; clientId: string }) {
  const t = useT();
  const toast = useToast();
  const router = useRouter();
  const list = buildTemplates(clientName.split(" ")[0] || clientName);
  const [open, setOpen] = useState<(typeof list)[number] | null>(null);

  async function copyAndGo(text: string) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      toast(t("Copie impossible ici, sélectionne le texte à la main."), { error: true });
      return;
    }
    toast(t("Copié, colle-le ici"));
    router.push(`/dashboard/coach/messages/${clientId}`);
  }

  return (
    <>
      <div className="ep-group" data-plain>
        {list.map((m) => (
          <button key={m.id} type="button" className="ep-group-row" onClick={() => setOpen(m)}>
            <span className="ep-group-text"><strong>{t(m.label)}</strong><small className="ep-clamp-2">{m.body.split("\n\n").slice(1, 2).join(" ")}</small></span>
          </button>
        ))}
      </div>
      {open && (
        <Sheet label={t(open.label)} onClose={() => setOpen(null)} footer={<button type="button" className="ep-btn-primary" onClick={() => void copyAndGo(open.body)}>{t("Copier et ouvrir sa conversation")}</button>}>
          <h2 className="ep-sheet-title" style={{ paddingRight: 52 }}>{t(open.label)}</h2>
          <p className="ep-selectable" style={{ marginTop: 16, whiteSpace: "pre-wrap", lineHeight: 1.6 }}>{open.body}</p>
        </Sheet>
      )}
    </>
  );
}
