// Le plateau couché, 1920 x 1080 : une vidéo YouTube. Relevé image par image sur 16 vidéos envoyées le 01/01/2027.
// L'intro est un film à part. Ensuite il parle, et il n'y a plus rien : on ne revient que pour un vrai schéma ou un changement de partie.
// Tout ce qui s'écrit est cherché dans ce qu'il dit : un mot qu'il ne prononce pas arrête le rendu.
import { borne, part, pose, file, doux, mel, suivre } from "./bouge.js";
import { sousTitres, AVANCE } from "./plateau.js";

export const L = 1920, H = 1080, ROSE = "#F8EDEE", BORDEAUX = "#3A1218", ROUGE = "#E8566B", PLATRE = "#E6DAD6";
const nu = (s) => s.toLowerCase().normalize("NFD").replace(/[^a-z0-9%]/g, "");
const vis = (e, o) => { e.style.visibility = o ? "visible" : "hidden"; return o; };
const div = (parent, css = "", html = "") => { const d = document.createElement("div"); d.style.cssText = "position:absolute;left:0;top:0;" + css; d.innerHTML = html; parent.append(d); return d; };

export async function youtube({ duree, mots = [], calme = 1e9, cles = {}, muets = [], style = "youtube", yMots = 938, monter, images = "/f/", masques = "/m/" }) {
  const scene = document.getElementById("scene");
  scene.style.cssText = `width:${L}px;height:${H}px;--accent:${ROUGE};--craie:${ROUGE};--encre:${BORDEAUX}`;
  scene.innerHTML = `<div id="video"><canvas width="${L}" height="${H}"></canvas></div><div id="ombre"></div><div id="derriere"></div><div id="tete"><canvas width="${L}" height="${H}"></canvas></div><div id="devant"></div><div id="sous"></div>`;
  scene.querySelectorAll("#scene>*").forEach((e) => (e.style.cssText += `;width:${L}px;height:${H}px;overflow:visible`));
  const q = (s) => scene.querySelector(s), [cv, ct] = [q("#video canvas"), q("#tete canvas")], xv = cv.getContext("2d"), xt = ct.getContext("2d"), video = q("#video"), ombre = q("#ombre");
  await Promise.all(["600 40px InterTight", "italic 40px Instrument", "40px Instrument", "40px Craie"].map((f) => document.fonts.load(f)));
  const n = mots.map((m) => nu(m.texte));
  // Où il dit ces mots-là : { i, k, debut, fin }. apres : chercher à partir de cet instant.
  const dit = (ph, apres = 0) => { const c = ph.split(/\s+/).map(nu).filter(Boolean); for (let i = 0; i < n.length; i++) if (mots[i].debut >= apres - 0.3 && c.every((w, j) => n[i + j] === w)) return { i, k: i + c.length - 1, debut: mots[i].debut, fin: mots[i + c.length - 1].fin }; throw new Error(`« ${ph} » : il ne le dit pas après ${apres} s`); };
  const pieces = [], ctx = { large: L, sons: [], scene, derriere: q("#derriere"), devant: q("#devant"), mots, n, dit, duree, pousses: [], muets: [...muets], masques: [], rect: null, ajoute: (p) => (pieces.push(p), p) };
  ctx.sur = (e) => ({ ...ctx, devant: e, derriere: e }); // poser une pièce de pieces.js ou de craie.js sur une page
  ctx.son = (t, nom, f = 0.5) => ctx.sons.push([+t.toFixed(3), nom, f]);
  ctx.fenetre = ({ du, au, de, a, tient = 0.5, apres = 0 }) => { const x = du ? dit(du, apres) : null, y = au ? dit(au, x ? x.debut : apres) : x; return { de: de ?? x.debut - AVANCE, a: a ?? y.fin + tient, i: x?.i ?? n.findIndex((_, j) => mots[j].debut >= (de ?? 0) - 0.05), k: y?.k ?? n.length - 1 }; };
  await monter(ctx);
  const sous = sousTitres(q("#sous"), mots.filter((m) => m.debut < calme), cles, style, ctx.muets);
  // Le cadre fait de la place : toute la pièce glisse avec lui, à la même taille. 2 textes qui se suivent du même côté = 1 seul mouvement.
  const P = ctx.pousses.sort((a, b) => a.de - b.de).reduce((l, p) => { const v = l.at(-1); if (v && v.x === p.x && p.de - v.a < 1.3) v.a = Math.max(v.a, p.a); else l.push({ ...p }); return l; }, []);
  const pas = [[-9, 0]]; P.forEach((p, i) => { pas.push([p.de - 0.3, p.x, 0.62]); if (!(P[i + 1]?.de - p.a < 0.7)) pas.push([p.a - 0.15, 0, 0.55]); });
  const glisse = (t) => suivre(pas, t, 0.6);

  // Sous un sous-titre, et seulement là, le bas de l'image s'assombrit : blanc sur un pull clair, ça ne se lit pas.
  const pied = div(q("#derriere").parentNode, `width:${L}px;height:${H}px;background:linear-gradient(transparent 68%,rgba(20,6,9,.62) 86%,rgba(20,6,9,.8))`); scene.insertBefore(pied, q("#devant"));
  const S = mots.filter((m) => m.debut < calme && !ctx.muets.some(([a, b]) => m.debut >= a && m.debut < b)).reduce((l, m) => { const v = l.at(-1); if (v && m.debut - v[1] < 0.9) v[1] = m.fin; else l.push([m.debut - AVANCE, m.fin]); return l; }, []);
  const actif = []; // les moments où il se passe quelque chose : le reste est sa vidéo, recopiée telle quelle
  pieces.forEach((p) => p.de != null && actif.push([p.de - 0.1, p.a + 0.1])); P.forEach((p) => actif.push([p.de - 0.4, p.a + 0.5]));
  mots.forEach((m) => m.debut < calme && actif.push([m.debut - 0.4, m.fin + 0.6]));
  const cache = new Map(), charge = (u) => { if (!cache.has(u)) { const i = new Image(); i.src = u; cache.set(u, i.decode().then(() => i, () => null)); if (cache.size > 24) cache.delete(cache.keys().next().value); } return cache.get(u); };
  const nom = (i) => String(i + 1).padStart(6, "0");
  const dessine = async (t, i) => {
    const aM = ctx.masques.some(([a, b]) => t >= a - 0.05 && t <= b + 0.05), [f, m] = await Promise.all([charge(images + nom(i) + ".jpg"), aM ? charge(masques + nom(i) + ".webp") : null]), x = glisse(t);
    if (f) {
      xv.setTransform(1, 0, 0, 1, x, 0); xv.drawImage(f, 0, 0, L, H);
      if (x) { xv.setTransform(-1, 0, 0, 1, x > 0 ? x : x + 2 * L, 0); xv.drawImage(f, 0, 0, L, H); } // le bord de la pièce se prolonge en miroir, dans l'ombre
      xt.setTransform(1, 0, 0, 1, 0, 0); xt.clearRect(0, 0, L, H);
      if (m) { xt.setTransform(1, 0, 0, 1, x, 0); xt.drawImage(m, 0, 0, L, H); xt.globalCompositeOperation = "source-in"; xt.drawImage(f, 0, 0, L, H); xt.globalCompositeOperation = "source-over"; }
    }
    const k = Math.abs(x) / 300, c = (o) => `rgba(20,6,9,${(o * k).toFixed(3)})`;
    ombre.style.background = k ? `linear-gradient(${x > 0 ? 90 : 270}deg,${c(0.97)} 0,${c(0.95)} 22%,${c(0.72)} 38%,${c(0.25)} 50%,${c(0)} 60%)` : "none";
    const r = ctx.rect?.(t); // sa vidéo dans un cadre du décor (un tableau au mur, une porte)
    video.style.transform = r ? `translate(${r.x}px,${r.y}px) scale(${r.s})` : "none"; video.style.transformOrigin = "0 0"; video.style.zIndex = r ? 3 : 0;
    for (const p of pieces) p.dessine(t);
    const o = S.reduce((n, [a, b]) => Math.max(n, doux(part(t, a - 0.15, 0.3)) * (1 - doux(part(t, b + 0.15, 0.35)))), 0); if (vis(pied, o > 0)) pied.style.opacity = o;
    sous(t, { y: yMots, cache: t >= calme });
  };
  // 1 bruitage toutes les 0,35 s au plus : le plus fort gagne
  const sons = ctx.sons.sort((x, y) => y[2] - x[2]).reduce((l, x) => (l.every((z) => Math.abs(z[0] - x[0]) > 0.35) ? [...l, x] : l), []).filter((x) => x[0] >= 0 && x[0] < duree).sort((x, y) => x[0] - y[0]);
  return { dessine, actif, masques: ctx.masques.map(([a, b]) => [a - 0.07, b + 0.07]), sons };
}

