"use client";

import { useState } from "react";
import { Mail, Newspaper } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import { setMarketingEmailsEnabled, subscribeToNewsletter } from "@/app/actions/newsletter";
import { Group, SwitchRow } from "@/components/settings/SettingsKit";
import { safeAction } from "@/lib/safe-action";

/**
 * « Emails de conseils » : la même préférence que le lien « Ne plus recevoir
 * ces emails » en bas des emails (newsletter et relances). Les emails de
 * sécurité et d'abonnement arrivent toujours. La ligne « Newsletter »
 * n'apparaît que pour qui ne l'a jamais demandée.
 */
export default function NewsletterPreferenceCard({ initialSubscribed, initialMarketingEnabled = true }: { initialSubscribed: boolean; initialMarketingEnabled?: boolean }) {
  const t = useT();
  const toast = useToast();
  const [emails, setEmails] = useState(initialMarketingEnabled);
  const [subscribed, setSubscribed] = useState(initialSubscribed);
  async function change(v: boolean) {
    setEmails(v);
    const res = await safeAction(() => setMarketingEmailsEnabled(v));
    if (res.error) { setEmails(!v); toast(t(res.error), { error: true }); }
  }
  async function subscribe() {
    if (subscribed) return;
    setSubscribed(true);
    const res = await safeAction(() => subscribeToNewsletter());
    if (res.error) { setSubscribed(false); toast(t(res.error), { error: true }); }
  }
  return (
    <Group>
      <SwitchRow icon={Mail} title={t("Emails de conseils")} on={emails} onChange={(v) => void change(v)} />
      {!initialSubscribed && emails && <SwitchRow icon={Newspaper} title={t("Newsletter")} on={subscribed} disabled={subscribed} onChange={() => void subscribe()} />}
    </Group>
  );
}
