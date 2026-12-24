"use client";

import { useState } from "react";
import { Info, RefreshCw } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { ActionRow, Group } from "@/components/settings/SettingsKit";

/** Une vieille version reste affichée ? On vide le cache. Les données ne bougent pas. */
export default function DeviceAboutCard({ version }: { version: string }) {
  const t = useT();
  const [busy, setBusy] = useState(false);

  async function clearCache() {
    setBusy(true);
    try {
      if ("caches" in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      if ("serviceWorker" in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.update().catch(() => undefined)));
      }
      sessionStorage.clear();
    } catch {}
    window.location.reload();
  }

  return (
    <Group>
      <ActionRow icon={RefreshCw} title={t("Mettre l'appli à jour")} hint={t("Si un écran reste figé")} disabled={busy} onClick={() => void clearCache()} />
      <div className="ep-group-row"><Info size={21} strokeWidth={1.8} aria-hidden /><span className="ep-group-text"><strong>{t("Version")}</strong></span><span className="ep-group-side">{version}</span></div>
    </Group>
  );
}