// ---- Ce qu'on écrit à côté de lui
// Une ligne : des mots ordinaires (fins, à empattements), *le mot qui porte* (gras serré, ses lettres montent une par une), _le mot qui reste_ (italique fine, en couleur, il sort du flou).
// Chaque mot arrive juste avant sa voix. Un mot entre ( ) est à lui mais dit ailleurs : il arrive avec le suivant.
function ligne(c, txt, f, cur, taille, clair) {
  const out = [], sort = (t, genre) => t.trim().split(/\s+/).filter((w) => nu(w) || w === "«" || w === "»").forEach((w) => out.push({ w, genre }));
  txt.split(/(\*[^*]+\*|_[^_]+_)/).forEach((s) => (s[0] === "*" ? sort(s.slice(1, -1), "gros") : s[0] === "_" ? sort(s.slice(1, -1), "fort") : sort(s, "petit")));
  let html = "";
  out.forEach((o) => {
    const z = nu(o.w); let j = -1;
    if (z) { for (let i = cur.i; i <= f.k; i++) if (c.n[i] === z) { j = i; break; } if (j < 0) throw new Error(`« ${o.w} » n'est pas dans ce qu'il dit entre ${f.de.toFixed(1)} et ${f.a.toFixed(1)} s`); cur.i = j + 1; cur.t = c.mots[j].debut; }
    o.t = cur.t - AVANCE;
    const g = { petit: `font-family:Instrument;font-size:${taille.petit}px;letter-spacing:-.015em;opacity:.9`, gros: `font-family:InterTight;font-weight:780;font-size:${taille.gros}px;letter-spacing:-.06em`, fort: `font-family:Instrument;font-style:italic;font-size:${taille.fort}px;letter-spacing:-.035em;color:${clair ? "#B4243B" : ROUGE}` }[o.genre];
    html += `<span class="m" data-g="${o.genre}" data-t="${o.t}" style="display:inline-block;white-space:pre;${o.genre === "gros" ? "overflow:hidden;padding:.1em .05em .22em .02em;margin:-.1em .17em -.22em -.02em;" : `margin-right:${o.genre === "fort" ? ".16em" : ".24em"};`}${g}">${o.genre === "gros" ? [...o.w].map((l) => `<i style="display:inline-block;font-style:normal">${l}</i>`).join("") : o.w}</span>`;
  });
  return html;
}
function anime(e, t, a, coupe = 0.14) {
  const q = file(part(t, a - coupe, coupe));
  e.style.opacity = 1 - q; e.style.filter = q > 0.01 ? `blur(${q * 9}px)` : "none";
  e.querySelectorAll(".m").forEach((s) => {
    const d = +s.dataset.t, g = s.dataset.g;
    if (g === "gros") { const o = [...s.children], v = Math.min(0.026, 0.16 / o.length); s.style.visibility = t < d - 0.06 ? "hidden" : "visible"; o.forEach((l, i) => { const p = pose(part(t, d - 0.06 + i * v, 0.42)); l.style.transform = `translateY(${(1 - p) * 108}%)`; }); return; }
    const p = pose(part(t, d, g === "fort" ? 0.3 : 0.2)); s.style.opacity = p * (g === "petit" ? 0.9 : 1); s.style.filter = p < 0.98 ? `blur(${(1 - p) * (g === "fort" ? 16 : 5)}px)` : "none"; s.style.transform = g === "petit" ? `translateY(${(1 - p) * 12}px)` : `scale(${mel(1.06, 1, p)})`;
  });
}
// lignes : ["et le *pire*,", { t: "c'est la _phrase_", gros: 190, serre: -20 }, { n: [["18:00", "mercredi"], ["18:20", "20 minutes"]] }]
// cote : gauche ou droite. pousse : de combien il glisse pour laisser la place (0 : il ne bouge pas). y : le haut du bloc, ou bas : son pied.
export function compo(c, { cote = "gauche", x = 112, y, bas, large = 800, pousse, taille = {}, lignes, clair, couche = "devant", sur, ombre, centre, coupe, parle, ...o }) {
  const f = c.fenetre(o), T = { petit: 80, gros: 168, fort: 190, ...taille }, cur = { i: f.i, t: c.mots[f.i]?.debut ?? f.de }, g = cote === "gauche";
  const comptes = [], al = centre ? "center" : g ? "flex-start" : "flex-end";
  const html = lignes.map((l) => {
    const z = typeof l === "string" ? { t: l } : l, tt = { ...T, ...z };
    if (z.n) { comptes.push(z.n); return `<div class="l" style="margin-top:${z.serre || 0}px">${chiffres(z.n, z.gros || 230)}</div>`; }
    if (z.tours) { const k = z.tours.map((w) => { const s = c.dit(w.replace(/[*_]/g, ""), c.mots[cur.i]?.debut ?? f.de); cur.i = s.k + 1; cur.t = s.debut; return { w, t: s.debut - AVANCE }; }); return `<div class="l" style="margin-top:${z.serre || 0}px"><span class="tours" data-t='${JSON.stringify(k.map((q) => q.t))}' style="display:inline-grid;overflow:hidden;padding:.12em .06em .24em;margin:-.12em 0 -.24em -.06em;justify-items:${g ? "start" : "end"};font-family:InterTight;font-weight:780;font-size:${tt.gros}px;letter-spacing:-.06em">${k.map((q) => `<b style="grid-area:1/1;font-weight:inherit;white-space:nowrap;${q.w[0] === "_" ? `font-family:Instrument;font-style:italic;font-weight:400;letter-spacing:-.035em;color:${ROUGE}` : ""}">${q.w.replace(/[*_]/g, "")}</b>`).join("")}</span></div>`; }
    return `<div class="l" style="margin-top:${z.serre || 0}px;margin-${g ? "left" : "right"}:${z.dx || 0}px">${ligne(c, z.t, f, cur, tt, clair)}</div>`;
  }).join("");
  const e = div(sur || c[couche], `${centre ? `left:0;width:${L}px` : g ? `left:${x}px` : `left:auto;right:${x - 30}px`};${bas != null ? `top:auto;bottom:${H - bas}px` : `top:${y ?? 200}px`};display:flex;flex-direction:column;align-items:${al};line-height:.9;color:${clair ? BORDEAUX : ROSE};white-space:nowrap;${clair || sur ? "" : "text-shadow:0 3px 34px #0009"}`, html);
  e.querySelectorAll(".l").forEach((l) => { l.style.transformOrigin = `${centre ? "50%" : g ? "0" : "100%"} 50%`; if (l.offsetWidth > large + 30) l.style.zoom = (large + 30) / l.offsetWidth; });
  const px = pousse ?? (centre || sur ? 0 : g ? 300 : -300); if (px) c.pousses.push({ de: f.de, a: f.a, x: px });
  const om = ombre && !px ? div(c.derriere, `width:${L}px;height:${H}px;background:linear-gradient(${g ? 90 : 270}deg,rgba(20,6,9,${ombre}) 0,rgba(20,6,9,${ombre * 0.8}) 24%,transparent 46%)`) : null;
  if (couche === "derriere") c.masques.push([f.de, f.a]);
  if (!parle) c.muets.push([f.de, c.mots[f.k]?.fin ?? f.a]);
  const nb = [...e.querySelectorAll(".chiffres")], fort = [...e.querySelectorAll('.m:not([data-g="petit"])')]; if (fort.length) c.son(+fort[0].dataset.t, "volet", 0.4); if (fort.length > 1 && +fort.at(-1).dataset.t - +fort[0].dataset.t > 0.8) c.son(+fort.at(-1).dataset.t, "pose", 0.5);
  comptes.forEach((et) => et.slice(1).forEach(([, q]) => c.son((typeof q === "number" ? q : c.dit(q, f.de).debut) - AVANCE, "remplit", 0.5)));
  return c.ajoute({ ...f, el: e, dessine(t) {
    const on = vis(e, t >= f.de - 0.1 && t < f.a); if (om && vis(om, on)) om.style.opacity = pose(part(t, f.de - 0.1, 0.35)) * (1 - part(t, f.a - 0.2, 0.2)); if (!on) { e.querySelectorAll(".m").forEach((s) => (s.style.visibility = "")); return; }
    anime(e, t, f.a, coupe); nb.forEach((b, i) => roule(b, comptes[i], t, c, f));
    e.querySelectorAll(".tours").forEach((s) => { const T = JSON.parse(s.dataset.t); [...s.children].forEach((b, i) => { const p = pose(part(t, T[i], 0.4)), q = T[i + 1] ? pose(part(t, T[i + 1], 0.4)) : 0; b.style.transform = `translateY(${(1 - p) * 112 - q * 112}%)`; b.style.visibility = t < T[i] || q >= 1 ? "hidden" : "visible"; }); });
  } });
}

