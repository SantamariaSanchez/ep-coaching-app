// Le plateau couché, 1920 x 1080 : une vidéo YouTube.
// Tout ce qui est ici se voit dans une des 16 vidéos envoyées le 01/01/2027. Le numéro et la seconde sont écrits à côté de chaque pièce : sans source, une pièce n'entre pas.
// Ce qui s'écrit est cherché dans ce qu'il dit : un mot qu'il ne prononce pas arrête le rendu.
import { borne, part, pose, doux, mel, suivre } from "./bouge.js";
import { sousTitres, AVANCE } from "./plateau.js";

export const L = 1920, H = 1080, ROSE = "#F8EDEE", BORDEAUX = "#3A1218", ROUGE = "#E8566B", PLATRE = "#E6DAD6";
const IM = 1 / 30, nu = (s) => s.toLowerCase().normalize("NFD").replace(/[^a-z0-9%]/g, "");
const vis = (e, o) => { e.style.visibility = o ? "visible" : "hidden"; return o; };
const div = (parent, css = "", html = "") => { const d = document.createElement("div"); d.style.cssText = "position:absolute;left:0;top:0;" + css; d.innerHTML = html; parent.append(d); return d; };
const LUEUR = `0 0 .09em #E8566B8C,0 0 .32em #E8566B59`; // le mot fort brille de sa couleur : 7367, 7378, 7369

