import { REEL_CAPTION_MAX_WORDS } from "./reel-visual-codes";

/**
 * Montage d'un reel : calcul pur (sous-titres, temps forts, zones libres,
 * contrôle des scènes). Le rendu est dans scripts/montage-reel/. Le reel
 * arrive déjà coupé, avec sa voix : tous les temps sont ceux du fichier reçu.
 */
export interface MontageWord { texte: string; debut: number; fin: number }
export interface Caption { mots: MontageWord[]; debut: number; fin: number }
/** Bloc affiché : 1 ou 2 lignes, chaque mot arrive quand il est dit (style Marvin Ndiaye, relevé image par image le 24/12/2026). */
export interface Bloc { lignes: { mots: (MontageWord & { cle: boolean })[] }[]; debut: number; fin: number }
/** Temps fort demandé : les mots tels qu'ils sont dits, une ligne en CAPITALES s'affiche en énorme. */
export interface Fort { a: number; lignes: string[] }
export interface FortCale { debut: number; fin: number; lignes: { grand: boolean; mots: MontageWord[] }[] }

export const REEL_W = 1080;
export const REEL_H = 1920;
/** Zone sans boutons Instagram ; à droite, les icônes commencent plus bas que `icones`. */
export const MARGES = { haut: 200, bas: 1560, gauche: 40, droite: 1040, icones: 1050, droiteIcones: 965 } as const;

const norm = (s: string) => s.toLowerCase().replace(/œ/g, "oe").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");
const mots = (s: string) => s.trim().split(/\s+/).filter(Boolean);

/** Un groupe ne finit jamais sur un petit mot qui appelle la suite. */
const LIANTS = new Set("le la les l un une de des du d a au aux et ou que qui je tu il elle on nous vous ils elles ne ton ta tes mon ma mes son sa ses ce cette ces en dans pour par sur avec sans si c est plus tres trop pas quand".split(" "));
const MAX_CARACTERES = 20;
const SILENCE = 0.35;

/** Fil des sous-titres : 1 à 4 mots, coupés à la ponctuation, aux silences et au sens. */
export function groupCaptions(liste: MontageWord[]): Caption[] {
  const groupes: MontageWord[][] = [];
  let cur: MontageWord[] = [];
  const longueur = (g: MontageWord[]) => g.map((m) => m.texte).join(" ").length;
  liste.forEach((m) => {
    const prev = cur[cur.length - 1];
    if (prev) {
      const phrase = /[.,;:!?…]$/.test(prev.texte) || m.debut - prev.fin > SILENCE;
      const plein = cur.length >= REEL_CAPTION_MAX_WORDS || longueur([...cur, m]) > MAX_CARACTERES;
      if (phrase || plein) {
        const suite: MontageWord[] = [];
        // « tu fais du | leg curl » : le petit mot part avec la suite.
        while (!phrase && cur.length > 1 && suite.length < 2 && LIANTS.has(norm(cur[cur.length - 1].texte)) && longueur([cur[cur.length - 1], ...suite, m]) <= MAX_CARACTERES) suite.unshift(cur.pop()!);
        groupes.push(cur);
        cur = suite;
      }
    }
    cur.push(m);
  });
  if (cur.length) groupes.push(cur);
  const out = groupes.map((g) => ({ mots: g, debut: g[0].debut, fin: g[g.length - 1].fin }));
  // Changement sec, sans trou : un groupe reste jusqu'au suivant quand le silence est court.
  out.forEach((c, i) => {
    const next = out[i + 1];
    if (next && next.debut - c.fin < SILENCE) c.fin = next.debut;
    else c.fin += 0.15;
  });
  return out;
}