// Un nombre qui roule, chiffre par chiffre. etapes : [["18:00", instant ou mots dits], …]. Le même nombre change à la même place.
const chiffres = (et, px) => { const N = Math.max(...et.map((e) => e[0].length)); return `<span class="chiffres" style="display:inline-flex;font-family:InterTight;font-weight:740;font-size:${px}px;letter-spacing:-.05em;line-height:1;font-variant-numeric:tabular-nums">${[...Array(N)].map((_, i) => { const l = et.at(-1)[0].padStart(N)[i]; return /\d/.test(l) ? `<span style="display:inline-block;height:1em;overflow:hidden"><span class="c" style="display:block">${[...Array(20)].map((_, k) => `<span style="display:block;height:1em">${k % 10}</span>`).join("")}</span></span>` : `<span class="x" style="white-space:pre">${l}</span>`; }).join("")}</span>`; };
function roule(b, et, t, c, f) {
  et.T ??= et.map(([, q]) => (typeof q === "number" ? q : c.dit(q, f.de).debut) - AVANCE);
  const N = Math.max(...et.map((e) => e[0].length)), col = [...b.children];
  col.forEach((k, i) => { const r = k.querySelector(".c"); if (!r) { k.style.opacity = pose(part(t, et.T[0] + 0.2, 0.25)); return; }
    let v = 0; et.forEach(([s], j) => { const l = +(s.padStart(N)[i].trim() || 0), de = j ? +(et[j - 1][0].padStart(N)[i].trim() || 0) : l - 4, cible = l < de || de < 0 ? l + 10 : l, p = pose(part(t, et.T[j] + (N - i) * 0.03, 0.62)); if (!j) v = mel(de < 0 ? de + 10 : de, cible, p); else if (t >= et.T[j]) v = mel(de, cible, p); });
    r.style.transform = `translateY(${-(v % 20)}em)`; k.style.opacity = part(t, et.T[0], 0.12); });
}

