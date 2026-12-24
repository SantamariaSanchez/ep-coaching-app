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
export interface Marges { haut: number; bas: number; gauche: number; droite: number; icones: number; droiteIcones: number }
/** Zone sans boutons Instagram ; à droite, les icônes commencent plus bas que `icones`. */
export const MARGES: Marges = { haut: 200, bas: 1560, gauche: 40, droite: 1040, icones: 1050, droiteIcones: 965 };
export interface Format { nom: "reel" | "youtube"; W: number; H: number; marges: Marges }
/** La vidéo reçue décide : debout, un reel ; couchée, YouTube (durée affichée en bas à droite, barre de lecture en bas). */
export const formatDe = (largeur: number, hauteur: number): Format =>
  largeur > hauteur
    ? { nom: "youtube", W: 1920, H: 1080, marges: { haut: 50, bas: 1010, gauche: 80, droite: 1840, icones: 930, droiteIcones: 1700 } }
    : { nom: "reel", W: REEL_W, H: REEL_H, marges: MARGES };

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

/** Rang du premier mot d'un texte dans la voix, autour de `a`. Refuse un texte qui n'est pas dit. */
function trouver(voulus: string[], a: number, liste: MontageWord[], nom: string): number {
  let debut = -1;
  liste.forEach((m, i) => {
    if (Math.abs(m.debut - a) > 2 || !voulus.every((v, k) => liste[i + k] && norm(liste[i + k].texte) === norm(v))) return;
    if (debut < 0 || Math.abs(m.debut - a) < Math.abs(liste[debut].debut - a)) debut = i;
  });
  if (debut < 0) throw new Error(`${nom} : ces mots ne sont pas dits autour de ${a} s`);
  return debut;
}

/**
 * Sous-titres empilés (vidéos YouTube de Marvin Ndiaye, mesurées image par image le 24/12/2026) :
 * la phrase se construit en 1 à 4 lignes de tailles mêlées. Petits mots fins, mots pleins gras,
 * et un mot choisi pour son sens en serif italique, en cartouche ou en nombre.
 */
export type StyleMot = "petit" | "gras" | "serif" | "boite" | "nombre";
export interface Accent { a: number; texte: string; style: "serif" | "boite" | "gras" | "nombre"; /** Blanc au lieu de la couleur vive. */ blanc?: boolean }
export interface PileMot extends MontageWord { style: StyleMot; blanc?: boolean; /** Les mots d'un même accent restent ensemble. */ accent?: number }
/** `duo` : 2 petites lignes l'une sur l'autre, posées à gauche du mot fort. */
export interface PileLigne { duo?: PileMot[][]; mots: PileMot[] }
export interface Pile { lignes: PileLigne[]; debut: number; fin: number; /** La phrase d'avant remonte au lieu de disparaître. */ suite: boolean }

const PILE_MOTS = 9;
const LIGNE_CARACTERES = 15;
const PAUSE = 0.45;
const fort = (m: PileMot) => m.accent !== undefined;

