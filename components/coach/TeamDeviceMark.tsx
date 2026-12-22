"use client";

import { useEffect } from "react";
import { TEAM_DEVICE_COOKIE } from "@/lib/visit-tracking";

// Marque l'appareil d'un coach : ses passages sur les pages publiques (tests de
// liens, relecture d'un guide) ne comptent plus comme des visites de prospectes.
export default function TeamDeviceMark() {
  useEffect(() => {
    document.cookie = `${TEAM_DEVICE_COOKIE}=1; path=/; max-age=31536000; samesite=lax; secure`;
  }, []);
  return null;
}
