// La recette en cours, gardée sur l'appareil (mode « Je cuisine »). À part de
// l'écran, pour le rouvrir sans le télécharger d'avance.
export const COOK_KEY = "ep-cook-session";
const COOK_TTL_MS = 4 * 3600 * 1000;

export interface CookSession {
  date: string;
  slot: string;
  portions: number;
  checked: string[];
  at: number;
}

export function readCookSession(today: string): CookSession | null {
  try {
    const raw = localStorage.getItem(COOK_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as CookSession;
    if (s.date !== today || Date.now() - s.at > COOK_TTL_MS) return null;
    return s;
  } catch {
    return null;
  }
}

export function writeCookSession(s: CookSession | null) {
  try {
    if (s) localStorage.setItem(COOK_KEY, JSON.stringify(s));
    else localStorage.removeItem(COOK_KEY);
  } catch {
    // Stockage indisponible : la vue marche quand même, sans reprise.
  }
}
