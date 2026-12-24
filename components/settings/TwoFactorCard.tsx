"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck, ShieldOff } from "lucide-react";
import { createClientSupabase } from "@/lib/supabase-client";
import Sheet from "@/components/ui/Sheet";
import { ActionRow, Group } from "@/components/settings/SettingsKit";
import TwoFactorSetup from "./TwoFactorSetup";

// Carte "Double authentification" des paramètres du compte.
// Activation optionnelle pour tout le monde, obligatoire pour le fondateur
// (dans ce cas la désactivation n'est pas proposée, voir proxy.ts).
export default function TwoFactorCard({
  enabled,
  mandatory,
}: {
  enabled: boolean;
  mandatory: boolean;
}) {
  const t = useT();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function disable() {
    setBusy(true);
    setError(null);
    const sb = createClientSupabase();
    const { data } = await sb.auth.mfa.listFactors();
    for (const factor of data?.all ?? []) {
      const { error: refused } = await sb.auth.mfa.unenroll({ factorId: factor.id });
      if (refused) { setBusy(false); setError("Désactivation impossible, reconnecte-toi puis réessaie."); return; }
    }
    setBusy(false);
    setOpen(false);
    router.refresh();
  }

  return (
    <Group>
      <ActionRow icon={ShieldCheck} title={t("Double authentification")} side={enabled ? t("Activée") : ""} hint={enabled ? undefined : mandatory ? t("Obligatoire sur ce compte") : t("Un code en plus du mot de passe")} onClick={() => setOpen(true)} />
      {open && (
        <Sheet label={t("Double authentification")} onClose={() => setOpen(false)}>
          <h2 className="ep-sheet-title" style={{ paddingRight: 52 }}>{t("Double authentification")}</h2>
          <p className="ep-sheet-sub" style={{ margin: "8px 0 18px" }}>{enabled ? t("Un code à 6 chiffres est demandé à chaque connexion, en plus du mot de passe.") : t("Même avec ton mot de passe, personne n'entre sans ton téléphone.")}</p>
          {!enabled && <TwoFactorSetup onDone={() => setOpen(false)} />}
          {enabled && !mandatory && <button type="button" className="ep-link-danger" disabled={busy} onClick={() => void disable()}><ShieldOff size={18} aria-hidden />{t("Désactiver")}</button>}
          {error && <p role="alert" className="ep-set-note" data-tone="bad">{t(error)}</p>}
        </Sheet>
      )}
    </Group>
  );
}