export function empiler(liste: MontageWord[], accents: Accent[] = [], cles: string[] = []): Pile[] {
  const gros = new Set(cles.flatMap(mots).map(norm));
  const L: PileMot[] = liste.map((m, i) => (/\d/.test(m.texte) ? { ...m, style: "nombre", accent: -1 - i } : { ...m, style: gros.has(norm(m.texte)) || (norm(m.texte).length >= 5 && !LIANTS.has(norm(m.texte))) ? "gras" : "petit" }));
  accents.forEach((x, n) => {
    const voulus = mots(x.texte), nom = `Accent « ${x.texte} »`;
    if (!voulus.length || voulus.length > 3) throw new Error(`${nom} : 1 à 3 mots`);
    const d = trouver(voulus, x.a, liste, nom);
    voulus.forEach((_, k) => { L[d + k] = { ...L[d + k], style: x.style, blanc: x.blanc, accent: x.style === "gras" ? undefined : n }; });
  });
  // « 200 grammes », « 3 séances » : deux nombres qui se suivent restent un seul bloc.
  L.forEach((m, i) => { const av = L[i - 1]; if (av && m.style === "nombre" && av.style === "nombre" && m.debut - av.fin < SILENCE) m.accent = av.accent; });

  const piles: PileMot[][] = [];
  let cur: PileMot[] = [];
  L.forEach((m) => {
    const av = cur[cur.length - 1];
    if (av) {
      const lies = fort(m) && m.accent === av.accent;
      const phrase = /[.!?…]$/.test(av.texte) || m.debut - av.fin > PAUSE;
      const forts = new Set(cur.filter(fort).map((x) => x.accent)).size;
      const plein = cur.length >= PILE_MOTS || (cur.length >= 5 && /[,;:]$/.test(av.texte)) || (fort(m) && !lies && forts >= 2);
      if (phrase || (plein && !lies)) {
        const suite: PileMot[] = [];
        while (!phrase && cur.length > 2 && suite.length < 2 && !fort(cur[cur.length - 1]) && LIANTS.has(norm(cur[cur.length - 1].texte))) suite.unshift(cur.pop()!);
        piles.push(cur);
        cur = suite;
      }
    }
    cur.push(m);
  });
  if (cur.length) piles.push(cur);

  return piles.map((p, i): Pile => {
    const fin = p[p.length - 1].fin, ap = piles[i + 1]?.[0].debut ?? Infinity, av = piles[i - 1]?.[piles[i - 1].length - 1];
    return { lignes: mettreEnLignes(p), debut: p[0].debut, fin: ap - fin < PAUSE ? ap : Math.min(ap, fin + 0.35), suite: Boolean(av && p[0].debut - av.fin < PAUSE && !/[.!?…]$/.test(av.texte)) };
  });
}

/** Les petits mots se rangent à côté du mot fort quand ils tiennent, sinon au-dessus. */
function mettreEnLignes(p: PileMot[]): PileLigne[] {
  const long = (g: PileMot[]) => g.map((m) => m.texte).join(" ").length;
  const suites: PileMot[][] = [];
  p.forEach((m) => { const d = suites[suites.length - 1]; if (d && fort(d[0]) === fort(m) && d[0].accent === m.accent) d.push(m); else suites.push([m]); });
  const out: PileLigne[] = [];
  suites.forEach((g, i) => {
    if (fort(g[0])) {
      const av = out[out.length - 1], q = av && !av.duo && !av.mots.some(fort) ? av.mots : null;
      if (q && long(q) <= 5 && long(g) <= 11) av.mots.push(...g);
      else if (q && q.length >= 2 && q.length <= 4 && long(q) <= 13 && q.every((m) => m.style === "petit") && long(g) <= 9) {
        const c = Math.ceil(q.length / 2);
        out[out.length - 1] = { duo: [q.slice(0, c), q.slice(c)], mots: g };
      } else out.push({ mots: g });
      return;
    }
    // « 1 heure », « 50 centimètres » : un petit nombre garde son unité à côté de lui.
    const av = out[out.length - 1]?.mots, n = av?.[av.length - 1];
    if (n?.style === "nombre" && n.texte.length <= 3 && n.debut < g[0].debut && !LIANTS.has(norm(g[0].texte)) && !/[.,;:!?…]$/.test(n.texte)) {
      av!.push(g[0]);
      g = g.slice(1);
      if (!g.length) return;
    }
    let l: PileMot[] = [];
    const lignes = [l];
    g.forEach((m) => { if (l.length && long([...l, m]) > LIGNE_CARACTERES) lignes.push((l = [])); l.push(m); });
    // Jamais un petit mot seul sur sa ligne : il rejoint celle d'avant.
    if (lignes.length > 1 && long(lignes[lignes.length - 1]) <= 3 && i === suites.length - 1) lignes[lignes.length - 2].push(...lignes.pop()!);
    lignes.forEach((mots) => out.push({ mots }));
  });
  return out;
}

