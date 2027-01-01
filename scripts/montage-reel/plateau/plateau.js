// Le plateau : sa vidéo, la page, et ce qu'on pose dessus. Tout se dessine à l'instant demandé, sans horloge ni hasard.
// Ordre des couches : page, vidéo, #derriere (entre le mur et lui), #tete (lui, découpé), #devant, #sous (les mots dits).
import { borne, part, pose, doux, mel, passe } from "./bouge.js";

const VUES = {
  // plein : lui, tout l'écran. carte : lui dans une carte en bas, la tête dépasse, la page au-dessus.
  // ecran : lui en haut, la page se fond dessous. absent : la page seule, 1 à 3 secondes, sur la phrase la plus forte.
  plein: () => ({ x: 0, y: 0, w: 1080, h: 1920, r: 0, s: 1, ox: 0, oy: 0 }),
  carte: (v, o) => { const w = o.w || 900, y = o.y || 1090, h = 1920 - y + 60, x = (1080 - w) / 2, s = Math.max(w / 1080, (o.tete || 430) / (v.menton - v.cheveux)); return { x, y, w, h, r: 46, s, ox: borne(540 - v.x * s, x + w - 1080 * s, x), oy: y - (o.depasse ?? 84) - v.cheveux * s }; },
  // bas : une vraie photo en haut, son visage dans la moitié du bas. haut : son visage en haut, le bas devient noir.
  bas: (v, o) => { const y = o.y || 800, s = o.s || 1; return { x: 0, y, w: 1080, h: 1920 - y, r: 0, s, ox: borne(540 - v.x * s, 1080 - 1080 * s, 0), oy: y + 60 - v.cheveux * s }; },
  haut: (v, o) => { const s = o.s || 1; return { x: 0, y: 0, w: 1080, h: 1920, r: 0, s, ox: borne(540 - v.x * s, 1080 - 1080 * s, 0), oy: (o.y ?? 150) - v.cheveux * s }; },
  absent: (v, o) => { const c = VUES.carte(v, o); return { ...c, y: 1960, oy: c.oy + 1960 - c.y }; },
};