/** Les lignes vont par 2 tant que la phrase continue. `cles` : ce qui s'affiche en gros ; un nombre l'est toujours. */
export function groupBlocs(captions: Caption[], cles: string[] = []): Bloc[] {
  const gros = new Set(cles.flatMap(mots).map(norm));
  const out: Bloc[] = [];
  let suite = false;
  captions.forEach((c, i) => {
    const ligne = { mots: c.mots.map((m) => ({ ...m, cle: gros.has(norm(m.texte)) || /\d/.test(m.texte) })) };
    const b = out[out.length - 1];
    if (suite && b.lignes.length < 2 && Math.abs(c.debut - b.fin) < 0.05) {
      b.lignes.push(ligne);
      b.fin = c.fin;
    } else out.push({ lignes: [ligne], debut: c.debut, fin: c.fin });
    suite = !/[.!?…]$/.test(captions[i].mots[captions[i].mots.length - 1].texte);
  });
  return out;
}

/** Cale chaque temps fort sur les mots vraiment dits. Refuse un texte qui n'est pas dans la voix. */
export function placerForts(forts: Fort[], liste: MontageWord[]): { forts: FortCale[]; captions: Caption[] } {
  const pris = new Set<number>();
  const cales = [...forts].sort((x, y) => x.a - y.a).map((f): FortCale => {
    const voulus = f.lignes.flatMap(mots);
    const nom = `Temps fort « ${f.lignes.join(" ")} »`;
    if (!voulus.length || voulus.length > 7) throw new Error(`${nom} : 1 à 7 mots`);
    let debut = -1;
    liste.forEach((m, i) => {
      if (Math.abs(m.debut - f.a) > 2 || !voulus.every((v, k) => liste[i + k] && norm(liste[i + k].texte) === norm(v))) return;
      if (debut < 0 || Math.abs(m.debut - f.a) < Math.abs(liste[debut].debut - f.a)) debut = i;
    });
    if (debut < 0) throw new Error(`${nom} : ces mots ne sont pas dits autour de ${f.a} s`);
    voulus.forEach((_, k) => {
      if (pris.has(debut + k)) throw new Error(`${nom} : chevauche un autre temps fort`);
      pris.add(debut + k);
    });
    let k = debut;
    const lignes = f.lignes.map((l) => ({
      grand: l === l.toUpperCase() && /[A-ZÀ-Ý0-9]/.test(l),
      mots: mots(l).map((texte) => ({ ...liste[k++], texte })),
    }));
    const dernier = liste[k - 1];
    const suivant = liste[k]?.debut ?? Infinity;
    // Il reste lisible, puis part d'un coup quand la phrase reprend.
    return { debut: liste[debut].debut, fin: Math.max(dernier.debut + 0.6, Math.min(suivant, dernier.fin + 0.7)), lignes };
  });
  // Les morceaux du fil autour des temps forts se découpent séparément.
  const morceaux: MontageWord[][] = [[]];
  liste.forEach((m, i) => (pris.has(i) ? morceaux.push([]) : morceaux[morceaux.length - 1].push(m)));
  const captions = morceaux.flatMap(groupCaptions).map((c) => {
    const avant = cales.find((f) => c.debut >= f.debut && c.debut < f.fin);
    const apres = cales.find((f) => f.debut >= c.debut && f.debut < c.fin);
    return { ...c, debut: avant ? avant.fin : c.debut, fin: apres ? apres.debut : c.fin };
  });
  return { forts: cales, captions: captions.filter((c) => c.fin - c.debut > 0.05) };
}

/** Boîte du visage, en pixels du reel (1080 × 1920). */
export interface Visage { x: number; y: number; w: number; h: number }
/**
 * Où se pose un dessin : `haut` au-dessus de la tête, `visage` autour d'elle, `torse` à même
 * la vidéo sous le menton, `carte` au-dessus de la vidéo rangée dans une carte d'où la tête
 * dépasse, `voile` devant la vidéo floutée, `papier` sur du papier avec la personne découpée,
 * `plein` remplace l'image, `sous` prend la place des sous-titres.
 */
export type Cadre = "haut" | "visage" | "torse" | "carte" | "voile" | "papier" | "plein" | "sous";
interface Boite { x: number; y: number; w: number; h: number }
export interface Zones { ySousTitres: number; haut: Boite; torse: Boite | null; voile: Boite; carte: Boite }