export interface PlacePile { x: number; y: number; w: number; /** Bord partagé par les lignes. */ cote: "gauche" | "droite" | "torse" }
/**
 * Dans le vide à côté de la personne quand il y en a, sinon sur la poitrine. `y` : haut du bloc
 * sur la poitrine, milieu du bloc sur le côté. La boîte est élargie : la caméra avance un peu.
 */
export function placerPile(v: Visage | null, f: Format, force?: "gauche" | "droite" | "torse"): PlacePile {
  const { marges: m, W } = f;
  const b = v ?? { x: W * 0.42, y: f.H * 0.2, w: W * 0.16, h: f.H * 0.3 };
  const g = b.x - b.w * 0.45 - m.gauche, d = m.droite - (b.x + b.w * 1.45), menton = b.y + b.h;
  const torse = (): PlacePile => ({ cote: "torse", x: W / 2, y: f.nom === "reel" ? zonesLibres(v).ySousTitres : menton + b.h * 0.36, w: f.nom === "reel" ? 780 : 860 });
  const cote = (c: "gauche" | "droite"): PlacePile => ({ cote: c, x: c === "gauche" ? m.gauche + g / 2 : m.droite - d / 2, y: Math.min(m.bas - 260, Math.max(m.haut + 230, b.y + b.h * 0.6)), w: Math.min(720, (c === "gauche" ? g : d) * 0.94) });
  if (force === "torse") return torse();
  if (force) return cote(force);
  if (f.nom === "reel") return torse();
  const large = Math.max(g, d), decale = Math.abs(b.x + b.w / 2 - W / 2) > W * 0.07;
  return large >= 430 && (decale || m.bas - menton < 300) ? cote(g > d ? "gauche" : "droite") : torse();
}

