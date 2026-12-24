"use client";

import { useState } from "react";
import { Link2 } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import { ActionRow } from "@/components/settings/SettingsKit";
import { ensureInviteCode } from "@/app/dashboard/coach/profile/actions";

/** Une touche : le lien est créé s'il manque, puis copié. Qui l'ouvre est rattachée à ce coach. */
export default function InviteLinkCard({ inviteCode }: { inviteCode: string | null }) {
  const t = useT();
  const toast = useToast();
  const [code, setCode] = useState(inviteCode);
  async function copy() {
    const c = code ?? (await ensureInviteCode().catch(() => ({ code: undefined }))).code;
    if (!c) { toast(t("Lien impossible à créer, réessaie."), { error: true }); return; }
    setCode(c);
    await navigator.clipboard.writeText(`${window.location.origin}/auth/client?coach=${c}`).then(() => toast(t("Lien copié"))).catch(() => toast(t("Copie impossible"), { error: true }));
  }
  return <ActionRow icon={Link2} title={t("Mon lien d'invitation")} side={t("Copier")} onClick={() => void copy()} />;
}