// 2 mots énormes de chaque côté de sa tête, leur bord glisse derrière lui. 1 ou 2 fois par intro, pour LE mot de la vidéo.
// jusque : le mot reste là jusqu'à cette phrase, pendant que les sous-titres reprennent. raye : il se fait barrer quand il dit ces mots.
export function geant(c, { gauche, droite, y = 150, taille = 300, trou = 160, centre = 1000, raye, jusque, ...o }) {
  const g0 = c.fenetre(o), f = jusque ? { ...g0, a: c.dit(jusque, g0.de).fin + (o.tient ?? 0.5) } : g0, cur = { i: f.i, t: f.de }, T = { petit: taille * 0.4, gros: taille, fort: taille * 1.12 };
  const e = [[gauche, `right:${L - centre + trou}px;left:auto;text-align:right`], [droite, `left:${centre + trou}px`]].filter((z) => z[0]).map(([w, css], i) => { const d = div(c.derriere, `${css};top:${y}px;line-height:.9;white-space:nowrap;color:${ROSE};text-shadow:0 6px 50px #0008`, ligne(c, w, f, cur, T)); const dispo = i || !gauche ? L - centre - trou - 50 : centre - trou - 50; if (d.offsetWidth > dispo) { d.style.transformOrigin = i || !gauche ? "0 50%" : "100% 50%"; d.dataset.z = dispo / d.offsetWidth; } return d; });
  const ombre = div(c.derriere, `width:${L}px;height:${H}px;background:linear-gradient(rgba(20,6,9,.72),rgba(20,6,9,.5) 45%,transparent 72%)`); c.derriere.prepend(ombre);
  c.son(c.mots[g0.k].debut - AVANCE, "choc", 0.7); if (raye) c.son(c.dit(raye, f.de).debut - AVANCE, "feutre", 0.9);
  const R = raye && c.dit(raye, f.de).debut - AVANCE, b = raye ? div(c.derriere, `left:70px;top:${y + taille * 0.5}px;width:${L - 140}px;height:18px;border-radius:9px;background:${ROUGE};transform-origin:0 50%`) : null;
  c.masques.push([f.de, f.a]); c.muets.push([g0.de, jusque ? c.mots[g0.k].fin : f.a]); if (raye) c.muets.push([c.dit(raye, f.de).debut, f.a]);
  return c.ajoute({ ...f, dessine(t) { const on = t >= f.de - 0.1 && t < f.a; if (vis(ombre, on)) ombre.style.opacity = pose(part(t, f.de - 0.1, 0.35)) * (1 - part(t, f.a - 0.2, 0.2)); e.forEach((d) => { if (vis(d, on)) { anime(d, t, f.a); if (d.dataset.z) d.style.transform = `scale(${d.dataset.z})`; } else d.querySelectorAll(".m").forEach((s) => (s.style.visibility = "")); }); if (b && vis(b, on && t >= R)) { b.style.transform = `rotate(-1deg) scaleX(${doux(part(t, R, 0.3))})`; b.style.opacity = 1 - part(t, f.a - 0.14, 0.14); } } });
}

