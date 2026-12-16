"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { FIRST_SOURCE_KEY, shouldTrack } from "@/lib/visit-tracking";

// Une visite par page publique et par onglet (lib/visit-tracking.ts).
// Aucun cookie : sessionStorage seulement, pour ne pas recompter un rechargement.
export default function VisitBeacon() {
  const path = usePathname();
  useEffect(() => {
    if (!path || !shouldTrack(path)) return;
    const key = `ep-visit:${path}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      // stockage bloqué : on compte quand même
    }
    // Même paramètre que les liens suivis des leads (lib/lead-origin.ts : ?src=).
    const q = new URLSearchParams(window.location.search);
    const utm = q.get("src") ?? q.get("utm_source");
    // Première source de l'onglet, relue à l'inscription (attribution du lead).
    if (utm) {
      try {
        if (!sessionStorage.getItem(FIRST_SOURCE_KEY)) sessionStorage.setItem(FIRST_SOURCE_KEY, utm.slice(0, 40));
      } catch {
        // stockage bloqué
      }
    }
    const body = JSON.stringify({ path, ref: document.referrer || null, utm });
    try {
      if (!navigator.sendBeacon?.("/api/public/visit", new Blob([body], { type: "application/json" }))) {
        void fetch("/api/public/visit", { method: "POST", body, headers: { "Content-Type": "application/json" }, keepalive: true });
      }
    } catch {
      // jamais bloquant
    }
  }, [path]);
  return null;
}
