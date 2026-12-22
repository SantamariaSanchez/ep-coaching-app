import { REEL_CAPTION_MAX_WORDS } from "./reel-visual-codes";

/**
 * Montage d'un reel selon le standard visuel (lib/reel-visual-codes.ts) :
 * calcul pur (coupes, sous-titres, scènes). Le rendu animé est dans
 * scripts/montage-reel/. Tous les temps d'entrée sont ceux du rush, en
 * secondes ; ils sont recalés ici après les coupes.
 */
export interface MontageWord { texte: string; debut: number; fin: number }
export type Segment = [debut: number, fin: number];
export interface Caption { mots: MontageWord[]; debut: number; fin: number }

export const REEL_W = 1080;
export const REEL_H = 1920;

/** Temps du rush → temps du montage ; null si l'instant est coupé. */
export function remapTime(t: number, gardes: Segment[]): number | null {
  let offset = 0;
  for (const [a, b] of gardes) {
    if (t >= a && t <= b) return offset + t - a;
    offset += b - a;
  }
  return null;
}

/** Mots gardés, recalés après les coupes (un mot à cheval sur une coupe tombe). */
export function remapWords(mots: MontageWord[], gardes: Segment[]): MontageWord[] {
  return mots.flatMap((m) => {
    const seg = gardes.find(([a, b]) => m.debut >= a && m.fin <= b);
    if (!seg) return [];
    const debut = remapTime(m.debut, [...gardes.slice(0, gardes.indexOf(seg)), seg])!;
    return [{ ...m, debut, fin: debut + m.fin - m.debut }];
  });
}

/** Groupes de sous-titres : 4 mots au plus, coupés à la ponctuation, aux silences et à 22 caractères. */
export function groupCaptions(mots: MontageWord[]): Caption[] {
  const out: Caption[] = [];
  let cur: Caption | null = null;
  for (const m of mots) {
    const prev = cur?.mots[cur.mots.length - 1].texte ?? "";
    const full = cur && (
      cur.mots.length >= REEL_CAPTION_MAX_WORDS ||
      /[.,;:!?…]$/.test(prev) ||
      m.debut - cur.fin > 0.35 ||
      [...cur.mots, m].map((x) => x.texte).join(" ").length > 22
    );
    if (!cur || full) {
      cur = { mots: [m], debut: m.debut, fin: m.fin };
      out.push(cur);
    } else {
      cur.mots.push(m);
      cur.fin = m.fin;
    }
  }
  // Pas de clignotement : un groupe reste jusqu'au suivant quand le silence est court.
  out.forEach((c, i) => {
    const next = out[i + 1];
    if (next && next.debut - c.fin < 0.35) c.fin = next.debut;
  });
  return out;
}

/** Types de scène du montage (dessinés dans scripts/montage-reel/scene.html). */
export const SCENE_TYPES = ["visage", "schema", "chiffre", "cartes", "classement", "commentaires"] as const;
export type SceneType = (typeof SCENE_TYPES)[number];
export interface MontageScene {
  type: SceneType;
  debut: number;
  fin: number;
  /** Apparitions dans la scène : chaque élément arrive quand il est dit (« a », temps du rush). */
  elements?: { a: number; texte?: string; image?: string; rang?: string; auteur?: string }[];
  titre?: string;
  [cle: string]: unknown;
}

/** Scènes recalées après les coupes. Refuse ce qui se chevauche, dure trop peu ou tombe dans une coupe. */
export function remapScenes(scenes: MontageScene[], gardes: Segment[]): MontageScene[] {
  const at = (t: number, quoi: string) => {
    const r = remapTime(t, gardes);
    if (r === null) throw new Error(`${quoi} (${t} s) tombe dans un passage coupé`);
    return r;
  };
  const out = scenes.map((s, i) => {
    const nom = `Scène ${i + 1} (${s.type})`;
    if (!SCENE_TYPES.includes(s.type)) throw new Error(`${nom} : type inconnu`);
    const debut = at(s.debut, `${nom}, début`);
    const fin = at(s.fin, `${nom}, fin`);
    if (fin - debut < 1) throw new Error(`${nom} : moins d'une seconde, illisible`);
    const elements = s.elements?.map((e) => {
      if (e.a < s.debut || e.a > s.fin) throw new Error(`${nom} : un élément arrive hors de la scène (${e.a} s)`);
      return { ...e, a: at(e.a, `${nom}, élément`) };
    });
    if ((s.type === "schema" || s.type === "classement") && !(elements?.length && Math.min(...elements.map((e) => e.a)) - debut <= 1.5)) {
      throw new Error(`${nom} : fiche vide trop longtemps, le premier élément doit arriver dans la seconde et demie`);
    }
    return { ...s, debut, fin, ...(elements ? { elements } : {}) };
  });
  out.slice(1).forEach((s, i) => {
    if (s.debut < out[i].fin - 0.001) throw new Error(`Scènes ${i + 1} et ${i + 2} : elles se chevauchent`);
  });
  return out;
}
