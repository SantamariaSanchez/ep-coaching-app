// « Ma salle » : la position reste sur ce téléphone, jamais envoyée au serveur.
const KEY = "ep-salle";
const NEAR_M = 200;

export interface Place { lat: number; lng: number }

/** Distance en mètres entre deux points. */
export function metersBetween(a: Place, b: Place): number {
  const rad = Math.PI / 180;
  const x = (b.lng - a.lng) * rad * Math.cos(((a.lat + b.lat) / 2) * rad);
  const y = (b.lat - a.lat) * rad;
  return Math.hypot(x, y) * 6371000;
}

export function savedGym(): Place | null {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? "null");
    return typeof p?.lat === "number" && typeof p?.lng === "number" ? p : null;
  } catch { return null; }
}

export function saveGym(p: Place | null) {
  try { if (p) localStorage.setItem(KEY, JSON.stringify(p)); else localStorage.removeItem(KEY); } catch { /* navigation privée */ }
}

export const whereAmI = () => new Promise<Place>((ok, ko) =>
  navigator.geolocation.getCurrentPosition((p) => ok({ lat: p.coords.latitude, lng: p.coords.longitude }), ko, { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }));

/** Vrai si on est à la salle. Ne déclenche jamais la demande du téléphone. */
export async function isAtGym(): Promise<boolean> {
  const gym = savedGym();
  if (!gym || !navigator.permissions) return false;
  try {
    if ((await navigator.permissions.query({ name: "geolocation" })).state !== "granted") return false;
    return metersBetween(gym, await whereAmI()) < NEAR_M;
  } catch { return false; }
}