/** Le titre et les étiquettes se posent au-dessus de la tête ; les cheveux dépassent de la boîte du visage. */
export const yTitre = (visage: Visage | null) => Math.max(MARGES.haut + 10, Math.min(330, (visage?.y ?? 520) - 330));

/**
 * Changements de cadre secs, une phrase sur deux, comme Marvin Ndiaye seul face caméra. Ils se
 * calent sur les coupes déjà faites quand il y en a une tout près. Plein cadre pendant un dessin.
 */
export function cadrages(liste: MontageWord[], coupes: number[], occupe: { debut: number; fin: number }[], duree: number, force = 1.12): { debut: number; fin: number; force: number }[] {
  const bornes = [0];
  liste.forEach((m, i) => {
    if (!i || !/[.!?…]$/.test(liste[i - 1].texte)) return;
    const coupe = coupes.reduce((b, c) => (Math.abs(c - m.debut) < Math.abs(b - m.debut) ? c : b), Infinity);
    const t = Math.abs(coupe - m.debut) < 0.35 ? coupe : m.debut;
    if (t - bornes[bornes.length - 1] >= CADRE_MINI) bornes.push(t);
  });
  const out: { debut: number; fin: number; force: number }[] = [];
  bornes.forEach((debut, i) => {
    if (i % 2 === 0) return;
    const fin = bornes[i + 1] ?? duree;
    if (fin - debut >= 1 && !occupe.some((s) => s.debut < fin && s.fin > debut)) out.push({ debut, fin, force });
  });
  return out;
}
const CADRE_MINI = 2;

/** Où poser les choses sans jamais couvrir le visage. Sans visage trouvé : cadrage habituel face caméra. */
export function zonesLibres(visage: Visage | null): Zones {
  const menton = visage ? visage.y + visage.h : 960;
  const ySousTitres = Math.round(Math.min(1420, Math.max(1130, menton + 90)));
  const y = Math.round(menton + 150);
  const h = MARGES.bas - y;
  return { ySousTitres, torse: h >= 380 ? { x: 70, y, w: 880, h } : null, haut: { x: 60, y: yTitre(visage), w: 920, h: 210 }, voile: { x: 90, y: 420, w: 900, h: 720 }, carte: { x: 90, y: 215, w: 900, h: 650 } };
}

/** Motion designs (dessinés dans scripts/montage-reel/scene.html). */
export const SCENE_TYPES = ["objets", "compare", "compteur", "courbe", "semaine", "proportion", "liste", "barre", "choix", "messages", "telephone", "classement", "geant", "note", "verdict", "etapes", "recap", "saisie", "commentaire", "colonnes", "photos", "plein", "mur", "empile", "arc", "cotes", "defile", "accroche", "decoupe", "affiche", "autocollants", "vitrine", "decor", "jeu"] as const;
export type SceneType = (typeof SCENE_TYPES)[number];
export interface SceneElement { a: number; texte?: string; image?: string; [cle: string]: unknown }
export interface MontageScene {
  type: SceneType;
  debut: number;
  fin: number;
  cadre?: Cadre;
  titre?: string;
  texte?: string;
  /** Chaque élément arrive quand il est dit (« a »). */
  elements?: SceneElement[];
  [cle: string]: unknown;
}