// plans : [["ses mots" ou instant, serré (1, 1.2, 1.3), où il est (-1 à gauche, 0, 1 à droite), { elan }]]. Une coupe franche à chaque ligne.
// calme : à partir d'ici, plus aucun texte. visage : le milieu de sa tête en largeur, le haut de ses cheveux, puis le bas de son col en hauteur (0 à 1) : on ne coupe jamais ses cheveux, et le texte posé sur lui commence sous son col, même de près. petits : 1 garde les sous-titres entre 2 phrases (7372, 7374).
export async function youtube({ duree, mots = [], calme = 1e9, plans = [], visage = [0.5, 0.05, 0.56], petits = 0, rythme = 9, cles = {}, monter, images = "/f/", masques = "/m/" }) {
  const scene = document.getElementById("scene");
  scene.style.cssText = `width:${L}px;height:${H}px;--accent:${ROUGE};--craie:${ROUGE};--encre:${BORDEAUX}`;
  scene.innerHTML = `<div id="video"><canvas width="${L}" height="${H}"></canvas></div><div id="derriere"></div><div id="tete"><canvas width="${L}" height="${H}"></canvas></div><div id="devant"></div><div id="sous"></div>`;
  scene.querySelectorAll("#scene>*").forEach((e) => (e.style.cssText += `;width:${L}px;height:${H}px;overflow:visible;transform-origin:50% 50%`));
  const q = (s) => scene.querySelector(s), xv = q("#video canvas").getContext("2d"), xt = q("#tete canvas").getContext("2d"); xv.imageSmoothingQuality = xt.imageSmoothingQuality = "high";
  await Promise.all(["800 40px InterTight", "italic 40px Instrument", "40px Instrument"].map((f) => document.fonts.load(f)));
  const n = mots.map((m) => nu(m.texte));
  // Où il dit ces mots-là : { i, k, debut, fin }. apres : chercher à partir de cet instant.
  const dit = (ph, apres = 0) => { const c = ph.split(/\s+/).map(nu).filter(Boolean); for (let i = 0; i < n.length; i++) if (mots[i].debut >= apres - 0.3 && c.every((w, j) => n[i + j] === w)) return { i, k: i + c.length - 1, debut: mots[i].debut, fin: mots[i + c.length - 1].fin }; throw new Error(`« ${ph} » : il ne le dit pas après ${apres} s`); };

  // Le cadre. 190 coupes mesurées : 1 toutes les 1,3 à 3 s, 1,2 fois plus serré ou plus large, puis 1 % d'avance par seconde. Jamais de glissade.
  const K = []; plans.forEach(([w, z = 1, ou = 0, o = {}]) => K.push({ t: typeof w === "number" ? w : Math.max(0, dit(w, K.at(-1)?.t ?? 0).debut - 0.06), z, ou, ...o }));
  if (!K.length || K[0].t > 0.1) K.unshift({ t: 0, z: 1, ou: 0 });
  // Après l'intro, il parle : 2 cadres qui alternent au début d'une phrase, 1,12 (7375, de 30 à 68 s).
  // Un plan écrit dans « plans » après l'intro garde sa place : les 2 cadres ne remplissent que les trous. rythme : au bout de combien de secondes le cadre peut changer.
  if (calme < duree) {
    if (!K.some((k) => Math.abs(k.t - calme) < 1)) K.push({ t: calme, z: 1, ou: 0 }); K.sort((a, b) => a.t - b.t); let d = K.findLast((k) => k.t <= calme + 1);
    mots.forEach((m, i) => { if (!i || m.debut <= d.t) return; const e = K.findLast((k) => k.t <= m.debut); if (e.t > d.t) { d = e; return; } const suite = K.find((k) => k.t > m.debut); if (m.debut > d.t + rythme && /[.?!]$/.test(mots[i - 1].texte) && !(suite && suite.t < m.debut + 2.5)) { d = { t: m.debut - 0.06, z: d.z < 1.06 ? 1.12 : 1, ou: 0 }; K.push(d); K.sort((a, b) => a.t - b.t); } });
  }
  K.forEach((k, i) => { k.t = Math.round(k.t / IM) * IM; k.fin = 1e9; if (i) K[i - 1].fin = k.t; });
  const V = typeof visage[0] === "number" ? [[0, visage]] : visage, face = (t) => V.findLast((v) => v[0] <= t + 1e-4)[1]; // plusieurs morceaux, plusieurs places : [[0, [x, haut, col]], [292.2, [...]]]
  const plan = (t) => K.findLast((k) => k.t <= t + 1e-4) ?? K[0];
  const cadre = (t) => { const k = plan(t), fixe = k.t >= calme - 0.1, z = k.z * (fixe ? 1 : 1 + Math.min(0.05, 0.011 * (t - k.t))), e = k.elan ? 1 + k.elan * (1 - pose(part(t, k.t, 0.4))) : 1, s = Math.max(1, z * e); // elan : il arrive un peu plus près et se pose en 0,4 s (7367 à 8,0 s, 7378 à 50,9 s)
    const v = face(k.t), x = borne((0.5 + 0.2 * k.ou) * L - v[0] * L * s, L - L * s, 0), y = borne(v[1] * H * (1 - s), H - H * s, 0); return { s, x, y, e }; };

  const pieces = [], ctx = { sons: [], scene, derriere: q("#derriere"), devant: q("#devant"), mots, n, dit, duree, muets: [], masques: [], coupes: K, col: (t) => { const z = cadre(t + 0.05); return { y: z.y + z.s * face(t + 0.05)[2] * H, s: z.s }; }, ajoute: (p) => (pieces.push(p), p) };
  ctx.son = (t, nom, f = 0.5) => ctx.sons.push([+t.toFixed(3), nom, f]);
  // De quand à quand. Le texte appartient à son plan : il part avec la coupe, d'un coup (7367 à 3,7 s, 7369 à 2,7 s). Il arrive avec elle aussi, jamais avant. Sans coupe proche, il tient 0,5 s et s'en va en 3 images.
  ctx.fenetre = ({ du, au, apres = 0, tient }) => { const x = dit(du, apres), y = au ? dit(au, x.debut) : x, cut = K.find((k) => k.t > y.fin - 0.12 && k.t < y.fin + 1.4), a = tient != null ? Math.min(y.fin + tient, cut?.t ?? 1e9) : cut ? cut.t : y.fin + 0.5; const avec = K.find((k) => k.t > x.debut - AVANCE && k.t <= x.debut); return { de: avec ? avec.t : x.debut - AVANCE, a, net: !!cut && tient == null, i: x.i, k: y.k }; };
  await monter(ctx);
  const sous = petits ? sousTitres(q("#sous"), mots.filter((m) => m.debut < calme), cles, "youtube", ctx.muets) : null;

  const actif = calme < duree ? [[0, calme]] : [[0, duree]]; pieces.forEach((p) => p.de > calme - 1 && actif.push([p.de - 0.1, p.a + 0.1]));
  const cache = new Map(), charge = (u) => { if (!cache.has(u)) { const i = new Image(); i.src = u; cache.set(u, i.decode().then(() => i, () => null)); if (cache.size > 24) cache.delete(cache.keys().next().value); } return cache.get(u); };
  const nom = (i) => String(i + 1).padStart(6, "0");
  const dessine = async (t, i) => {
    const aM = ctx.masques.some(([a, b]) => t >= a - 0.05 && t <= b + 0.05), [f, m] = await Promise.all([charge(images + nom(i) + ".jpg"), aM ? charge(masques + nom(i) + ".webp") : null]), { s, x, y, e } = cadre(t);
    if (f) {
      xv.setTransform(s, 0, 0, s, x, y); xv.drawImage(f, 0, 0, L, H); xt.setTransform(1, 0, 0, 1, 0, 0); xt.clearRect(0, 0, L, H);
      if (m) { xt.setTransform(s, 0, 0, s, x, y); xt.drawImage(m, 0, 0, L, H); xt.globalCompositeOperation = "source-in"; xt.drawImage(f, 0, 0, L, H); xt.globalCompositeOperation = "source-over"; }
    }
    ctx.devant.style.transform = ctx.derriere.style.transform = e > 1 ? `scale(${e})` : "none"; // le texte prend l'élan avec l'image
    for (const p of pieces) p.dessine(t);
    sous?.(t, { y: 938, cache: t >= calme });
  };
  // 1 bruitage toutes les 0,35 s au plus : le plus fort gagne
  const sons = ctx.sons.sort((x, y) => y[2] - x[2]).reduce((l, x) => (l.every((z) => Math.abs(z[0] - x[0]) > 0.35) ? [...l, x] : l), []).filter((x) => x[0] >= 0 && x[0] < duree).sort((x, y) => x[0] - y[0]);
  // Les passages sans dessin sont recadrés sans passer par la page : [de, à, échelle, x, y]
  const recadre = K.filter((k) => k.t >= calme - 0.1).map((k) => { const c = cadre(k.t); return [k.t, Math.min(k.fin, duree), c.s, c.x, c.y]; });
  return { dessine, actif, recadre, masques: ctx.masques.map(([a, b]) => [a - 0.07, b + 0.07]), sons };
}