// ---- Les pages
let grain; const papier = () => { if (!grain) { const k = document.createElement("canvas"); k.width = k.height = 320; const x = k.getContext("2d"), d = x.createImageData(320, 320); let s = 7; for (let i = 0; i < d.data.length; i += 4) { s = (s * 16807) % 2147483647; const v = s % 256; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 13; } x.putImageData(d, 0, 0); grain = k.toDataURL(); } return `url(${grain})`; };
export const page = (c, { de, a, sombre, coupe = 0 }) => { const e = div(c.devant, `width:${L}px;height:${H}px;overflow:hidden;background:${papier()},${sombre ? `radial-gradient(75% 80% at 50% 42%,#4A1922,${BORDEAUX} 60%,#2A0C11)` : `radial-gradient(80% 90% at 50% 40%,#F1E8E5,${PLATRE} 62%,#D6C8C3)`}`); c.ajoute({ de, a, el: e, dessine(t) { const on = t >= de && t < a; e.style.display = on ? "block" : "none"; if (on && coupe) e.style.opacity = part(t, de, coupe); } }); return e; };

// La frise : elle reste. Seul le point dont il parle change : il se remplit, il grossit, la lumière va sur lui. Les autres pâlissent.
// titre : ligne comme dans compo. points : [{ t: "ses mots", du: "quand il y arrive" }]. Revient à chaque partie (voir partie).
export function frise(c, { titre, points, y = 560, x0 = 250, x1 = 1670, ...o }) {
  const f = c.fenetre(o), p = page(c, { de: f.de, a: f.a }); c.muets.push([f.de, f.a]);
  const X = points.map((_, i) => mel(x0 + 130, x1 - 130, points.length > 1 ? i / (points.length - 1) : 0.5)), quand = points.map((q) => c.dit(q.du || q.t.replace(/[*_]/g, ""), f.de).debut - AVANCE - 0.08);
  const halo = div(p, `width:900px;height:900px;margin:-450px;background:radial-gradient(closest-side,#FFF6F2,transparent)`);
  compo(c, { de: f.de, a: f.a, du: o.du, au: o.au, centre: 1, clair: 1, sur: p, y: 140, large: 1500, taille: { petit: 108, gros: 124, fort: 150 }, lignes: [titre] });
  const S = div(p, "", `<svg width="${L}" height="${H}" viewBox="0 0 ${L} ${H}"><line x1="${x0}" x2="${x1}" y1="${y + 130}" y2="${y + 130}" stroke="${BORDEAUX}" stroke-width="4" pathLength="1" stroke-dasharray="1"/>${X.map((x, i) => `<g><line x1="${x}" x2="${x}" y1="${y + 130}" y2="${y + 40}" stroke="${BORDEAUX}" stroke-width="4"/><g class="r" style="transform-origin:${x}px ${y}px"><circle cx="${x}" cy="${y}" r="56" fill="${PLATRE}" stroke="${BORDEAUX}" stroke-width="5"/><circle class="o" cx="${x}" cy="${y}" r="58" fill="${BORDEAUX}"/><text x="${x}" y="${y + 29}" text-anchor="middle" font-family="InterTight" font-weight="720" font-size="80" letter-spacing="-3">${i + 1}</text></g></g>`).join("")}</svg>`);
  const txt = points.map((q, i) => div(p, `left:${X[i] - 290}px;top:${y + 178}px;width:580px;text-align:center;line-height:1;color:${BORDEAUX};text-wrap:balance;font-size:62px;font-weight:680;letter-spacing:-.045em`, q.t.replace(/_(.+?)_/g, '<span style="font-family:Instrument;font-style:italic;font-weight:400;font-size:1.28em;color:#B4243B;letter-spacing:-.03em">$1</span>')));
  const d0 = f.de + 0.35; c.son(d0, "papier", 0.5); quand.forEach((t) => c.son(t, "pop", 0.55));
  return c.ajoute({ ...f, el: S, dessine(t) { if (t < f.de || t >= f.a) return;
    const n = quand.findLastIndex((z) => t >= z); S.querySelector("line").style.strokeDashoffset = 1 - doux(part(t, d0, 0.9));
    const hx = suivre([[f.de, L / 2], ...quand.map((z, i) => [z, X[i]])], t, 0.7); halo.style.transform = `translate(${hx}px,${y}px)`; halo.style.opacity = 0.25 + 0.75 * part(t, quand[0], 0.5);
    S.querySelectorAll("svg>g").forEach((g, i) => { const v = pose(part(t, d0 + 0.2 + i * 0.16, 0.4)), on = (n === i ? pose(part(t, quand[i], 0.45)) : i < n ? 1 - pose(part(t, quand[i + 1], 0.45)) : 0), pale = n >= 0 ? mel(0.34, 1, on) : 1; g.style.opacity = v * pale; g.querySelector(".r").style.transform = `scale(${mel(0.6, 1, v) + 0.3 * on})`; g.querySelector(".o").style.opacity = on; g.querySelector("text").setAttribute("fill", `color-mix(in srgb,${ROSE} ${Math.round(on * 100)}%,${BORDEAUX})`);
      const w = pose(part(t, quand[i], 0.4)); txt[i].style.opacity = w * mel(0.3, 1, on); txt[i].style.transform = `translateY(${(1 - w) * 22}px)`; txt[i].style.filter = w < 0.98 ? `blur(${(1 - w) * 8}px)` : "none"; }); } });
}

// Le carton de partie : le point de la frise grandit jusqu'à remplir l'écran, puis sa question s'écrit dessus. 2 à 4 secondes.
export function partie(c, { n, total = 3, lignes, souligne, taille, y = 560, passe = 1, ...o }) {
  const f = c.fenetre(o), suite = c.mots[f.k + 1]; if (suite && suite.debut - f.a < 0.8) f.a = suite.debut - 0.06; // il revient quand il reprend la parole
  if (passe) lumiere(c, { t: f.a });
  const p = page(c, { de: f.de, a: f.a }), x = mel(380, 1540, total > 1 ? (n - 1) / (total - 1) : 0.5); c.muets.push([f.de, f.a]);
  div(p, "", `<svg width="${L}" height="${H}"><line x1="250" x2="1670" y1="${y + 130}" y2="${y + 130}" stroke="${BORDEAUX}" stroke-width="4"/>${[...Array(total)].map((_, i) => { const X = mel(380, 1540, total > 1 ? i / (total - 1) : 0.5), fait = i < n - 1; return `<g opacity="${i === n - 1 ? 1 : 0.34}"><line x1="${X}" x2="${X}" y1="${y + 130}" y2="${y + 40}" stroke="${BORDEAUX}" stroke-width="4"/><circle cx="${X}" cy="${y}" r="56" fill="${fait ? BORDEAUX : PLATRE}" stroke="${BORDEAUX}" stroke-width="5"/><text x="${X}" y="${y + 29}" text-anchor="middle" font-family="InterTight" font-weight="720" font-size="80" letter-spacing="-3" fill="${fait ? ROSE : BORDEAUX}">${i + 1}</text></g>`; }).join("")}</svg>`);
  const s = page(c, { de: f.de, a: f.a, sombre: 1 }), num = div(s, `top:96px;width:${L}px;text-align:center;font-family:Instrument;font-style:italic;font-size:190px;line-height:1;color:${ROUGE}`, String(n));
  c.son(f.de + 0.6, "souffle", 0.55);
  const g = f.de + 0.34; compo(c, { ...o, du: o.du, au: o.au, de: f.de, a: f.a, centre: 1, sur: s, y: 350, large: 1560, taille: { petit: 110, gros: 176, fort: 210, ...taille }, lignes });
  const u = souligne ? div(s, "", `<svg width="${L}" height="${H}"><path d="${souligne.p}" fill="none" stroke="${ROUGE}" stroke-width="13" stroke-linecap="round" pathLength="1" stroke-dasharray="1 1.1"/></svg>`).querySelector("path") : null, U = souligne && c.dit(souligne.mot, f.de).fin - 0.1; if (u) c.son(U, "feutre", 0.8);
  c.ajoute({ ...f, el: s, dessine(t) { if (t < f.de || t >= f.a) return; const k = doux(part(t, g, 0.55)); vis(s, t >= g - 0.2); s.style.clipPath = `circle(${mel(56, 2000, k * k * k)}px at ${mel(x, 960, k * k * k)}px ${y}px)`; num.style.opacity = pose(part(t, g + 0.3, 0.3)); num.style.transform = `translateY(${(1 - pose(part(t, g + 0.3, 0.5))) * 50}px)`; if (u) { u.style.strokeDashoffset = 1 - doux(part(t, U, 0.35)); u.style.opacity = t >= U ? 1 : 0; } } });
}

// Le passage d'une partie à l'autre, et seulement là : une brûlure de lumière de 0,5 s, aux couleurs de la marque. t : l'instant de la coupe.
export function lumiere(c, { t: T, d = 0.5 }) {
  const e = div(c.scene, `width:${L}px;height:${H}px;z-index:9;overflow:hidden;mix-blend-mode:screen`, [["#E8566B", 900, 0.1], ["#FF9C86", 620, 0.55], ["#FFF1EA", 520, 0.35], ["#E8566B", 760, 0.9]].map(([k, r, y]) => `<div style="position:absolute;width:${r * 1.5}px;height:${r * 2}px;left:${-r * 0.75}px;top:${y * H - r}px;background:radial-gradient(closest-side,${k},transparent)"></div>`).join("")), b = div(c.scene, `width:${L}px;height:${H}px;z-index:10;background:#FFF1EA`);
  c.son(T, "souffle", 0.7);
  return c.ajoute({ de: T - d / 2, a: T + d / 2, dessine(t) { const p = part(t, T - d / 2, d), on = p > 0 && p < 1; vis(e, on); vis(b, on); if (!on) return; const k = Math.sin(Math.PI * p); [...e.children].forEach((z, i) => { z.style.transform = `translateX(${mel(i % 2 ? L * 1.1 : -L * 0.1, i % 2 ? L * 0.1 : L * 1.1, p)}px) rotate(${i * 17}deg) scale(${0.7 + k * 1.3})`; z.style.opacity = k; }); b.style.opacity = Math.pow(k, 6) * 0.95; } });
}

// Une histoire dessinée : 1 seul monde, 1 ligne de sol qui ne s'arrête jamais, et la caméra qui le longe pendant qu'il raconte.
// traits : [{ p, a (mots dits ou instant), d, fond, couleur, l }] dans le repère du monde. mots : des lignes comme dans compo, posées à x, y. camera : [[instant, x, échelle]].
// fin : la couleur pleine d'un halo de lampe, d'un tapis : { p, fond, l: 0 }.
// cadre : { x, y, l, a } = un tableau au mur où il est déjà en train de parler ; la caméra finit dedans.
export function voyage(c, { camera, traits, mots = [], sol = 800, large = 5200, epais = 9, cadre, entre, ...o }) {
  const f = c.fenetre(o), p = page(c, { de: f.de, a: f.a, sombre: 1 }), quand = (z, d = 0) => (typeof z === "string" ? c.dit(z, f.de).debut - AVANCE - d : z ?? f.de); c.muets.push([f.de, f.a]);
  const T = traits.map((z) => ({ d: 0.55, ...z, t: quand(z.a, 0.2) })), m = div(p, `width:${large}px;height:${H}px;transform-origin:0 0`, `<svg width="${large}" height="${H}" style="overflow:visible"><path d="M-400,${sol} H${large} V2000 H-400 Z" fill="#250A0E"/><path d="M-400,${sol - 34} H${large}" stroke="#5A2530" stroke-width="5"/>${[...Array(Math.ceil(large / 620))].map((_, i) => `<path d="M${i * 620 + 40},130 h520 v${sol - 250} h-520 Z" stroke="#4E1E28" stroke-width="5" fill="none"/>`).join("")}<path class="sol" d="M-400,${sol} H${large}" stroke="${ROSE}" stroke-width="${epais}" stroke-linecap="round" fill="none"/>${T.map((z) => `<g style="${z.pivot ? `transform-origin:${z.pivot}` : ""}">${z.fond ? `<path class="f" d="${z.p}" fill="${z.fond}"/>` : ""}<path class="t" d="${z.p}" pathLength="1" fill="none" stroke="${z.couleur || ROSE}" stroke-width="${z.l ?? epais}" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="1 1.1"/></g>`).join("")}</svg>`);
  if (cadre) cadre.t = quand(cadre.a, 0.3);
  const tab = cadre && div(m, `left:${cadre.x - 20}px;top:${cadre.y - 20}px;width:${cadre.l + 40}px;height:${(cadre.l * H) / L + 40}px;border:9px solid ${ROSE};background:#2A0C11;border-radius:6px;box-shadow:0 16px 40px #0006`);
  const txt = mots.map((q) => { const g = c.fenetre({ tient: 99, ...q }), d = div(m, `left:${q.x}px;top:${q.y}px;line-height:.9;white-space:nowrap;color:${ROSE}`, q.n ? chiffres(q.n, q.gros || 200) : ligne(c, q.t, g, { i: g.i, t: g.de }, { petit: 74, gros: 150, fort: 168, ...q })); return { q, g, d }; });
  [...new Set(T.filter((z) => z.t > f.de).map((z) => z.t))].forEach((t) => c.son(t, "craie", 0.55)); if (entre) c.son(quand(entre, 0.1), "souffle", 0.5);
  const C = camera.map(([t, x, s = 1]) => [quand(t, 0.25), x, s]), cam = (t) => ({ x: suivre(C.map(([a, x]) => [a, x]), t, 1.25), s: suivre(C.map(([a, , s]) => [a, s]), t, 1.25) }), E = entre ? quand(entre, 0.35) : 1e9;
  const vue = (t) => { const k = cam(t), s0 = k.s, ox = L / 2 - k.x * s0, oy = H / 2 - (H / 2) * s0; if (!cadre || t < E) return { s: s0, ox, oy }; const q = doux(part(t, E, f.a - E)), s1 = L / cadre.l, s = Math.exp(mel(Math.log(s0), Math.log(s1), q)), w = (s - s0) / (s1 - s0 || 1); const cx = mel(k.x, cadre.x + cadre.l / 2, w * s1 / s), cy = mel(H / 2, cadre.y + (cadre.l * H) / L / 2, w * s1 / s); return { s, ox: L / 2 - cx * s, oy: H / 2 - cy * s }; };
  if (cadre) { const av = c.rect; c.rect = (t) => { if (t < f.de || t >= f.a) return av?.(t); if (t < cadre.t) return null; const v = vue(t); return { x: cadre.x * v.s + v.ox, y: cadre.y * v.s + v.oy, s: (cadre.l / L) * v.s }; }; }
  return c.ajoute({ ...f, el: m, dessine(t) { if (t < f.de || t >= f.a) return; const v = vue(t); m.style.transform = `translate(${v.ox}px,${v.oy}px) scale(${v.s})`; if (tab) vis(tab, t >= cadre.t);
    m.querySelectorAll("svg>g").forEach((g, i) => { const z = T[i], k = doux(part(t, z.t, z.d)), x = g.querySelector(".t"), y = g.querySelector(".f"); g.style.opacity = t < z.t || t >= (z.fin ? quand(z.fin) : 1e9) ? 0 : 1; x.style.strokeDashoffset = 1 - k; if (y) y.style.opacity = part(t, z.t + z.d * 0.55, 0.25); if (z.tourne) g.style.transform = `rotate(${z.tourne(t)}deg)`; });
    txt.forEach(({ q, g, d }) => { const a = q.fin ? quand(q.fin) : f.a + 1; if (vis(d, t >= g.de - 0.1 && t < a)) q.n ? roule(d.firstChild, q.n, t, c, f) : anime(d, t, a); else d.querySelectorAll(".m").forEach((s) => (s.style.visibility = "")); }); } });
}

// Un vrai calcul en courbes : 1 page qui reste, chaque ligne se trace quand il en parle, les autres pâlissent. Le nombre roule au bout de la ligne.
// traits : [{ points: [[0, 0], [1, 1]] (de 0 à 1), du: "ses mots", d, tirets, nombre: "250", quand: "250", texte: "séances sur le papier", fort, encore: "mots où elle se rallume" }]
export function courbes(c, { titre, axe, traits, x = 190, y = 290, l = 1190, h = 600, ...o }) {
  const f = c.fenetre(o), p = page(c, { de: f.de, a: f.a }), T = (q) => c.dit(q, f.de).debut - AVANCE; c.muets.push([f.de, f.a]);
  if (titre) compo(c, { de: f.de, a: f.a, du: o.du, au: o.au, x, y: 90, clair: 1, sur: p, large: 1500, taille: { petit: 96, gros: 108, fort: 130 }, lignes: [titre] });
  const P = (q) => q.map(([u, v]) => [x + u * l, y + h - v * h]), Z = traits.map((z) => ({ d: 1.1, ...z, t: T(z.du), n: z.quand ? T(z.quand) : T(z.du) + 0.8, R: z.encore ? T(z.encore) : 1e9, b: P(z.points).at(-1) }));
  const S = div(p, "", `<svg width="${L}" height="${H}"><path d="M${x},${y - 20} V${y + h} H${x + l + 40}" fill="none" stroke="${BORDEAUX}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" pathLength="1" stroke-dasharray="1 1.1"/><text x="${x + l}" y="${y + h + 70}" text-anchor="end" font-family="Instrument" font-size="60" fill="${BORDEAUX}">${axe?.texte || ""}</text>${Z.map((z, i) => `<clipPath id="k${i}"><rect x="0" y="0" width="0" height="${H}"/></clipPath><g clip-path="url(#k${i})"><path d="M${P(z.points).map((q) => q.join(",")).join(" L")}" fill="none" stroke="${z.fort ? ROUGE : BORDEAUX}" stroke-width="${z.tirets ? 9 : 15}" stroke-linecap="round" stroke-linejoin="round" ${z.tirets ? 'stroke-dasharray="4 26"' : ""}/></g><circle class="b" r="17" fill="${z.fort ? ROUGE : BORDEAUX}"/>`).join("")}</svg>`);
  const A = axe && T(axe.du), N = Z.map((z) => { const e = div(p, `left:${z.b[0] + 46}px;top:${z.b[1] - 74 + (z.dy || 0)}px;color:${z.fort ? "#B4243B" : BORDEAUX};white-space:nowrap;line-height:1`, `${z.nombre ? chiffres([[z.nombre]], 136) : ""}<div style="font-family:Instrument;font-size:64px;letter-spacing:-.015em;margin-top:${z.nombre ? -8 : 44}px">${z.texte || ""}</div>`); c.son(z.t, "mine", 0.6); if (z.nombre) c.son(z.n, "remplit", 0.45); return e; }), et = Z.map((z) => [[z.nombre, z.n + AVANCE]]);
  return c.ajoute({ ...f, el: S, dessine(t) { if (t < f.de || t >= f.a) return;
    const [ax, tx] = [S.querySelector("path"), S.querySelector("text")]; ax.style.strokeDashoffset = 1 - doux(part(t, f.de + 0.2, 0.8)); tx.style.opacity = axe ? pose(part(t, A, 0.3)) : 0;
    const dernier = Z.findLastIndex((z) => t >= z.t), rallume = Z.some((z) => t >= z.R);
    Z.forEach((z, i) => { const k = doux(part(t, z.t, z.d)), suite = Z[i + 1]?.t ?? 1e9, fin = Math.min(...Z.map((q) => q.R)); let op = 1 - 0.68 * pose(part(t, suite, 0.5)) * (i < dernier ? 1 : 0); if (rallume) op = mel(op, t >= z.R ? 1 : 0.32, pose(part(t, fin, 0.5)));
      const w = P(z.points), X = x + k * (z.b[0] - x); S.querySelector(`#k${i} rect`).setAttribute("width", X); const j = Math.max(1, w.findIndex((q) => q[0] >= X - 0.01)), [a, b] = [w[j - 1], w[j]], Y = b ? mel(a[1], b[1], borne((X - a[0]) / (b[0] - a[0] || 1))) : z.b[1];
      const g = S.querySelectorAll("g")[i], q = S.querySelectorAll(".b")[i]; g.style.opacity = op; q.setAttribute("cx", X); q.setAttribute("cy", Y); q.style.opacity = t >= z.t ? op : 0;
      if (vis(N[i], t >= z.n - 0.05)) { N[i].style.opacity = op; if (z.nombre) roule(N[i].querySelector(".chiffres"), et[i], t, c, f); N[i].lastChild.style.opacity = pose(part(t, z.n + 0.25, 0.3)); } }); } });
}