const MAX_MOTS_ELEMENT = 5;
const BORNES: Partial<Record<SceneType, [number, number]>> = { objets: [1, 4], compare: [2, 3], semaine: [1, 7], liste: [2, 4], choix: [2, 2], messages: [1, 3], classement: [2, 6], recap: [2, 6], colonnes: [2, 8], photos: [1, 3], mur: [4, 12], empile: [2, 5], arc: [2, 7], cotes: [1, 2], defile: [3, 9], accroche: [1, 3], affiche: [1, 4], autocollants: [1, 4], vitrine: [1, 3], decor: [2, 6], jeu: [1, 16] };
const CADRES: Partial<Record<SceneType, Cadre>> = { geant: "visage", objets: "visage", note: "haut", verdict: "haut", etapes: "haut", recap: "haut", saisie: "sous", commentaire: "sous", plein: "plein", photos: "voile", telephone: "carte", liste: "carte", choix: "carte", classement: "carte", mur: "carte", empile: "sous", arc: "sous", cotes: "visage", defile: "sous", accroche: "sous", decoupe: "papier", affiche: "haut", autocollants: "visage", vitrine: "sous", decor: "visage", jeu: "visage" };
/** Cadres au choix pour un dessin. */
const LIBRES: Cadre[] = ["torse", "carte", "voile"];
/** Un plan qui remplace le visage : 5 secondes et 4 par minute au plus (page 66 de Notion). */
const PLAN_MAX = 5;
const PLANS_PAR_MINUTE = 4;

export interface Sommaire { titre: string; debut?: number; fin?: number; elements: { a: number; texte: string }[] }
export function verifierSommaire(s: Sommaire, duree: number): void {
  if (s.elements.length < 2 || s.elements.length > 6) throw new Error("Sommaire : 2 à 6 lignes");
  s.elements.forEach((e, i) => {
    if (e.texte.length > 18) throw new Error(`Sommaire : « ${e.texte} » est trop long, 18 caractères au plus`);
    if (e.a > duree || (i && e.a <= s.elements[i - 1].a)) throw new Error("Sommaire : les lignes se remplissent dans l'ordre, pendant le reel");
  });
}