// ---- Une phrase = 1 petit logo : 7367, 7378, 7369, 7370, 7371, 7377
// Mots ordinaires : petits, gras, serrés, blancs, 1 par 1 en 3 images. _Le mot fort_ : 3 fois plus gros, italique, de sa couleur ; il mord sur la ligne du dessus. *Un gros mot droit* (7368, 7374).
// Le mot fort arrive en 1 à 4 images, jamais plus : flou (2 images pâles puis net, 7367 à 3,1 s), net (d'un coup, 7378 à 6,5 s), bond (de 88 à 100 %, 7369 à 2,2 s). Ou plus long, quand il l'étire : lettres (elles montent 1 par 1, 7368 à 41,3 s), trace (il s'écrit de gauche à droite, 7367 à 54,7 s), frappe (chaque lettre tape en blanc puis prend sa couleur, 7367 à 15,3 s).
const TAILLE = { petit: 92, fort: 262, gros: 226 };
function ligne(c, txt, f, cur, T, clair, entree) {
  const out = [], sort = (t, g) => t.trim().split(/\s+/).filter((w) => nu(w) || /[«»]/.test(w)).forEach((w) => out.push({ w, g }));
  txt.split(/(\*[^*]+\*|_[^_]+_)/).forEach((s) => (s[0] === "*" ? sort(s.slice(1, -1), "gros") : s[0] === "_" ? sort(s.slice(1, -1), "fort") : sort(s, "petit")));
  let html = "", prec = null;
  out.forEach((o) => {
    const z = nu(o.w); let j = -1;
    if (z) { for (let i = cur.i; i <= f.k; i++) if (c.n[i] === z) { j = i; break; } if (j < 0) throw new Error(`« ${o.w} » n'est pas dans ce qu'il dit entre ${f.de.toFixed(1)} et ${f.a.toFixed(1)} s`); cur.i = j + 1; cur.t = c.mots[j].debut; cur.fin = c.mots[j].fin; }
    const groupe = o.g !== "petit" && prec?.g === o.g && entree !== "lettres" && entree !== "frappe" && entree !== "trace"; // « plus d'argent » arrive d'un bloc, pas en 2 fois
    o.t = groupe ? prec.t : Math.max(f.de, cur.t - AVANCE); const px = T[o.g] * (T.k ?? 1), coul = clair ? { petit: BORDEAUX, fort: "#B4243B", gros: "#B4243B" } : { petit: "#fff", fort: ROUGE, gros: ROUGE };
    const css = { petit: `font-family:InterTight;font-weight:780;letter-spacing:-.042em;margin-right:.2em`, fort: `font-family:Instrument;font-style:italic;letter-spacing:-.045em;margin-right:.14em`, gros: `font-family:InterTight;font-weight:800;letter-spacing:-.05em;margin-right:.16em;text-transform:uppercase` }[o.g];
    const eclat = clair ? "none" : o.g === "petit" ? "0 2px 22px #0009,0 0 3px #0006" : LUEUR, L1 = o.g !== "petit" && (entree === "lettres" || entree === "frappe");
    html += `<span class="m" data-g="${o.g}" data-t="${o.t}" data-d="${Math.max(0.3, (cur.fin ?? o.t) - o.t)}" style="display:inline-block;white-space:pre;font-size:${px}px;color:${coul[o.g]};text-shadow:${eclat};${css}">${L1 ? [...o.w].map((l) => `<i style="display:inline-block;font-style:inherit">${l}</i>`).join("") : o.w}</span>`;
    prec = o;
  });
  return html;
}
function entrer(s, t, entree, clair) {
  const d = +s.dataset.t, g = s.dataset.g, p = t - d + 1e-4, st = s.style;
  if (!vis(s, p >= 0)) return;
  if (g === "petit") { const k = part(p, 0, 3 * IM); st.opacity = mel(0.45, 1, k); st.filter = k < 1 ? `blur(${mel(7, 0, k)}px)` : "none"; return; }
  if (entree === "lettres") { st.overflow = "hidden"; st.padding = ".1em .06em .2em"; st.marginTop = "-.1em"; st.marginBottom = "-.2em"; [...s.children].forEach((l, i) => (l.style.transform = `translateY(${(1 - pose(part(p, i * IM, 0.3))) * 115}%)`)); return; }
  if (entree === "frappe") { [...s.children].forEach((l, i) => { const k = part(p, i * 1.3 * IM, 4 * IM); l.style.visibility = p >= i * 1.3 * IM ? "visible" : "hidden"; l.style.transform = `scale(${mel(1.35, 1, pose(k))})`; l.style.color = k < 1 ? "#fff" : ""; }); return; }
  if (entree === "trace") { const k = part(p, 0, Math.min(0.6, +s.dataset.d)); st.clipPath = k < 1 ? `inset(-40% ${mel(100, -20, k)}% -40% -20%)` : "none"; return; }
  if (entree === "bond") { st.transform = `scale(${mel(0.88, 1, pose(part(p, 0, 4 * IM)))})`; return; }
  if (entree === "net") return;
  const pale = p < 2 * IM; st.opacity = pale ? 0.55 : 1; st.filter = pale ? "blur(11px)" : "none"; st.color = pale ? (clair ? BORDEAUX : "#fff") : clair ? "#B4243B" : ROUGE;
}
// Un nombre compte jusqu'à sa valeur en 0,8 s : 17 à 20 ans, 17 044 à 20 000 (7367 à 0 s, 7369 à 25,7 s, 7378 à 52,5 s). Il ne roule pas.
const compte = (txt, p) => { const v = +txt.replace(/\D/g, ""), de = v < 40 ? Math.max(0, v - Math.max(3, Math.round(v * 0.4))) : v * 0.82, x = Math.round(mel(de, v, pose(part(p, 0, 0.8)))); return txt.replace(/\d[\d\s]*\d|\d/, x.toLocaleString("fr-FR").replace(/\s/g, "\u202f")); };

