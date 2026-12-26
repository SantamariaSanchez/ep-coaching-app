"use client";

import { useT } from "@/components/i18n/I18nProvider";
// Écran de verrouillage du compte gratuit après 60 jours (voir
// lib/free-tier.ts). Demande directe du 2026-09-08 : "au bout de tant de
// temps d'inactivité... ou encore que il a maximum 2 mois en compte gratuit
// et ensuite soit il prend un coach soit il doit supprimer son compte".
//
// Choix arbitré : verrouillage réversible, données conservées. On ne bloque
// donc pas en supprimant quoi que ce soit ici — juste en empêchant l'accès
// tant qu'aucun coach n'est pris. `locked` fait disparaître automatiquement
// cet écran dès que subscription_status repasse à "active" (prochain rendu
// serveur), sans action manuelle de personne.

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Lock, LogOut, Trash2 } from "lucide-react";
import { loadSupabase } from "@/lib/supabase-lazy";

// Routes qui doivent rester atteignables même verrouillé : la page
// d'abonnement (c'est littéralement la sortie du verrou) et les paramètres
// (seul endroit d'où supprimer son compte, l'autre issue explicitement
// prévue). Sans cette exception, le verrou se recouvre lui-même sur ces
// pages et les deux liens ci-dessous ne mènent nulle part.
const ALWAYS_REACHABLE = ["/dashboard/client/abonnement", "/dashboard/client/parametres"];

/** `recap` : ce qu'elle a fait en 60 jours (lib/trial-recap.ts), déjà traduit. */
export default function FreeTierGate({ recap = [] }: { recap?: string[] }) {
  const t = useT();
  const pathname = usePathname();
  if (ALWAYS_REACHABLE.some((p) => pathname?.startsWith(p))) return null;

  async function logout() {
    const supabase = await loadSupabase();
    await supabase.auth.signOut();
    window.location.href = "/";
  }

  return (
    <div
      className="fixed inset-0 z-[999] flex items-center justify-center px-5"
      style={{ background: "rgba(var(--ep-bg-rgb),0.97)", backdropFilter: "blur(6px)" }}
    >
      <div className="w-full max-w-sm text-center">
        <div
          className="w-14 h-14 rounded-full flex items-center justify-center mx-auto mb-5"
          style={{ background: "rgba(var(--ep-accent-rgb),0.1)", border: "1px solid rgba(var(--ep-accent-rgb),0.3)" }}
        >
          <Lock size={22} className="text-(--ep-accent)" />
        </div>
        <h1 className="ep-page-title mb-4">
          {t("Ton accès gratuit est terminé")}
        </h1>
        {recap.length > 0 && (
          <div className="text-[15px] text-(--ep-strong) leading-relaxed mb-3">
            {recap.map((line) => <p key={line}>{line}</p>)}
          </div>
        )}
        <p className="text-[13px] text-(--ep-muted) leading-relaxed mb-6">
          {recap.length > 0
            ? t("Rien n'est perdu. Avec un coach, tu repars de là.")
            : t("Tes 60 jours sont finis. Rien n'est perdu : prends un coach et tu retrouves tout.")}
        </p>

        <Link
          href="/dashboard/client/abonnement"
          className="ep-btn-primary w-full mb-3"
          style={{ height: 50, fontSize: 13, display: "flex" }}
        >
          {t("Voir l'accompagnement")}
        </Link>

        <div className="flex items-center justify-center gap-4 mt-5">
          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-(--ep-muted) hover:text-(--ep-strong) transition-colors"
          >
            <LogOut size={12} />{" "}{t("Me déconnecter")}
          </button>
          <span className="text-(--ep-ink)/15">·</span>
          <Link
            href="/dashboard/client/parametres"
            className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-(--ep-muted) hover:text-(--ep-strong) transition-colors"
          >
            <Trash2 size={12} />{" "}{t("Supprimer mon compte")}
          </Link>
        </div>
      </div>
    </div>
  );
}
