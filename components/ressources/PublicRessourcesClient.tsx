"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Calculator, ChevronRight, Trophy, Users } from "lucide-react";
import { createClientSupabase } from "@/lib/supabase-client";
import type { LeadMagnetSummary } from "@/lib/lead-magnets";
import LeadMagnetsExplorer from "@/components/ressources/LeadMagnetsExplorer";

export default function PublicRessourcesClient({
  leadMagnets,
  initialQuery,
  isCoach = false,
  hasVictories = false,
}: {
  leadMagnets: LeadMagnetSummary[];
  initialQuery: string;
  isCoach?: boolean;
  /** Au moins une victoire publiée publiquement : sinon la carte
   *  "Réussites des membres" mène vers un écran vide (voir app/bio). */
  hasVictories?: boolean;
}) {
  const tr = useT();
  const [isLoggedIn, setIsLoggedIn] = useState<boolean | null>(null);

  // La lecture n'est jamais coupée : la page annonce « Gratuit, sans compte ».
  // Un compte à rebours de 60 s puis une fenêtre sans fermeture y ont vécu
  // jusqu'au 23/12/2026, sans amener une seule inscription.
  useEffect(() => {
    const sb = createClientSupabase();
    sb.auth.getUser().then(({ data: { user } }) => setIsLoggedIn(!!user));
  }, []);

  const signupCard = isLoggedIn === false && (
    <div className="ep-card-flat" style={{ padding: 18, marginTop: 20 }}>
      <p style={{ fontSize: 15, fontWeight: 800, color: "var(--ep-ink)", margin: "0 0 4px" }}>
        {tr("Tes séances et tes repas au même endroit")}
      </p>
      <p style={{ fontSize: 13, color: "var(--ep-muted)", lineHeight: 1.5, margin: "0 0 14px" }}>
        {tr("Tu notes ce que tu fais et tu vois ta progression. Gratuit pendant 60 jours.")}
      </p>
      <Link href="/auth/client" className="ep-btn-primary" style={{ display: "flex", width: "100%", minHeight: 48, justifyContent: "center" }}>
        {tr("Créer mon compte")}
      </Link>
    </div>
  );

  return (
    <div className="page-transition" style={{ minHeight: "100vh" }}>
      <div className="px-6 py-8 max-w-2xl mx-auto pb-24">
        <div className="mb-6">
          <h1 className="text-3xl font-black uppercase tracking-tight">{tr("Ressources")}</h1>
        </div>

        {leadMagnets.length > 0 && (
          <LeadMagnetsExplorer magnets={leadMagnets} isCoach={isCoach} initialQuery={initialQuery} afterStarters={signupCard} />
        )}

        {/* Item 18 : calculateurs publics, sans compte — même logique que les
            lead magnets ci-dessus, découvrables sans avoir à chercher. */}
        <Link
          href="/outils"
          className="flex items-center gap-3 bg-(--ep-s1) border border-(--ep-line)/25 rounded-xl px-4 py-3.5 mb-6 no-underline"
        >
          <div className="w-9 h-9 rounded-lg bg-(--ep-line)/10 flex items-center justify-center flex-shrink-0">
            <Calculator size={15} className="text-(--ep-muted)" strokeWidth={1.8} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold text-(--ep-strong)">{tr("Calculateurs gratuits")}</p>
            <p className="text-[11px] text-(--ep-muted)">{tr("Calories, macros, charge maximale (1RM)")}</p>
          </div>
          <ChevronRight size={15} className="text-(--ep-muted) flex-shrink-0" strokeWidth={1.8} />
        </Link>

        {/* Axe 5 (VISION.md) : annuaire public des coachs, même logique de
            découverte que les calculateurs ci-dessus — utile surtout à un
            visiteur pas encore décidé sur QUI le suivre. */}
        <Link
          href="/coachs"
          className="flex items-center gap-3 bg-(--ep-s1) border border-(--ep-line)/25 rounded-xl px-4 py-3.5 mb-6 no-underline"
        >
          <div className="w-9 h-9 rounded-lg bg-(--ep-line)/10 flex items-center justify-center flex-shrink-0">
            <Users size={15} className="text-(--ep-muted)" strokeWidth={1.8} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold text-(--ep-strong)">{tr("Trouve ton coach")}</p>
            <p className="text-[11px] text-(--ep-muted)">{tr("Annuaire des coachs, par spécialisation")}</p>
          </div>
          <ChevronRight size={15} className="text-(--ep-muted) flex-shrink-0" strokeWidth={1.8} />
        </Link>

        {/* Item 44 : mur de réussites publiques, même logique de découverte
            que les calculateurs ci-dessus. Repris dans l'audit de cohérence
            2026-09-01 (même bug que app/bio et app/page.tsx) : affiché
            uniquement s'il y a au moins une victoire publique réelle à
            montrer, sinon la carte mène vers un écran vide. */}
        {hasVictories && (
          <Link
            href="/reussites"
            className="flex items-center gap-3 bg-(--ep-s1) border border-(--ep-line)/25 rounded-xl px-4 py-3.5 mb-6 no-underline"
          >
            <div className="w-9 h-9 rounded-lg bg-(--ep-line)/10 flex items-center justify-center flex-shrink-0">
              <Trophy size={15} className="text-(--ep-muted)" strokeWidth={1.8} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-(--ep-strong)">{tr("Réussites des membres")}</p>
              <p className="text-[11px] text-(--ep-muted)">{tr("Ce qu'ils partagent, avec leur accord")}</p>
            </div>
            <ChevronRight size={15} className="text-(--ep-muted) flex-shrink-0" strokeWidth={1.8} />
          </Link>
        )}

      </div>
    </div>
  );
}