// Le bruit suit le geste : un mot qui se trace gratte, un mot qui rebondit fait « pop », un mot posé sur lui se pose, un mot à côté glisse.
const GESTE = { frappe: "choc", trace: "mine", bond: "pop" };
// lignes : "et pourtant ta", "_boîte_", { t: "plafonne", dx: 60, serre: -40, petit: 110 }, { n: "20 minutes", quand: "20" } (il compte ; une heure ou une date s'écrit en *mots*), { trait: 1 } (souligne, 7354 à 9,5 s)
// ou : "torse" (sur lui, au milieu), "gauche" ou "droite" (à côté de sa tête : le mettre de l'autre côté dans plans). [x, y] sinon.
// ombre : le côté du texte s'assombrit, pour une pile de lignes (7354 à 0,5 s). raye : 2 traits barrent la phrase quand il dit ces mots (7370 à 0,5 s).
export function phrase(c, { ou = "torse", y, lignes, entree = "flou", clair, taille = {}, large, ombre, raye, apres, ...o }) {
  const f = c.fenetre({ apres, ...o }), T = { ...TAILLE, ...taille }, cur = { i: f.i, t: c.mots[f.i].debut }, cote = Array.isArray(ou) ? "gauche" : ou, mil = cote === "torse", g = cote === "gauche"; let avant = null;
  const comptes = [], html = lignes.map((l) => {
    const z = typeof l === "string" ? { t: l } : l, tt = { ...T, ...z }; if (z.trait) return `<div class="trait" style="height:9px;width:100%;margin:16px 0 20px;border-radius:5px;background:${ROUGE};transform-origin:0 50%"></div>`;
    const genre = z.n ? "gros" : /[_]/.test(z.t) ? "fort" : /\*/.test(z.t) ? "gros" : "petit", mord = z.serre ?? (avant == null ? 0 : genre === "fort" ? -0.09 * tt.fort : avant === "fort" ? -0.08 * tt.fort : genre === "gros" ? -0.04 * tt.gros : avant === "gros" ? 0.02 * tt.gros : -0.04 * tt.petit); const suite = genre === "petit" && avant && avant !== "petit"; avant = genre; // ce qui fait le logo : les lignes s'emboîtent
    if (z.n) { const s = c.dit(z.quand || z.n.split(" ")[0], c.mots[cur.i]?.debut ?? f.de); cur.i = s.k + 1; cur.t = s.debut; comptes.push({ txt: z.n, t: s.debut - AVANCE }); c.son(s.debut - AVANCE, "remplit", 0.5); return `<div class="l" style="margin-top:${mord}px"><span class="compte" style="display:inline-block;font-family:InterTight;font-weight:800;font-size:${tt.gros}px;letter-spacing:-.05em;text-transform:uppercase;font-variant-numeric:tabular-nums;color:${clair ? "#B4243B" : ROUGE};text-shadow:${clair ? "none" : LUEUR}">${z.n}</span></div>`; }
    return `<div class="l" style="position:relative;z-index:${suite || genre === "petit" ? 3 : 2};margin-top:${mord}px;transform:translateX(${z.dx || 0}px)">${ligne(c, z.t, f, cur, tt, clair, entree)}</div>`;
  }).join("");
  const x = Array.isArray(ou) ? ou[0] : 90, e = div(c.devant, `${mil ? `left:0;width:${L}px` : g ? `left:${x}px` : `left:auto;right:${x}px`};top:${Array.isArray(ou) ? ou[1] : y ?? (mil ? Math.min(790, c.col(f.de).y + 12) : 300)}px;display:flex;flex-direction:column;align-items:${mil ? "center" : g ? "flex-start" : "flex-end"};line-height:.92;white-space:nowrap;isolation:isolate`, html);
  const max = large ? large * (mil ? c.col(f.de).s : 1) : mil ? 1240 : 820, l = Math.max(...[...e.querySelectorAll(".l")].map((z) => z.offsetWidth)); if (l > max) { e.style.transformOrigin = mil ? "50% 0" : g ? "0 0" : "100% 0"; e.style.transform = `scale(${max / l})`; }
  if (mil) { const h = e.offsetHeight * Math.min(1, max / l); if (e.offsetTop + h > 1040) e.style.top = Math.max(c.col(f.de).y - 90, 1040 - h) + "px"; } // il reste dans l'image, quitte à remonter sur le col
  const om = ombre ? div(c.derriere, `width:${L}px;height:${H}px;background:linear-gradient(${g ? 90 : 270}deg,rgba(20,6,9,.97) 0,rgba(20,6,9,.84) 24%,transparent 48%)`) : null, nb = [...e.querySelectorAll(".compte")], M = [...e.querySelectorAll(".m")], F = M.filter((m) => m.dataset.g !== "petit");
  F.forEach((m, i) => (!i || +m.dataset.t - +F[i - 1].dataset.t > 0.7) && c.son(+m.dataset.t, GESTE[entree] ?? (i ? "pose" : m.dataset.g === "gros" || cote === "torse" ? "pose" : "volet"), entree === "frappe" ? 0.6 : 0.45));
  const R = raye ? c.dit(raye, f.de).debut - AVANCE : 0, croix = raye ? div(c.devant, "", `<svg width="${L}" height="${H}">${[0, 1].map(() => `<path fill="none" stroke="${ROUGE}" stroke-width="20" stroke-linecap="round" pathLength="1" stroke-dasharray="1 1.2"/>`).join("")}</svg>`) : null; if (raye) { c.son(R, "feutre", 0.8); f.a = Math.max(f.a, R + 0.7); const b = e.getBoundingClientRect(), s = c.scene.getBoundingClientRect(), q = L / s.width, w = [...e.querySelectorAll(".l")].map((z) => z.getBoundingClientRect()), X0 = Math.min(...w.map((r) => r.left)) * q - 30, X1 = Math.max(...w.map((r) => r.right)) * q + 20, Y = (b.top + b.height * 0.5) * q, h = b.height * 0.22 * q; croix.querySelectorAll("path").forEach((p, i) => p.setAttribute("d", i ? `M${X0},${Y + h} L${X1},${Y - h}` : `M${X0},${Y - h} L${X1},${Y + h}`)); }
  const trait = e.querySelector(".trait"), suite = trait?.previousElementSibling?.querySelector(".m:last-child"), U = suite ? +suite.dataset.t + 0.2 : f.de;
  c.muets.push([f.de, c.mots[f.k].fin]);
  return c.ajoute({ ...f, dessine(t) {
    const on = vis(e, t >= f.de - 1e-3 && t < f.a - 1e-3); if (om && vis(om, on)) om.style.opacity = part(t, f.de, 0.2); if (croix) vis(croix, on && t >= R); e.style.display = on ? "flex" : "none"; if (!on) return; // ses lettres ne restent pas quand la phrase part
    const q = f.net ? 0 : part(t, f.a - 3 * IM, 3 * IM); e.style.opacity = 1 - q * 0.7; e.style.filter = q ? `blur(${q * 12}px)` : "none";
    M.forEach((s) => entrer(s, t, entree, clair)); nb.forEach((b, i) => { if (vis(b, t >= comptes[i].t)) b.textContent = compte(comptes[i].txt, t - comptes[i].t); }); if (trait) trait.style.transform = `scaleX(${doux(part(t, U, 0.35))})`;
    croix?.querySelectorAll("path").forEach((p, i) => (p.style.strokeDashoffset = 1 - part(t, R + i * 3 * IM, 4 * IM)));
  } });
}