/** Refuse ce qui serait illisible, bavard ou mal placé. `alertes` : à regarder, sans bloquer. */
export function verifierScenes(scenes: MontageScene[], forts: FortCale[], duree: number, zones: Zones): { scenes: MontageScene[]; alertes: string[] } {
  const alertes: string[] = [];
  const out = scenes.map((s, i): MontageScene => {
    const nom = `Scène ${i + 1} (${s.type}, ${s.debut} s)`;
    if (!SCENE_TYPES.includes(s.type)) throw new Error(`${nom} : type inconnu`);
    if (!(s.debut >= 0 && s.fin <= duree + 0.05)) throw new Error(`${nom} : hors du reel (${duree.toFixed(1)} s)`);
    if (s.fin - s.debut < 1.2) throw new Error(`${nom} : trop courte pour être lue`);
    const e = s.elements ?? [];
    const b = BORNES[s.type];
    if (b && (e.length < b[0] || e.length > b[1])) throw new Error(`${nom} : ${b[0]} à ${b[1]} éléments`);
    e.forEach((x) => { if (!(x.a >= s.debut && x.a <= s.fin - 0.4)) throw new Error(`${nom} : un élément arrive hors de la scène ou trop tard (${x.a} s)`); });
    const max = s.type === "messages" || s.type === "saisie" ? 14 : MAX_MOTS_ELEMENT;
    [s.titre, s.texte, s.question, s.faux, s.vrai, ...e.flatMap((x) => [x.texte, x.vers])].forEach((v) => {
      if (typeof v === "string" && mots(v).length > max) throw new Error(`${nom} : « ${v} » est trop long, ${max} mots au plus. On montre, on n'écrit pas la phrase.`);
    });
    if (e.length && Math.min(...e.map((x) => x.a)) - s.debut > 1.5 && ["liste", "compare", "messages", "classement", "recap"].includes(s.type)) throw new Error(`${nom} : vide trop longtemps, le premier élément doit arriver dans la seconde et demie`);
    const manque = (cle: string, ok: boolean) => { if (!ok) throw new Error(`${nom} : il manque « ${cle} »`); };
    if (s.type === "note" || s.type === "compteur") manque("vers", typeof s.vers === "number");
    if (["note", "saisie", "geant", "decoupe"].includes(s.type)) manque("texte", Boolean(s.texte));
    if (s.type === "verdict") {
      const o = s.options as string[] | undefined;
      manque("options et choix", Array.isArray(o) && o.length === 2 && (s.choix === 0 || s.choix === 1));
    }
    if (s.type === "verdict" || s.type === "saisie" || s.type === "commentaire") manque("a", typeof s.a === "number" && s.a >= s.debut && s.a < s.fin);
    if (s.type === "commentaire") manque("mot", typeof s.mot === "string" && s.mot.length > 0 && s.mot.length <= 14);
    if (s.type === "etapes") manque("total et actif", typeof s.total === "number" && s.total >= 2 && s.total <= 10 && typeof s.actif === "number" && s.actif >= 1 && s.actif <= s.total);
    if (s.type === "colonnes") manque("gauche, droite et col", Boolean(s.gauche && s.droite) && e.every((x) => x.col === 0 || x.col === 1) && e.filter((x) => x.col === 0).length <= 4 && e.filter((x) => x.col === 1).length <= 4);
    if (s.type === "colonnes") e.forEach((x) => { if ((x.texte ?? "").length > 18) throw new Error(`${nom} : « ${x.texte} » ne tient pas dans une colonne, 18 caractères au plus`); });
    if (s.type === "jeu") e.forEach((x) => {
      const cles = x.cles as { a: number }[] | undefined;
      manque("texte, image, nombre ou forme", Boolean(x.texte || x.image || x.nombre || x.forme));
      if (!cles?.length || cles.some((c, j) => !(c.a >= s.debut && c.a < s.fin) || (j > 0 && c.a < cles[j - 1].a))) throw new Error(`${nom} : les états (« cles ») se suivent, pendant la scène`);
    });
    if (s.type === "plein") {
      manque("image", Boolean(s.image));
      if (s.fin - s.debut > PLAN_MAX) throw new Error(`${nom} : ${PLAN_MAX} secondes au plus sans voir le visage`);
    }
    let cadre: Cadre = CADRES[s.type] && !(s.cadre && LIBRES.includes(s.cadre) && LIBRES.includes(CADRES[s.type]!)) ? CADRES[s.type]! : (s.cadre ?? (zones.torse ? "torse" : "carte"));
    if (cadre === "torse" && !zones.torse) {
      alertes.push(`${nom} : pas assez de place sous le menton, la vidéo passe dans une carte`);
      cadre = "carte";
    }
    if (!["visage", "haut"].includes(cadre) && forts.some((f) => f.debut < s.fin && f.fin > s.debut)) throw new Error(`${nom} : un temps fort tombe pendant la scène, une seule chose à regarder à la fois`);
    return { ...s, cadre };
  });
  out.slice(1).forEach((s, i) => {
    if (s.debut < out[i].fin - 0.001) throw new Error(`Scènes ${i + 1} et ${i + 2} : elles se chevauchent`);
  });
  const plans = out.filter((s) => s.cadre === "plein" || s.cadre === "voile").length;
  if (plans > Math.max(2, Math.ceil((duree / 60) * PLANS_PAR_MINUTE))) alertes.push(`${plans} plans cachent le visage : ${PLANS_PAR_MINUTE} par minute au plus`);
  const cartes = out.filter((s) => s.cadre === "carte" || s.cadre === "voile").length;
  if (cartes > 1 && cartes > out.length / 3) alertes.push(`${cartes} scènes sur ${out.length} rangent la vidéo dans une carte : montrer l'idée par un mouvement (« jeu ») plutôt que l'écrire`);
  const couvert = out.reduce((n, s) => n + s.fin - s.debut, 0) / duree;
  if (couvert > 0.6) alertes.push(`Motion design sur ${Math.round(couvert * 100)} % du reel : garder plus de passages bruts, face caméra`);
  forts.slice(1).forEach((f, i) => { if (f.debut - forts[i].fin < 2.5) alertes.push(`Temps forts à ${forts[i].debut.toFixed(1)} et ${f.debut.toFixed(1)} s : trop rapprochés, ils ne marquent plus`); });
  return { scenes: out, alertes };
}
