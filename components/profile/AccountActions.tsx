"use client";

import { useRouter } from "next/navigation";
import { Download, KeyRound, LogOut, Mail, ShieldOff, Trash2 } from "lucide-react";
import { requestPasswordReset } from "@/app/auth/password-reset-action";
import { useT } from "@/components/i18n/I18nProvider";
import { useConfirm, useToast } from "@/components/ui/ConfirmDialogProvider";
import { ActionRow, Group, LinkRow, TextRow } from "@/components/settings/SettingsKit";
import { createClientSupabase } from "@/lib/supabase-client";
import { deleteOwnAccount, requestEmailChange } from "@/app/actions/account";
import { safeAction } from "@/lib/safe-action";

export default function AccountActions({ email, signOutRedirect }: { email: string | null; signOutRedirect: string }) {
  const t = useT();
  const toast = useToast();
  const ask = useConfirm();
  const router = useRouter();
  const sb = createClientSupabase();

  // Partout : coupe aussi les autres appareils (téléphone perdu ou prêté).
  async function signOut(everywhere: boolean) {
    await sb.auth.signOut(everywhere ? { scope: "global" } : undefined);
    router.push(signOutRedirect);
    router.refresh();
  }
  // Le lien passe par /auth/callback puis ouvre la page du nouveau mot de passe.
  async function resetPwd() {
    if (!email) return;
    await requestPasswordReset(email).catch(() => {});
    toast(t("Lien envoyé par email"));
  }
  async function remove() {
    if (!(await ask(t("Supprimer ton compte ? Tes données partent avec, pour de bon."), { danger: true, confirmLabel: t("Supprimer") }))) return;
    const res = await safeAction(() => deleteOwnAccount());
    if (res.error) { toast(t(res.error), { error: true }); return; }
    await sb.auth.signOut();
    router.push("/");
    router.refresh();
  }

  return (
    <>
      <Group>
        <TextRow
          icon={Mail}
          title={t("Email")}
          type="email"
          value=""
          side={email ?? ""}
          placeholder={t("Ta nouvelle adresse")}
          hint={t("Tu reçois un lien sur la nouvelle adresse, le changement se fait quand tu l'ouvres.")}
          action="Envoyer le lien"
          onSave={async (v) => {
            const res = await safeAction(() => requestEmailChange(v));
            if (!res.error) toast(t("Lien envoyé par email"));
            return res.error;
          }}
        />
        <ActionRow icon={KeyRound} title={t("Changer mon mot de passe")} onClick={() => void resetPwd()} />
        <LinkRow icon={Download} title={t("Exporter mes données")} href="/api/export-data" download />
      </Group>
      <Group>
        <ActionRow icon={LogOut} title={t("Se déconnecter")} onClick={() => void signOut(false)} />
        <ActionRow icon={ShieldOff} title={t("Se déconnecter partout")} onClick={() => void signOut(true)} />
        <ActionRow icon={Trash2} title={t("Supprimer mon compte")} danger onClick={() => void remove()} />
      </Group>
    </>
  );
}