// Une ligne qui reste, 1 mot qui change à la même place : « beaucoup plus / rentable, structuré, processisé » (7374 à 33,3 s), « à gagner / plus d'argent, plus de liberté » (7378 à 38 s).
// L'ancien s'écrase en 3 images, le nouveau s'ouvre de travers et se redresse.
export function tours(c, { fixe, mots: W, ou = "torse", y, taille = {}, large, ...o }) {
  const f = c.fenetre({ ...o, du: fixe, au: W.at(-1) }), T = { ...TAILLE, ...taille }, cur = { i: f.i, t: 0 }, mil = ou === "torse", g = ou === "gauche"; let ap = f.de;
  const Q = W.map((w) => { const s = c.dit(w, ap); ap = s.debut; return s.debut - AVANCE; });
  const e = div(c.devant, `${mil ? `left:0;width:${L}px` : g ? "left:90px" : "left:auto;right:90px"};top:${y ?? (mil ? Math.min(790, c.col(f.de).y + 12) : 300)}px;display:flex;flex-direction:column;align-items:${mil ? "center" : g ? "flex-start" : "flex-end"};line-height:.92;white-space:nowrap`, `<div>${ligne(c, fixe, f, cur, T)}</div><div style="display:grid;justify-items:${mil ? "center" : g ? "start" : "end"};margin-top:${-0.09 * T.fort}px">${W.map((w) => `<b style="grid-area:1/1;font:italic 400 ${T.fort}px/.92 Instrument;letter-spacing:-.045em;color:${ROUGE};text-shadow:${LUEUR}">${w}</b>`).join("")}</div>`);
  const B = [...e.lastChild.children], P = [...e.querySelectorAll(".m")]; B.forEach((b) => { const m = large ?? (mil ? 1240 : 820); if (b.offsetWidth > m) b.style.fontSize = (T.fort * m) / b.offsetWidth + "px"; }); Q.forEach((t) => c.son(t, "volet", 0.45)); c.muets.push([f.de, c.mots[f.k].fin]);
  return c.ajoute({ ...f, dessine(t) { const on = vis(e, t >= f.de - 1e-3 && t < f.a - 1e-3); P.forEach((s) => (on ? entrer(s, t, "net") : (s.style.visibility = ""))); B.forEach((b, i) => { const d = Q[i], s = (Q[i + 1] ?? 1e9) - 3 * IM; if (!vis(b, on && t >= d - 1e-3 && t < s + 3 * IM - 1e-3)) return; const k = i ? pose(part(t, d, 6 * IM)) : 1, z = part(t, s, 3 * IM); b.style.transform = `rotate(${(1 - k) * -5 + z * 4}deg) scaleX(${(mel(0.5, 1, k) * (1 - z * 0.75)).toFixed(3)})`; b.style.filter = k < 0.7 || z > 0.3 ? "blur(4px)" : "none"; }); } });
}