export async function plateau({ duree, mots = [], vues = [{ a: 0, vue: "plein" }], visage = { x: 540, cheveux: 300, menton: 850 }, camera, cles = {}, muets = [], style = "simple", accent, nuit = false, monter, titres = [], titre = 0, images = "/f/", masques = "/m/", decoupe, nombre, commente }) {
  const scene = document.getElementById("scene");
  if (accent) scene.style.setProperty("--accent", accent);
  if (nuit) scene.classList.add("nuit");
  scene.innerHTML = `<div id="page"></div><div id="video"><canvas width="1080" height="1920"></canvas></div><div id="derriere"></div><div id="tete"><canvas width="1080" height="1920"></canvas></div><div id="devant"></div><div id="sous"></div>`;
  const q = (s) => scene.querySelector(s), [video, tete] = [q("#video"), q("#tete")], [cv, ct] = [video.firstChild, tete.firstChild], xv = cv.getContext("2d"), xt = ct.getContext("2d");
  await Promise.all(["600 40px InterTight", "italic 600 40px InterTight", "italic 40px Instrument", "40px Instrument", "600 40px Main", "40px Craie"].map((f) => document.fonts.load(f)));
  const pieces = [], ctx = { scene, derriere: q("#derriere"), devant: q("#devant"), accent: accent || "#e0243f", titre: titres[titre] ?? titres[0], ajoute: (p) => (pieces.push(p), p) };
  await monter(ctx);
  // Le mot à commenter : il arrive après l'accroche et reste jusqu'au bout, sous les mots dits. commente = "577" ou { mot: "577", de: 3, a, y: 1420 }. Il se tait avec les mots dits, quand un dessin prend la place.
  const rappel = commente && { de: 3, y: 1420, ...(typeof commente === "object" ? commente : { mot: commente }) };
  if (rappel) { rappel.el = document.createElement("div"); rappel.el.className = "centre"; rappel.el.innerHTML = `Commente <b style="font-weight:760">${rappel.mot}</b>`; scene.append(rappel.el); }
  // Quand le dessin est vraiment parti : la fin de sa pièce, si elle dépasse un peu la plage muette. Rien ne revient avant.
  const parti = (b) => Math.max(b, ...pieces.map((p) => p.a).filter((a) => a > b && a < b + 0.3));
  const sous = sousTitres(q("#sous"), mots, cles, style, muets, parti), geo = (o) => VUES[o.vue](visage, o);

  // Le passage d'une vue à l'autre est 1 seul mouvement : sa vidéo se range, elle n'est jamais coupée.
  function place(t) { let g = geo(vues[0]), c = vues[0], k = 1, av = c; for (const v of vues.slice(1)) if (t >= v.a) { k = doux(part(t, v.a, v.d || 0.55)); const n = geo(v), m = {}; for (const z in n) m[z] = mel(g[z], n[z], k); g = m; av = c; c = v; } return { g, vue: c, avant: av, k }; }
  // En plein écran, la caméra avance à peine : 4,5 % par plan, sur son visage.
  function avance(t) { if (camera) return camera(t); const i = vues.findLastIndex((v) => t >= v.a), v = vues[i], fin = vues[i + 1]?.a ?? duree; return v.vue === "plein" ? 1 + 0.045 * borne((t - v.a) / Math.max(4, fin - v.a)) : 1; }

  const cache = new Map(); let alerte = 0;
  const charge = (u) => { if (!cache.has(u)) { const i = new Image(); i.src = u; cache.set(u, i.decode().then(() => i, () => null)); if (cache.size > 40) cache.delete(cache.keys().next().value); } return cache.get(u); };
  const nom = (i) => String(borne(i + 1, 1, nombre || 1e9)).padStart(5, "0");

  return async function dessine(t, i) {
    // decoupe : les images où sa silhouette existe (preparer.py --moments). Ailleurs, un texte derrière lui passerait devant : on le dit.
    const la = !decoupe || decoupe.some(([x, y]) => i >= x && i < y);
    const [f, m] = await Promise.all([charge(images + nom(i) + ".jpg"), la && charge(masques + nom(i) + ".webp")]);
    const { g, vue, avant, k } = place(t), z = avance(t);
    if (f) { xv.drawImage(f, 0, 0, 1080, 1920); xt.clearRect(0, 0, 1080, 1920); if (m) { xt.globalCompositeOperation = "copy"; xt.drawImage(m, 0, 0, 1080, 1920); xt.globalCompositeOperation = "source-in"; xt.drawImage(f, 0, 0, 1080, 1920); xt.globalCompositeOperation = "source-over"; } }
    Object.assign(video.style, { left: g.x + "px", top: g.y + "px", width: g.w + "px", height: g.h + "px", borderRadius: g.r + "px" });
    const px = visage.x, py = (visage.cheveux + visage.menton) / 2, s = g.s * z, ox = g.ox - px * g.s * (z - 1), oy = g.oy - py * g.s * (z - 1);
    cv.style.transformOrigin = ct.style.transformOrigin = "0 0";
    cv.style.transform = `translate(${ox - g.x}px,${oy - g.y}px) scale(${s})`; ct.style.transform = `translate(${ox}px,${oy}px) scale(${s})`;
    // Au-dessus de la carte, seule sa tête dépasse : jamais une épaule ou une main coupée net.
    const cg = Math.max(0, g.x), l = 250 * (g.r / 46), tx = visage.x * s + ox;
    tete.style.cssText = `width:1080px;height:1920px;clip-path:${g.r > 1 ? `polygon(${mel(0, tx - l - 40, g.r / 46)}px 0,${mel(1080, tx + l + 40, g.r / 46)}px 0,${mel(1080, tx + l + 40, g.r / 46)}px ${g.y + 60}px,${g.x + g.w}px ${g.y + 60}px,${g.x + g.w}px 1920px,${cg}px 1920px,${cg}px ${g.y + 60}px,${mel(0, tx - l - 40, g.r / 46)}px ${g.y + 60}px)` : "none"}`;
    video.style.boxShadow = g.r > 1 ? "0 0 0 1.5px #00000012,0 40px 90px -30px #0000004d" : "none";
    for (const p of pieces) p.dessine(t);
    if (!la && !alerte && [...ctx.derriere.children].some((e) => e.style.visibility !== "hidden")) { alerte = 1; reportError(new Error(`pas de silhouette à ${t.toFixed(1)} s : s'il touche sa tête, le texte passe devant. Ajouter ce moment à preparer.py --moments.`)); }
    // Pendant un passage, les mots s'effacent là où ils sont et reviennent à leur nouvelle place : ils ne traversent jamais son visage.
    const o = k < 0.5 ? avant : vue, hautMots = o.mots ?? { plein: 1235, absent: 1210, carte: geo(o).y - 172, bas: (o.y || 800) - 46, haut: 800 }[o.vue];
    sous(t, { surPage: o.vue === "carte" || o.vue === "absent", y: hautMots, voile: borne(Math.abs(k - 0.5) * 5 - 1.5) });
    if (rappel) { const page = o.vue === "absent"; rappel.el.style.cssText = `top:${rappel.y}px;font-size:40px;font-weight:480;opacity:${muets.some(([a, b]) => t >= a - AVANCE && t < parti(b)) || t >= (rappel.a ?? 1e9) ? 0 : pose(part(t, rappel.de, 0.4))};color:${page ? "var(--encre)" : "#fff"};${page ? "" : "text-shadow:0 2px 18px #000a"}`; }
  };
}

