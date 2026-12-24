"use client";

import Select from "@/components/ui/Select";
import { useT } from "@/components/i18n/I18nProvider";
import { useEffect, useState } from "react";
import { Bell, Footprints, LifeBuoy, Moon, Send } from "lucide-react";
import Sheet from "@/components/ui/Sheet";
import { ActionRow, Group, LinkRow, Note, SwitchRow } from "@/components/settings/SettingsKit";
import InstallAppHint from "@/components/ui/InstallAppHint";
import { PEDOMETER_ENABLED_KEY } from "@/lib/pedometer";
import { setQuietHours } from "@/app/actions/quiet-hours";
import { sendTestPush, scheduleLockedTestPush } from "@/app/actions/notifications";
import PushDeliveryAlert from "@/components/settings/PushDeliveryAlert";

// Item 50 : même défaut que lib/quiet-hours.ts côté serveur — affiché tel
// quel tant que l'utilisateur n'a rien choisi explicitement.
const DEFAULT_QUIET_START = 22;
const DEFAULT_QUIET_END = 7;
const HOURS = Array.from({ length: 24 }, (_, h) => h);

// Hub unique pour tout ce que l'appli demande comme autorisations au
// téléphone/navigateur — avant, seules les notifications push avaient un
// vrai écran ; le reste (mouvement pour le podomètre, installation sur
// l'écran d'accueil) était éparpillé ou absent. Le statut du podomètre est
// géré et démarré depuis Steps (composants/steps/StepsClient) — pas
// dupliqué ici, on se contente de l'état lu en localStorage + un lien.
export default function PermissionsCard({
  pushSubscribed,
  stepsHref,
  quietHoursStart = null,
  quietHoursEnd = null,
}: {
  pushSubscribed: boolean;
  stepsHref: string;
  quietHoursStart?: number | null;
  quietHoursEnd?: number | null;
}) {
  const tr = useT();
  const [push, setPush] = useState(pushSubscribed);
  const [pushLoading, setPushLoading] = useState(false);
  const [pushError, setPushError] = useState<string | null>(null);
  const [pedometerEnabled, setPedometerEnabled] = useState(false);
  const [quietStart, setQuietStart] = useState(quietHoursStart ?? DEFAULT_QUIET_START);
  const [quietEnd, setQuietEnd] = useState(quietHoursEnd ?? DEFAULT_QUIET_END);
  const [quietSaving, setQuietSaving] = useState(false);
  const [testPushState, setTestPushState] = useState<"idle" | "sending" | "sent" | "error">("idle");

  // Nouveau : vérifier que le push arrive VRAIMENT (son, vibration) sans
  // attendre un vrai événement — voir app/actions/notifications.ts.
  const [lockedTest, setLockedTest] = useState<string | null>(null);
  const [help, setHelp] = useState(false);
  const [night, setNight] = useState(false);
  async function handleLockedTest() {
    setLockedTest("…");
    const res = await scheduleLockedTestPush();
    setLockedTest(res.ok ? res.at ?? "" : "error");
  }

  async function handleTestPush() {
    setTestPushState("sending");
    const res = await sendTestPush();
    setTestPushState(res.ok ? "sent" : "error");
    setTimeout(() => setTestPushState("idle"), 3000);
  }

  // MASTERCLASS.md Axe E : sans ça, un état changé ailleurs (autre appareil,
  // autre onglet) restait invisible tant que le composant ne remontait pas.
  useEffect(() => {
    setPush(pushSubscribed);
  }, [pushSubscribed]);
  // Multi-appareils (2026-10-08) : « Activées » doit dire si CET appareil
  // reçoit les notifications, pas seulement qu'un autre appareil du compte
  // les reçoit. Sinon le téléphone affichait « activées » sans rien recevoir.
  useEffect(() => {
    (async () => {
      try {
        if (!("serviceWorker" in navigator) || typeof Notification === "undefined") return;
        const reg = await navigator.serviceWorker.getRegistration();
        const sub = await reg?.pushManager.getSubscription();
        setPush(Notification.permission === "granted" && !!sub);
      } catch {}
    })();
  }, []);
  useEffect(() => {
    setQuietStart(quietHoursStart ?? DEFAULT_QUIET_START);
    setQuietEnd(quietHoursEnd ?? DEFAULT_QUIET_END);
  }, [quietHoursStart, quietHoursEnd]);

  async function saveQuietHours(start: number, end: number) {
    const previousStart = quietStart;
    const previousEnd = quietEnd;
    setQuietStart(start);
    setQuietEnd(end);
    setQuietSaving(true);
    const res = await setQuietHours(start, end);
    setQuietSaving(false);
    if (res.error) {
      // MASTERCLASS.md Axe B : sans ça, un échec serveur laissait affichées
      // les heures qui viennent d'être choisies alors qu'elles n'ont pas
      // été enregistrées.
      setQuietStart(previousStart);
      setQuietEnd(previousEnd);
      return;
    }
  }

  // localStorage n'existe pas côté serveur : lire cette valeur pendant le
  // rendu (même via un initialiseur "lazy") produirait un mismatch
  // d'hydratation (le HTML serveur ne peut pas connaître ce que ce navigateur
  // a stocké) — même compromis assumé que setIsDesktop dans DashboardNav.
  useEffect(() => {
    try {
      setPedometerEnabled(localStorage.getItem(PEDOMETER_ENABLED_KEY) === "1");
    } catch {
      // ignore
    }
  }, []);

  // Même mécanique que l'ancien bouton dans AccountActions — voir ce fichier
  // dans l'historique git pour le contexte complet sur pourquoi chaque étape
  // gère explicitement ses erreurs.
  async function enablePush() {
    setPushLoading(true);
    setPushError(null);
    try {
      if (!("serviceWorker" in navigator)) {
        setPushError("Ton navigateur ne supporte pas les notifications push.");
        return;
      }
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setPushError(
          permission === "denied"
            ? "Notifications bloquées. Autorise-les dans les réglages de ton navigateur pour ce site, puis réessaie."
            : "Activation annulée."
        );
        return;
      }
      const b64 = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!;
      const pad = "=".repeat((4 - (b64.length % 4)) % 4);
      const raw = window.atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
      const key = Uint8Array.from([...raw].map((c) => c.charCodeAt(0))).buffer as ArrayBuffer;
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
      const res = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subscription: sub.toJSON() }),
      });
      if (!res.ok) {
        setPushError("Erreur lors de l'enregistrement. Réessaie.");
        return;
      }
      setPush(true);
    } catch (e) {
      console.error(e);
      setPushError("Erreur lors de l'activation. Réessaie.");
    } finally {
      setPushLoading(false);
    }
  }

  async function disablePush() {
    setPush(false);
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      if (!sub) return;
      const res = await fetch("/api/push/subscribe", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint }) });
      if (!res.ok) throw new Error();
      await sub.unsubscribe();
    } catch {
      setPush(true);
      setPushError("Impossible de les couper, réessaie.");
    }
  }

  const hh = (h: number) => `${h} h`;
  return (
    <>
      <PushDeliveryAlert />
      <Group>
        <SwitchRow icon={Bell} title={tr("Notifications")} hint={pushError ? tr(pushError) : push ? undefined : tr("Pour tes séances, tes repas et tes messages")} on={push} disabled={pushLoading} onChange={(v) => { void (v ? enablePush() : disablePush()); }} />
        {/* Coupe le son et la vibration la nuit, jamais la notification dans l'appli. */}
        {push && <ActionRow icon={Moon} title={tr("Silence la nuit")} side={`${hh(quietStart)} ${tr("à")} ${hh(quietEnd)}`} onClick={() => setNight(true)} />}
        {push && <ActionRow icon={Send} title={tr("Recevoir un essai")} side={testPushState === "sent" ? tr("Envoyé") : testPushState === "error" ? tr("Échec") : ""} disabled={testPushState === "sending"} onClick={() => void handleTestPush()} />}
        {push && <ActionRow icon={LifeBuoy} title={tr("Elles arrivent en retard")} onClick={() => setHelp(true)} />}
        <LinkRow icon={Footprints} title={tr("Pas")} href={stepsHref} side={pedometerEnabled ? tr("Compté") : undefined} />
      </Group>
      <Note>{tr("Caméra, micro, photos : Réglages du téléphone, Applications, EP Coaching, Autorisations.")}</Note>
      <InstallAppHint />

      {night && (
        <Sheet label={tr("Silence la nuit")} onClose={() => setNight(false)}>
          <h2 className="ep-sheet-title" style={{ marginBottom: 18, paddingRight: 52 }}>{tr("Silence la nuit")}</h2>
          <div className="ep-form" style={{ gridTemplateColumns: "1fr 1fr" }}>
            {([["Début", quietStart, (h: number) => saveQuietHours(h, quietEnd)], ["Fin", quietEnd, (h: number) => saveQuietHours(quietStart, h)]] as const).map(([label, value, save]) => (
              <Select key={label} className="ep-input" value={value} disabled={quietSaving} aria-label={tr(label)} onChange={(e) => void save(Number(e.target.value))}>
                {HOURS.map((h) => <option key={h} value={h}>{hh(h)}</option>)}
              </Select>
            ))}
          </div>
        </Sheet>
      )}
      {help && (
        <Sheet label={tr("Notifications")} onClose={() => setHelp(false)}>
          <h2 className="ep-sheet-title" style={{ marginBottom: 12, paddingRight: 52 }}>{push ? tr("Elles arrivent en retard") : tr("Notifications")}</h2>
          <ol className="ep-steps">
            {/* L'envoi part à l'heure : c'est l'économie de batterie du téléphone qui retient la notification. */}
            <li>{tr("Paramètres du téléphone, Applications, EP Coaching (ou Chrome), Batterie : « Sans restriction ».")}</li>
            <li>{tr("Notifications, EP Coaching (ou Chrome) : autorisées, avec le son.")}</li>
            <li>{tr("Samsung : Batterie, Limites d'utilisation en arrière-plan, retire l'appli des applis en veille.")}</li>
            <li>{tr("Xiaomi, Oppo, Huawei : active le « Démarrage automatique ».")}</li>
          </ol>
          <div className="ep-group ep-settings" data-inset style={{ marginTop: 12 }}>
            <ActionRow icon={Moon} title={tr("Essai, appli fermée")} hint={lockedTest && lockedTest !== "…" && lockedTest !== "error" ? tr("Prévue à {h} : ferme l'appli et verrouille ton téléphone", { h: lockedTest }) : lockedTest === "error" ? tr("Échec, réessaie") : tr("Tu la reçois dans 2 minutes")} disabled={lockedTest === "…"} onClick={() => void handleLockedTest()} />
            <ActionRow icon={Bell} title={tr("Relier à nouveau ce téléphone")} disabled={pushLoading} onClick={() => void enablePush().then(() => setHelp(false))} />
          </div>
        </Sheet>
      )}
    </>
  );
}
