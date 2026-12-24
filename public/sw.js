// EP Coaching Service Worker — push notifications

// v2 : installable sur ordinateur et téléphone. Rien n'est mis en cache à part
// la petite page « Pas de connexion », affichée seulement quand une navigation
// échoue faute de réseau : les pages et les données restent toujours celles du
// serveur (aucun risque de contenu périmé).
const OFFLINE_CACHE = "ep-offline-v1";
const OFFLINE_URL = "/offline.html";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(OFFLINE_CACHE).then((c) => c.add(OFFLINE_URL)).catch(() => {}).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(clients.claim());
});

self.addEventListener("fetch", (event) => {
  if (event.request.mode !== "navigate") return;
  event.respondWith(
    fetch(event.request).catch(async () => (await caches.match(OFFLINE_URL)) || Response.error())
  );
});

self.addEventListener("push", (event) => {
  const data = event.data?.json() || {};
  const isAlarm = data.type === "alarm";

  event.waitUntil(
    (async () => {
      await self.registration.showNotification(data.title || "EP Coaching", {
        body: data.body || "Nouveau message",
        icon: "/brand/ep-192.png?v=2412",
        badge: "/brand/ep-badge.png",
        data: { url: data.url || "/", type: data.type, blockId: data.blockId },
        // Un réveil (type "alarm") doit rester affiché tant qu'il n'est pas
        // explicitement fermé/traité — sans ça, la notif peut disparaître
        // toute seule après quelques secondes sur certains appareils et
        // passer complètement inaperçue pendant le sommeil.
        requireInteraction: isAlarm,
        // Vibration sur TOUTES les notifs, pas seulement les reveils : le son
        // systeme depend du canal de notification du site cote Android (reglable
        // uniquement dans les parametres du telephone, hors de portee du code).
        // Sans vibration, une notif arrivant sur un canal silencieux ne laisse
        // aucun signal perceptible, d'ou le retour "les notifs font 0 son".
        vibrate: isAlarm ? [400, 200, 400, 200, 400, 200, 400] : [200, 100, 200],
        actions: isAlarm ? [{ action: "stop-alarm", title: "Arrêter" }] : undefined,
        silent: false,
        tag: isAlarm ? "ep-coaching-alarm" : undefined,
        // Retour direct 2026-09-11 ("j'ai eu QUE la notif du reveil") : le
        // cron (schedule-block-notify) relance cette meme notif toutes les
        // 5 min pendant 30 min tant qu'elle n'est pas acquittee (escalade
        // deja en place cote serveur) - mais sans `renotify`, reutiliser le
        // MEME tag ("ep-coaching-alarm") remplace la notif EN SILENCE d'un
        // envoi a l'autre (pas de nouvelle vibration, pas de nouvelle
        // alerte), navigateur par navigateur. Vu de l'utilisateur endormi :
        // une seule vraie alerte au tout premier envoi, puis plus rien de
        // perceptible malgre l'escalade qui tourne bien cote serveur.
        // `renotify: true` force chaque relance a re-alerter (revibrer)
        // comme une notif neuve, essentiel pour un reveil qui doit reveiller.
        renotify: isAlarm,
      });

      // Le son "silent: false" d'une Notification reste un bip système
      // discret, pas un vrai réveil qui sonne. Si un onglet de l'appli est
      // ouvert (au premier plan ou en arrière-plan), on lui demande de
      // jouer un vrai son d'alarme en boucle (voir components/ui/AlarmPlayer.tsx).
      // Si aucun onglet n'est ouvert, seule la notification système (avec
      // vibration) reste disponible : Apple/Android ne laissent pas un
      // service worker jouer du son en tâche de fond hors app ouverte.
      // Accusé de réception : mesure le retard réel entre l'envoi (pile à
      // l'heure côté serveur) et l'arrivée sur l'appareil. Un téléphone qui
      // retient les notifs (économie de batterie) est ainsi repéré, et
      // l'appli affiche le réglage à faire.
      if (data.sentAt) {
        try {
          const sub = await self.registration.pushManager.getSubscription();
          await fetch("/api/push/ack", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ sentAt: data.sentAt, endpoint: sub ? sub.endpoint : null }),
            credentials: "include",
          });
        } catch {
          // accusé de réception best-effort : la notif est déjà affichée
        }
      }

      if (isAlarm) {
        const windowClients = await clients.matchAll({ type: "window", includeUncontrolled: true });
        for (const client of windowClients) {
          client.postMessage({ type: "PLAY_ALARM", title: data.title, body: data.body, url: data.url || "/", blockId: data.blockId });
        }
      } else {
        // Retour direct : "faut que les notifs fassent reellement du son de
        // notif" — le silent:false d'une Notification systeme ne suffit pas
        // toujours (reglages Android/iOS, volume notif coupe). Si un onglet
        // de l'appli est ouvert, on lui demande de jouer un court son audible
        // en plus, voir components/ui/AlarmPlayer.tsx (listener PLAY_CHIME).
        const windowClients = await clients.matchAll({ type: "window", includeUncontrolled: true });
        for (const client of windowClients) {
          client.postMessage({ type: "PLAY_CHIME" });
        }
      }
    })()
  );
});

self.addEventListener("notificationclick", (event) => {
  const isStopAction = event.action === "stop-alarm";
  const isAlarmNotif = event.notification.data?.type === "alarm";
  const blockId = event.notification.data?.blockId;
  event.notification.close();
  event.waitUntil(
    (async () => {
      // Toute interaction avec une notif réveil (bouton "Arrêter" ou clic sur
      // la notif elle-même) vaut acquittement : arrête l'escalade côté cron
      // (voir app/api/cron/schedule-block-notify) sans quoi la notif
      // reviendrait toutes les 5 min même après que l'utilisateur l'a vue.
      if (isAlarmNotif && blockId) {
        fetch("/api/client/schedule-blocks/ack-alarm", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ blockId }),
          credentials: "include",
        }).catch(() => {});
      }

      const windowClients = await clients.matchAll({ type: "window", includeUncontrolled: true });
      // Le bouton "Arrêter" coupe le son dans tous les onglets ouverts,
      // sans forcément les mettre au premier plan.
      if (isStopAction) {
        for (const client of windowClients) {
          client.postMessage({ type: "STOP_ALARM" });
        }
        return;
      }
      for (const client of windowClients) {
        client.postMessage({ type: "STOP_ALARM" });
      }
      const url = event.notification.data?.url || "/";
      for (const client of windowClients) {
        if (client.url.includes(url) && "focus" in client) {
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(url);
      }
    })()
  );
});