// Les styles de sous-titres, relevés sur de vrais reels. Un seul par vidéo, du début à la fin.
// max : mots par écran. long : lettres par écran. lignes : 2 = la 2e ligne porte le poids.
export const STYLES = {
  ep: { t: 72, p: 720, max: 4, long: 20, cle: "italique", espace: -0.052, bloc: 1 },                        // la sienne, la même sur tous ses reels : blanc, gras serré. Le bloc se pose d'un coup, le mot fort arrive à part, en italique fine (réf 6200)
  youtube: { t: 60, p: 700, max: 7, long: 34, cle: "italique", espace: -0.045, bloc: 1 },                  // la même, couchée : seulement dans l'intro, elle se tait dès qu'une composition parle
  simple: { t: 60, p: 650, max: 4, long: 19 },                                                             // blanc, posé, rien d'autre
  italique: { t: 60, p: 520, max: 4, long: 22, cle: "italique" },                                           // le mot fort passe en italique de couleur, sur la même ligne
  fin: { t: 52, p: 380, max: 5, long: 26, op: 0.94 },                                                       // très fin, presque une pensée
  bloc: { t: 148, p: 800, max: 3, long: 13, lignes: 2, serre: 0.8, espace: -0.075 },                         // 2 lignes énormes qui se touchent
  melange: { t: 66, p: 640, max: 5, long: 26, lignes: 2, cle: "italique", petit: 0.84 },                     // une ligne légère, une ligne forte
  capitales: { t: 76, p: 850, max: 4, long: 18, lignes: 2, serre: 1.02, haut: 1, cle: "couleur", contour: 1 }, // grasses, 1 mot en couleur
  ruban: { t: 60, p: 400, max: 4, long: 20, serif: 1, boite: "accent" },                                     // à empattements, sur un aplat de couleur
};
// Le mot qui compte : cles = { "charge": 1 } ou { 42: 1 } (numéro du mot).
// L'œil lit avant que l'oreille entende. Relevé sur 34 mots forts de 11 références (31/12/2026) : aucun en retard, 0,23 s d'avance en médiane. Avant, les nôtres finissaient de s'allumer 0,15 s après sa voix.
export const AVANCE = 0.2;
// Un bloc ne finit pas sur un petit mot qui appelle la suite (« la », « de », « que »…) : il passe au bloc suivant.
const LIEN = /^(le|la|les|l'|un|une|des|du|de|au|aux|à|et|ou|mais|que|qu'|qui|dans|sur|sous|pour|par|avec|sans|ton|ta|tes|son|sa|ses|mon|ma|mes|ce|cette|ces|ne|si|en|comme|quand|te|tu|très|plus|pas|t'as|t'es)$/i;
export function sousTitres(el, mots, cles, nomStyle, muets = [], parti = (b) => b) {
  const tait = (m) => muets.some(([a, b]) => m.debut >= a && m.debut < b);
  const S = { ...STYLES[nomStyle] }, nu = (s) => s.toLowerCase().normalize("NFD").replace(/[^a-z0-9%]/g, ""), blocs = [];
  let b = null;
  mots.forEach((m, i) => { const trop = b && (b.mots.length >= S.max || (b.long + m.texte.length > S.long && b.mots.length > 1)), pause = b && m.debut - b.fin > 0.32, point = b && /[.?!,:;…]$/.test(b.mots.at(-1).texte), muet = tait(m); if (!b || trop || pause || point || muet !== b.muet) { const r = []; if (trop && !pause && !point && muet === b.muet) while (b.mots.length > 1 && LIEN.test(b.mots.at(-1).texte)) { const w = b.mots.pop(); b.long -= w.texte.length + 1; b.fin = b.mots.at(-1).fin; r.unshift(w); } b = { de: (r[0] || m).debut, mots: r, long: r.reduce((n, w) => n + w.texte.length + 1, 0), muet }; blocs.push(b); } b.mots.push({ ...m, cle: cles[i] || cles[nu(m.texte)] }); b.long += m.texte.length + 1; b.fin = m.fin; });
  for (let i = blocs.length - 1; i > 0; i--) if (blocs[i].muet === blocs[i - 1].muet && blocs[i].mots.length === 1 && blocs[i].long < 5 && blocs[i].de - blocs[i - 1].fin < 0.3 && blocs[i - 1].long < S.long + 2 && !/[.?!]$/.test(blocs[i - 1].mots.at(-1).texte)) { blocs[i - 1].mots.push(...blocs[i].mots); blocs[i - 1].fin = blocs[i].fin; blocs.splice(i, 1); }
  blocs.forEach((x, i) => { x.a = Math.min(blocs[i + 1]?.de ?? 1e9, x.fin + 0.5); if (S.lignes === 2 && x.mots.length > 1) { let q = 0, m = 0, best = 1e9; x.mots.slice(0, -1).forEach((w, j) => { q += w.texte.length + 1; const e = Math.abs(q - (x.long - q)); if (e < best) { best = e; m = j + 1; } }); x.coupe = m; } });
  // Après un dessin, les mots attendent qu'il soit parti : jamais l'un sur l'autre, même 3 images.
  blocs.forEach((x) => { x.vu = x.de - AVANCE; if (!x.muet) muets.forEach(([, b]) => { const f = parti(b); if (x.de >= b - 1e-3 && x.vu < f) x.vu = f; }); });
  const l = document.createElement("div"), W = el.offsetWidth || 1080; l.className = "abs centre"; el.append(l); let cur = null;
  const italique = "font-family:Instrument;font-style:italic;font-weight:400;font-size:1.2em;letter-spacing:-.025em;line-height:.8;-webkit-text-stroke:.016em currentColor";
  return (t, { surPage, y, voile = 1, cache }) => {
    const x = blocs.find((c) => t >= c.vu && t < c.a - AVANCE);
    if (!x || x.muet || cache) { l.style.visibility = "hidden"; cur = null; return; }
    if (x !== cur) { cur = x; const mot = (m) => `<span class="w" style="display:inline-block;margin:0 .115em;${m.cle && S.cle === "italique" ? italique : ""}">${m.texte.replace(/\s*[.,;:]$/, "")}</span>`;
      const L = x.coupe ? [x.mots.slice(0, x.coupe), x.mots.slice(x.coupe)] : [x.mots];
      l.innerHTML = L.map((q, i) => `<div style="${S.petit && L.length > 1 && !i ? `font-size:${S.petit}em;font-weight:450;` : ""}"><span style="display:inline-block;${S.boite ? "background:var(--accent);padding:.05em .22em .12em;" : ""}">${q.map(mot).join("")}</span></div>`).join(""); }
    const ombre = surPage || S.boite ? "none" : S.contour ? "0 0 3px #000,0 3px 0 #000,0 5px 22px #000a" : "0 1px 3px #0009,0 3px 14px #0006,0 6px 34px #0006";
    l.style.cssText = `visibility:visible;position:absolute;left:0;width:${W}px;text-align:center;white-space:nowrap;top:${y}px;opacity:${voile * (S.op || 1)};font-family:${S.serif ? "Instrument" : "InterTight"};font-size:${S.t}px;line-height:${S.serre || 1.16};letter-spacing:${S.espace ?? -0.035}em;font-weight:${S.p};text-transform:${S.haut ? "uppercase" : "none"};color:${surPage ? "var(--encre)" : "#fff"};text-shadow:${ombre}`;
    [...l.querySelectorAll(".w")].forEach((s, i) => { const m = x.mots[i], p = pose(part(t, (S.bloc && !(m.cle && m === x.mots.at(-1)) ? x.de : m.debut) - AVANCE, 0.16)); s.style.opacity = S.bloc ? p : mel(surPage ? 0.13 : 0.24, 1, p); s.style.filter = p < 0.98 ? `blur(${(1 - p) * 5}px)` : "none"; if (m.cle) s.style.color = "var(--accent)"; });
    const d = l.scrollWidth > W - 80 ? (W - 80) / l.scrollWidth : 1; l.style.transform = `scale(${d})`;
  };
}
export { passe };