/** Cale chaque temps fort sur les mots vraiment dits. Refuse un texte qui n'est pas dans la voix. */
export function placerForts(forts: Fort[], liste: MontageWord[]): { forts: FortCale[]; captions: Caption[]; reste: MontageWord[][] } {
  const pris = new Set<number>();
  const cales = [...forts].sort((x, y) => x.a - y.a).map((f): FortCale => {
    const voulus = f.lignes.flatMap(mots);
    const nom = `Temps fort « ${f.lignes.join(" ")} »`;
    if (!voulus.length || voulus.length > 7) throw new Error(`${nom} : 1 à 7 mots`);
    const debut = trouver(voulus, f.a, liste, nom);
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
  return { forts: cales, captions: captions.filter((c) => c.fin - c.debut > 0.05), reste: morceaux };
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
export function cadrages(liste: MontageWord[], coupes: number[], occupe: { debut: number; fin: number }[], duree: number, force = 1.12): { debut: number; fin: number; force: number; derive: number }[] {
  const bornes = [0];
  liste.forEach((m, i) => {
    if (!i || !/[.!?…]$/.test(liste[i - 1].texte)) return;
    const coupe = coupes.reduce((b, c) => (Math.abs(c - m.debut) < Math.abs(b - m.debut) ? c : b), Infinity);
    const t = Math.abs(coupe - m.debut) < 0.35 ? coupe : m.debut;
    if (t - bornes[bornes.length - 1] >= CADRE_MINI) bornes.push(t);
  });
  // Entre deux coupes, la caméra avance à peine (4 %) : l'image n'est jamais figée. Fixe pendant un dessin.
  return bornes.map((debut, i) => ({ debut, fin: bornes[i + 1] ?? duree, force: i % 2 ? force : 1, derive: DERIVE }))
    .filter((z) => z.fin - z.debut >= 1 && !occupe.some((s) => s.debut < z.fin && s.fin > z.debut));
}
const DERIVE = 0.04;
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
export const SCENE_TYPES = ["objets", "compare", "compteur", "courbe", "semaine", "proportion", "liste", "barre", "choix", "messages", "telephone", "classement", "geant", "note", "verdict", "etapes", "recap", "saisie", "commentaire", "colonnes", "photos", "plein", "mur", "empile", "arc", "cotes", "defile", "accroche", "decoupe", "affiche", "autocollants", "vitrine", "decor", "jeu", "fond", "nom", "libre"] as const;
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
const BORNES: Partial<Record<SceneType, [number, number]>> = { objets: [1, 4], compare: [2, 3], semaine: [1, 7], liste: [2, 4], choix: [2, 2], messages: [1, 3], classement: [2, 6], recap: [2, 6], colonnes: [2, 8], photos: [1, 3], mur: [4, 12], empile: [2, 5], arc: [2, 7], cotes: [1, 2], defile: [3, 9], accroche: [1, 3], affiche: [1, 4], autocollants: [1, 4], vitrine: [1, 3], decor: [2, 6], jeu: [1, 16], fond: [1, 3] };
const CADRES: Partial<Record<SceneType, Cadre>> = { geant: "visage", objets: "visage", note: "haut", verdict: "haut", etapes: "haut", recap: "haut", saisie: "sous", commentaire: "sous", plein: "plein", photos: "voile", telephone: "carte", liste: "carte", choix: "carte", classement: "carte", mur: "carte", empile: "sous", arc: "sous", cotes: "visage", defile: "sous", accroche: "sous", decoupe: "papier", affiche: "haut", autocollants: "visage", vitrine: "sous", decor: "visage", jeu: "visage", fond: "visage", nom: "visage", libre: "visage" };
/** Les seules scènes dessinées aussi pour le format couché. */
const YOUTUBE = new Set<SceneType>(["jeu", "geant", "fond", "nom", "plein", "libre"]);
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
export function verifierScenes(scenes: MontageScene[], forts: FortCale[], duree: number, zones: Zones, format: Format["nom"] = "reel"): { scenes: MontageScene[]; alertes: string[] } {
  const alertes: string[] = [];
  const out = scenes.map((s, i): MontageScene => {
    const nom = `Scène ${i + 1} (${s.type}, ${s.debut} s)`;
    if (!SCENE_TYPES.includes(s.type)) throw new Error(`${nom} : type inconnu`);
    if (format === "youtube" && !YOUTUBE.has(s.type)) throw new Error(`${nom} : pas prévue pour YouTube, prendre ${[...YOUTUBE].join(", ")}`);
    if (!(s.debut >= 0 && s.fin <= duree + 0.05)) throw new Error(`${nom} : hors du reel (${duree.toFixed(1)} s)`);
    if (s.fin - s.debut < 1.2) throw new Error(`${nom} : trop courte pour être lue`);
    const e = s.elements ?? [];
    const b = BORNES[s.type];
    if (b && !(s.type === "fond" && s.image) && (e.length < b[0] || e.length > b[1])) throw new Error(`${nom} : ${b[0]} à ${b[1]} éléments`);
    e.forEach((x) => { if (!(x.a >= s.debut && x.a <= s.fin - 0.4)) throw new Error(`${nom} : un élément arrive hors de la scène ou trop tard (${x.a} s)`); });
    const max = s.type === "messages" || s.type === "saisie" ? 14 : MAX_MOTS_ELEMENT;
    [s.titre, s.texte, s.question, s.faux, s.vrai, ...e.flatMap((x) => [x.texte, x.vers])].forEach((v) => {
      if (typeof v === "string" && mots(v).length > max) throw new Error(`${nom} : « ${v} » est trop long, ${max} mots au plus. On montre, on n'écrit pas la phrase.`);
    });
    if (e.length && Math.min(...e.map((x) => x.a)) - s.debut > 1.5 && ["liste", "compare", "messages", "classement", "recap"].includes(s.type)) throw new Error(`${nom} : vide trop longtemps, le premier élément doit arriver dans la seconde et demie`);
    const manque = (cle: string, ok: boolean) => { if (!ok) throw new Error(`${nom} : il manque « ${cle} »`); };
    if (s.type === "note" || s.type === "compteur") manque("vers", typeof s.vers === "number");
    if (["note", "saisie", "geant", "decoupe", "nom"].includes(s.type)) manque("texte", Boolean(s.texte));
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
    if (s.type === "libre") manque("page", Boolean(s.page));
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
