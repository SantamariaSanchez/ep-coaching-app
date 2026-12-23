"use client";

import { useEffect } from "react";
import { markFirstWin, onFirstWin } from "@/lib/push-moment";

// Notifications sans écran d'autorisation dans l'appli (2026-10-13, retour
// direct : « les autorisations, faut pas les mettre dans l'appli, c'est dans
// les paramètres du téléphone »).
//
// - Autorisation déjà donnée (dans l'appli ou dans Réglages > Applications >
//   EP Coaching > Notifications) : l'abonnement est créé ou resynchronisé en
//   silence, à chaque ouverture. Activer les notifs dans les réglages du
//   téléphone suffit donc, sans rien toucher dans l'appli.
// - Jamais demandée : au premier toucher APRÈS la première victoire (séance
//   finie, repas noté, bilan envoyé ; voir lib/push-moment.ts), le téléphone
//   affiche SON dialogue système (une seule fois par appareil). Aucun écran
//   maison avant.
// - Refusée : on ne redemande jamais, la personne réactive dans les réglages.
//
// Dans l'appli native, c'est NativeBridge qui s'en charge (push natif).

const ASKED_KEY = "ep-push-asked-v2";

function vapidKey(): ArrayBuffer | null {
  const b64 = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  if (!b64) return null;
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = window.atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0))).buffer as ArrayBuffer;
}

async function ensureSubscribed(): Promise<void> {
  const reg = await navigator.serviceWorker.register("/sw.js");
  await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    const key = vapidKey();
    if (!key) return;
    sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  }
  await fetch("/api/push/subscribe", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ subscription: sub.toJSON() }),
  });
}

export default function PushAutoSubscribe({ hadWin = false }: { hadWin?: boolean }) {
  // Victoire déjà connue du serveur (autre appareil, compte ancien, coach).
  useEffect(() => {
    if (hadWin) markFirstWin();
  }, [hadWin]);

  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator) || !("PushManager" in window) || typeof Notification === "undefined") return;
    if (document.documentElement.classList.contains("ep-native")) return;

    if (Notification.permission === "granted") {
      ensureSubscribed().catch(() => {});
      return;
    }
    if (Notification.permission === "denied") return;

    let asked = false;
    try {
      asked = localStorage.getItem(ASKED_KEY) === "1";
    } catch {}
    if (asked) return;

    const onFirstTap = () => {
      window.removeEventListener("pointerup", onFirstTap, true);
      try {
        localStorage.setItem(ASKED_KEY, "1");
      } catch {}
      Notification.requestPermission()
        .then((p) => (p === "granted" ? ensureSubscribed() : undefined))
        .catch(() => {});
    };
    // Un petit délai : elle voit d'abord que sa séance ou son repas est noté.
    let timer: ReturnType<typeof setTimeout> | undefined;
    const stop = onFirstWin(() => {
      timer = setTimeout(() => window.addEventListener("pointerup", onFirstTap, true), 4000);
    });
    return () => {
      stop();
      clearTimeout(timer);
      window.removeEventListener("pointerup", onFirstTap, true);
    };
  }, []);

  return null;
}