// LE mot de la vidéo, énorme, derrière sa tête : « MARVIN » (7368 à 72,5 s), « EXPLOSIVE » (7374 à 17,7 s), « Son Ego » (7367 à 10,3 s). 1 ou 2 fois par intro.
// 2 mots : 1 de chaque côté de lui (7375 à 19 s). jusque : il reste là pendant que la suite de la phrase s'écrit sur lui. compte : c'est un nombre (7369 à 25,7 s).
export function geant(c, { mot, y = 40, large = 1500, couleur = ROSE, italique, jusque, ...o }) {
  const W = [].concat(mot), s0 = c.fenetre({ ...o, du: o.du || W[0].replace(/[^\d\p{L}' ]/gu, ""), au: o.au || W.at(-1).replace(/[^\d\p{L}' ]/gu, "") }), f = jusque ? { ...c.fenetre({ ...o, du: o.du || W[0], au: jusque }), k: s0.k } : s0; let ap = f.de;
  const Q = W.map((w) => { const s = c.dit(w.replace(/[^\d\p{L}' ]/gu, "").trim(), ap); ap = s.debut; return s.debut - AVANCE; }), css = italique ? "font-family:Instrument;font-style:italic;letter-spacing:-.04em" : "font-family:InterTight;font-weight:800;letter-spacing:-.05em;text-transform:uppercase";
  const E = W.map((w, i) => { const d = div(c.derriere, `${css};font-size:300px;line-height:1;white-space:nowrap;color:${couleur};text-shadow:${couleur === ROUGE ? LUEUR : "0 4px 40px #0006"};transform-origin:50% 50%`, w), z = (W.length > 1 ? 560 : large) / d.offsetWidth; d.style.fontSize = Math.min(470, 300 * z) + "px"; d.style.left = (W.length > 1 ? (i ? 1600 : 400) : L / 2) - d.offsetWidth / 2 + "px"; d.style.top = y + (W.length > 1 ? (470 - d.offsetHeight) / 2 : 0) + "px"; c.son(Q[i], "choc", 0.65); return d; });
  c.masques.push([f.de, f.a]); c.muets.push([Q[0], c.mots[f.k].fin]);
  return c.ajoute({ ...f, dessine(t) { E.forEach((d, i) => { if (!vis(d, t >= Q[i] - 1e-3 && t < f.a - 1e-3)) return; const k = pose(part(t, Q[i], 5 * IM)); d.style.transform = `scale(${mel(1.16, 1, k)})`; d.style.filter = k < 0.9 ? `blur(${(1 - k) * 16}px)` : "none"; if (/\d/.test(W[i])) d.textContent = compte(W[i], t - Q[i]); }); } });
}

// ---- Les pages
let grain; const papier = () => { if (!grain) { const k = document.createElement("canvas"); k.width = k.height = 320; const x = k.getContext("2d"), d = x.createImageData(320, 320); let s = 7; for (let i = 0; i < d.data.length; i += 4) { s = (s * 16807) % 2147483647; const v = s % 256; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 13; } x.putImageData(d, 0, 0); grain = k.toDataURL(); } return `url(${grain})`; };
const page = (c, f, fond) => { const e = div(c.devant, `width:${L}px;height:${H}px;overflow:hidden;background:${papier()},${fond}`); c.ajoute({ ...f, dessine(t) { e.style.display = t >= f.de - 1e-3 && t < f.a - 1e-3 ? "block" : "none"; } }); return e; };

// Une nouvelle partie : l'écran devient noir, 1 seule ligne, petite, au milieu, mot par mot. Sa fin est en italique de couleur, soulignée d'un trait de feutre. 1,5 à 2 s, puis il revient (7376 à 28 s).
export function question(c, { texte, souligne, ...o }) {
  const f = c.fenetre(o), suite = c.mots[f.k + 1]; if (suite) f.a = Math.min(f.a, suite.debut - 0.06); const p = page(c, f, "#170609"); c.muets.push([f.de, f.a]);
  const e = div(p, `width:${L}px;top:${H / 2 - 60}px;text-align:center;line-height:1;white-space:nowrap`, ligne(c, texte, f, { i: f.i, t: 0 }, { petit: 74, fort: 112, gros: 84 }, 0, "trace")), M = [...e.querySelectorAll(".m")], F = M.filter((m) => m.dataset.g === "fort"); M.forEach((m) => { m.style.textShadow = "none"; if (m.dataset.g === "petit") m.style.fontWeight = 640; });
  const a = F[0], z = F.at(-1), U = souligne === 0 || !z ? null : div(p, "", `<svg width="${L}" height="${H}"><path d="M${a.offsetLeft + e.offsetLeft},${H / 2 + 62} C${a.offsetLeft + 200},${H / 2 + 52} ${z.offsetLeft},${H / 2 + 66} ${z.offsetLeft + z.offsetWidth - 10},${H / 2 + 54}" fill="none" stroke="${ROUGE}" stroke-width="8" stroke-linecap="round" pathLength="1" stroke-dasharray="1 1.1"/></svg>`).querySelector("path"), u = z ? +z.dataset.t + 0.25 : 0; if (U) c.son(u, "feutre", 0.7);
  return c.ajoute({ ...f, dessine(t) { if (t < f.de - 1e-3 || t >= f.a) return; M.forEach((s) => entrer(s, t, "trace")); if (U) { U.style.strokeDashoffset = 1 - doux(part(t, u, 0.3)); U.style.opacity = t >= u ? 1 : 0; } } });
}

// « On va parler de 3 choses » : la même page reste 20 s, seul le point actif change. Il se remplit, grossit d'un quart, une lumière douce se pose sur lui, les autres pâlissent et se floutent (7361, de 15,5 à 36,3 s).
export function frise(c, { titre, points, y = 520, x0 = 300, x1 = 1620, ...o }) {
  const f = c.fenetre(o), p = page(c, f, `radial-gradient(80% 90% at 50% 40%,#F1E8E5,${PLATRE} 62%,#D6C8C3)`); c.muets.push([f.de, f.a]);
  const X = points.map((_, i) => mel(x0 + 190, x1 - 190, points.length > 1 ? i / (points.length - 1) : 0.5)), quand = points.map((q) => c.dit(q.du || q.t.replace(/[*_]/g, ""), f.de).debut - AVANCE - 0.08), N = "#B4243B";
  const halo = div(p, `width:900px;height:900px;margin:-450px;background:radial-gradient(closest-side,#FFF6F2,transparent)`), tt = div(p, `width:${L}px;top:120px;text-align:center;line-height:1;white-space:nowrap`, ligne(c, titre, f, { i: f.i, t: 0 }, { petit: 84, fort: 118, gros: 84 }, 1, "flou")), Mt = [...tt.querySelectorAll(".m")]; Mt.forEach((m) => m.dataset.g === "petit" && (m.style.fontWeight = 640));
  const S = div(p, "", `<svg width="${L}" height="${H}"><line x1="${x0}" x2="${x1}" y1="${y + 150}" y2="${y + 150}" stroke="${BORDEAUX}" stroke-width="3" pathLength="1" stroke-dasharray="1"/>${X.map((x, i) => `<g><line x1="${x}" x2="${x}" y1="${y + 150}" y2="${y + 46}" stroke="${BORDEAUX}" stroke-width="3"/><g class="r" style="transform-origin:${x}px ${y}px"><circle cx="${x}" cy="${y}" r="46" fill="none" stroke="${BORDEAUX}" stroke-width="3.5"/><circle class="o" cx="${x}" cy="${y}" r="48" fill="${BORDEAUX}"/><text x="${x}" y="${y + 21}" text-anchor="middle" font-family="InterTight" font-weight="680" font-size="58" letter-spacing="-2">${i + 1}</text></g></g>`).join("")}</svg>`);
  const txt = points.map((q, i) => div(p, `left:${X[i] - 250}px;top:${y + 188}px;width:500px;text-align:center;line-height:1.06;color:${BORDEAUX};text-wrap:balance;font-size:50px;font-weight:660;letter-spacing:-.04em`, q.t.replace(/_(.+?)_/g, `<span style="font-family:Instrument;font-style:italic;font-weight:400;font-size:1.3em;color:${N};letter-spacing:-.03em">$1</span>`)));
  const d0 = f.de + 0.5; c.son(d0, "papier", 0.5); quand.forEach((t) => c.son(t, "pop", 0.5));
  return c.ajoute({ ...f, dessine(t) { if (t < f.de - 1e-3 || t >= f.a) return; Mt.forEach((s) => entrer(s, t, "flou", 1));
    const n = quand.findLastIndex((z) => t >= z); S.querySelector("line").style.strokeDashoffset = 1 - doux(part(t, d0, 0.9));
    halo.style.transform = `translate(${suivre([[f.de, L / 2], ...quand.map((z, i) => [z, X[i]])], t, 0.7)}px,${y}px)`; halo.style.opacity = 0.25 + 0.75 * part(t, quand[0], 0.5);
    S.querySelectorAll("svg>g").forEach((g, i) => { const v = pose(part(t, d0 + 0.2 + i * 0.25, 0.4)), on = n === i ? pose(part(t, quand[i], 0.45)) : i < n ? 1 - pose(part(t, quand[i + 1], 0.45)) : 0, pale = n >= 0 ? mel(0.36, 1, on) : 1; g.style.opacity = v * pale; g.querySelector(".r").style.transform = `scale(${1 + 0.25 * on})`; g.querySelector(".o").style.opacity = on; g.querySelector("text").setAttribute("fill", `color-mix(in srgb,${ROSE} ${Math.round(on * 100)}%,${BORDEAUX})`);
      const w = pose(part(t, quand[i], 0.4)), fl = Math.max((1 - w) * 8, n >= 0 && w > 0.98 ? (1 - on) * 1.2 : 0); txt[i].style.opacity = w * mel(0.36, 1, on); txt[i].style.filter = fl > 0.05 ? `blur(${fl}px)` : "none"; }); } });
}

// La feuille de la vidéo : 1 seule page, du début à la fin. Elle revient, elle se remplit avec ce qu'il dit, et à la fin elle est complète (la page qui reste de 7361, de 15,5 à 36,3 s, mise debout).
// colonnes : [{ titre, lignes: [{ id, t: "2 séances", r: "la réponse" }] }, ...]. vue : 0 ou 1 (une colonne, de près), rien (toute la feuille). deja : les lignes déjà écrites.
// ecrit : [{ id, du: "ses mots", r: "ses mots" }] : du écrit t, r écrit la réponse. Une ligne déjà écrite s'allume seulement.
export function feuille(c, { colonnes, vue, deja = [], ecrit = [], ...o }) {
  const f = c.fenetre(o), p = page(c, f, `radial-gradient(80% 90% at 50% 40%,#F1E8E5,${PLATRE} 62%,#D6C8C3)`), N = "#B4243B"; c.muets.push([f.de, f.a]);
  const mots = (t) => t.replace(/_(.+?)_/g, `<span style="font-family:Instrument;font-style:italic;font-weight:400;font-size:1.3em;line-height:.7;color:${N};letter-spacing:-.03em">$1</span>`);
  const fond = div(p, `width:${L}px;height:${H}px;transform-origin:0 0`), X = [170, 990], W = [700, 790], l = []; let ap = f.de;
  const E = ecrit.map((e) => { const t = e.du ? c.dit(e.du, ap).debut - AVANCE : f.de, q = e.r ? c.dit(e.r, t).debut - AVANCE : null; ap = t; return { ...e, t, q }; });
  colonnes.forEach((col, k) => {
    if (vue != null && k !== vue) return; // de près, 1 seule colonne
    div(fond, `left:${X[k]}px;top:96px;font-size:84px;font-weight:660;letter-spacing:-.045em;line-height:1;white-space:nowrap;color:${BORDEAUX}`, mots(col.titre));
    const n = col.lignes.length, vus = col.lignes.filter((g) => !g.cache || deja.includes(g.id) || E.some((e) => e.id === g.id)).length, y0 = 320, pas = col.pas ?? 590 / Math.max(1, n - 1), gros = n < 5, R = gros ? 38 : 30;
    div(fond, `left:${X[k] + R - 1}px;top:${y0}px;width:3px;height:${pas * (vus - 1)}px;background:${BORDEAUX};opacity:.28`);
    col.lignes.forEach((g, i) => {
      const y = y0 + i * pas, rond = div(fond, `left:${X[k]}px;top:${y - R}px;width:${2 * R}px;height:${2 * R}px;border-radius:50%;box-sizing:border-box;border:3.5px solid ${BORDEAUX};background:#EEE4E1;display:grid;place-items:center;font-size:${gros ? 44 : 34}px;font-weight:680;letter-spacing:-.04em;line-height:1`, `${i + 1}`);
      const bloc = div(fond, `left:${X[k] + 2 * R + 34}px;top:${y}px;width:${W[k] - 2 * R}px;transform:translateY(-50%);color:${BORDEAUX};font-weight:660;letter-spacing:-.04em;line-height:1.04;font-size:${gros ? 56 : 42}px`, `<div class="t" style="white-space:nowrap">${mots(g.t)}</div>${g.r ? `<div class="r" style="font-family:Instrument;font-style:italic;font-weight:400;font-size:1.42em;line-height:.92;letter-spacing:-.03em;color:${N};white-space:nowrap">${g.r}</div>` : ""}`);
      l.push({ ...g, k, rond, bloc, x: X[k], y, T: bloc.querySelector(".t"), R: bloc.querySelector(".r") });
    });
  });
  E.forEach((e) => { if (!l.some((g) => g.id === e.id)) throw new Error(`feuille : pas de ligne « ${e.id} »`); c.son(e.t, deja.includes(e.id) ? "pop" : "feutre", 0.55); if (e.q) c.son(e.q, "feutre", 0.5); }); c.son(f.de, "papier", 0.55);
  const teinte = (e, actif, force) => { const a = Math.round(actif * 100), trait = `color-mix(in srgb,${BORDEAUX} ${Math.round(force * 100)}%,#E6DAD6)`; e.style.background = `color-mix(in srgb,${BORDEAUX} ${a}%,#EEE4E1)`; e.style.borderColor = trait; e.style.color = `color-mix(in srgb,${ROSE} ${a}%,${trait})`; };
  const trace = (e, t, d, long = 0.45) => { const k = part(t, d, long); e.style.clipPath = k < 1 ? `inset(-30% ${mel(100, -5, k)}% -30% -5%)` : "none"; };
  return c.ajoute({ ...f, dessine(t) { if (t < f.de - 1e-3 || t >= f.a) return;
    // de près, une longue liste se pose sur la ligne qui s'écrit
    const pres = vue == null ? 0 : colonnes[vue].lignes.length < 5 ? 1.28 : 1.45, z = (pres || 1) * (1 + 0.006 * (t - f.de)), cx = pres ? X[vue] + W[vue] / 2 - 60 : L / 2, cy = !pres ? H / 2 : pres < 1.4 ? 452 : Math.max(406, (l.find((g) => g.id === E.at(-1)?.id)?.y ?? 0) - 180); fond.style.transform = `translate(${L / 2 - cx * z}px,${H / 2 - cy * z}px) scale(${z})`;
    const on = E.findLast((e) => t >= e.t - 1e-3);
    l.forEach((g) => { const e = E.findLast((x) => x.id === g.id && t >= x.t - 1e-3), vieux = deja.includes(g.id), la = vieux || e, actif = on?.id === g.id ? pose(part(t, on.t, 0.35)) : 0, passe = !on ? 1 : actif; if (!vis(g.bloc, !!la)) { teinte(g.rond, 0, 0.3); g.rond.style.opacity = g.cache ? 0 : 1; g.rond.style.transform = "none"; return; }
      const op = mel(0.5, 1, passe), fl = (1 - passe) * 0.9; g.bloc.style.opacity = op; g.bloc.style.filter = fl > 0.05 ? `blur(${fl}px)` : "none"; g.rond.style.opacity = 1; g.rond.style.transform = `scale(${1 + 0.25 * actif})`; teinte(g.rond, actif, mel(0.5, 1, passe));
      trace(g.T, t, vieux ? -9 : e.t); if (g.R) { const q = vieux ? -9 : E.find((x) => x.id === g.id && x.q != null)?.q ?? (e.t + 0.45); vis(g.R, t >= q); trace(g.R, t, q); } });
  } });
}

// Le passage vers un autre moment : une brûlure de lumière de 0,5 s, aux couleurs de la marque (7367 à 5,2 s et 12 s, 7378 à 47,5 s). t : l'instant de la coupe, ou les mots qui la suivent.
export function lumiere(c, { t, apres = 0, d = 0.5 }) {
  const T = typeof t === "number" ? t : c.dit(t, apres).debut - 0.06, e = div(c.scene, `width:${L}px;height:${H}px;z-index:9;overflow:hidden;mix-blend-mode:screen`, [["#E8566B", 900, 0.1], ["#FF9C86", 620, 0.55], ["#FFF1EA", 520, 0.35], ["#E8566B", 760, 0.9]].map(([k, r, y]) => `<div style="position:absolute;width:${r * 1.5}px;height:${r * 2}px;left:${-r * 0.75}px;top:${y * H - r}px;background:radial-gradient(closest-side,${k},transparent)"></div>`).join("")), b = div(c.scene, `width:${L}px;height:${H}px;z-index:10;background:#FFF1EA`);
  c.son(T, "souffle", 0.7);
  return c.ajoute({ de: T - d / 2, a: T + d / 2, dessine(t) { const p = part(t, T - d / 2, d), on = p > 0 && p < 1; vis(e, on); vis(b, on); if (!on) return; const k = Math.sin(Math.PI * p); [...e.children].forEach((z, i) => { z.style.transform = `translateX(${mel(i % 2 ? L * 1.1 : -L * 0.1, i % 2 ? L * 0.1 : L * 1.1, p)}px) rotate(${i * 17}deg) scale(${0.7 + k * 1.3})`; z.style.opacity = k; }); b.style.opacity = Math.pow(k, 6) * 0.95; } });
}
