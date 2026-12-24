"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut, MessageCircle, Trash2 } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { useConfirm, useToast } from "@/components/ui/ConfirmDialogProvider";
import { ActionRow, Group, LinkRow } from "@/components/settings/SettingsKit";
import { disconnectUser, deleteUserAccountAdmin } from "@/app/dashboard/coach/profile/[id]/actions";
import { safeAction } from "@/lib/safe-action";

/** Réservé au fondateur : écrire, déconnecter, supprimer. */
export default function FounderModerationPanel({ targetUserId, targetName }: { targetUserId: string; targetName: string }) {
  const t = useT();
  const router = useRouter();
  const toast = useToast();
  const confirm = useConfirm();
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<{ error?: string }>, done: string) {
    setBusy(true);
    const res = await safeAction(action);
    setBusy(false);
    if (res.error) { toast(t(res.error), { error: true }); return false; }
    toast(t(done));
    return true;
  }
  async function disconnect() {
    if (await confirm(`${t("Déconnecter")} ${targetName} ?`, { confirmLabel: t("Déconnecter") })) await run(() => disconnectUser(targetUserId), "Session fermée");
  }
  async function remove() {
    if (!(await confirm(`${t("Supprimer le compte de")} ${targetName} ? ${t("C'est définitif.")}`, { danger: true, confirmLabel: t("Supprimer") }))) return;
    if (await run(() => deleteUserAccountAdmin(targetUserId), "Compte supprimé")) router.push("/dashboard/coach/communaute/membres");
  }

  return (
    <Group>
      <LinkRow icon={MessageCircle} title={t("Lui écrire")} href={`/dashboard/coach/messages/${targetUserId}`} />
      <ActionRow icon={LogOut} title={t("Déconnecter")} disabled={busy} onClick={() => void disconnect()} />
      <ActionRow icon={Trash2} title={t("Supprimer le compte")} danger disabled={busy} onClick={() => void remove()} />
    </Group>
  );
}
