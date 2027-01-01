// Le dessin à la craie, sur lui, relevé image par image chez Marvin (réfs 6242, 6243, 6244, 6811).
// Ce qui le rend vivant : un trait épais tracé en 0,3 à 0,5 s, le mot écrit à la main en 0,2 s, puis 1 seule chose en couleur, au mot où elle compte.
// Tant que le dessin est là, les sous-titres se taisent (muets) : ses mots sont dans le dessin, jamais écrits 2 fois.
import { part, pose, doux, mel, suivre } from "./bouge.js";
import { piece } from "./pieces.js";
import { AVANCE } from "./plateau.js";

const NS = "http://www.w3.org/2000/svg";
let n = 0;
const avant = (l, d) => l.map((z) => (z.dit == null ? z : { ...z, a: z.dit - (z.d || d) - AVANCE }));
// traits : [{ a, d, p: "M…", fort, plein, l, fin }]   p : le tracé, dans l'image 1080 x 1920. fort : en couleur. plein : l'intérieur se remplit, léger. sur : il passe par-dessus les mots (une rature).
// fond : une couleur pleine dans la forme. couleur : celle du trait, à la place du blanc. Chez Marvin, 1 seule chose est colorée dans chaque dessin (la part d'assiette, 6243).
// dit : à la place de a, l'instant où il dit le mot. Le trait ou le mot est alors fini juste avant, comme chez Marvin (« vitesse », « se loger », « de l'intimité »).
// tourne : degrés, tout le dessin suit la pente de ce sur quoi il est écrit (un coussin, une table). Mettre r: 0 aux mots.
// encre : blanc, ou presque noir (#17171a) si son habit est clair.
// mots : [{ a, texte, x, y, taille, r, fort, fin }]     fin : l'instant où l'élément s'efface (un nombre remplacé par le suivant).
// bord : un mot qui irait plus loin à droite rétrécit tout seul.
export function craie(c, { de, a, traits = [], mots = [], epais = 12, encre = "#fff", tourne = 0, bord = 950 }) {
  traits = avant(traits, 0.35); mots = avant(mots, 0.22);
  const id = "craie" + n++;
  const T = (haut) => traits.map((z, i) => { if (!z.sur === !!haut) return ""; const k = z.couleur || (z.fort ? "var(--craie)" : encre); return `<g data-i="${i}">${z.plein || z.fond ? `<path class="plein" d="${z.p}" fill="${z.fond || k}"/>` : ""}<path class="t" d="${z.p}" pathLength="1" fill="none" stroke="${k}" stroke-width="${z.l || epais}" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="1 1.1"/></g>`; }).join("");
  const M = mots.map((m) => `<text x="${m.x}" y="${m.y}" transform="rotate(${m.r ?? -2} ${m.x} ${m.y})" font-family="Craie" font-size="${m.taille || 120}" fill="${m.fort ? "var(--craie)" : encre}">${[...m.texte].map((l) => `<tspan>${l}</tspan>`).join("")}</text>`).join("");
  // Le bord d'une craie n'est jamais lisse : le même grain sur tous les traits, posé 1 fois, il ne tremble pas.
  const o = piece(c, "devant", `<svg xmlns="${NS}" width="1080" height="1920" viewBox="0 0 1080 1920" style="overflow:visible;filter:drop-shadow(0 3px 7px #0007)"><filter id="${id}" filterUnits="userSpaceOnUse" x="-300" y="-300" width="${(c.large || 1080) + 600}" height="2520"><feTurbulence type="fractalNoise" baseFrequency=".045" numOctaves="2" seed="${n}"/><feDisplacementMap in="SourceGraphic" scale="9" xChannelSelector="R" yChannelSelector="G"/></filter><g transform="rotate(${tourne} 540 1500)"><g filter="url(#${id})">${T()}</g>${M}<g filter="url(#${id})">${T(1)}</g></g></svg>`, "left:0;top:0", "", de, a, { d: 0.01, dy: 0, flou: 0, taille: 1, sortie: 0.1, sy: 0 }, (t, e) => {
    e.querySelectorAll("g[data-i]").forEach((g) => { const z = traits[g.dataset.i], k = doux(part(t, z.a, z.d || 0.35)), p = g.querySelector(".t"), f = g.querySelector(".plein"); g.style.opacity = t < z.a || t >= (z.fin ?? 1e9) ? 0 : 1; p.style.strokeDashoffset = 1 - k; if (f) f.style.opacity = (z.fond ? 1 : 0.24) * part(t, z.a + (z.d || 0.35) * 0.7, 0.2); });
    e.querySelectorAll("text").forEach((x, i) => { const m = mots[i], L = m.texte.length, v = Math.min(0.045, (m.d || 0.22) / L); x.style.opacity = t < m.a || t >= (m.fin ?? 1e9) ? 0 : 1; [...x.children].forEach((s, j) => (s.style.opacity = t >= m.a + j * v ? 1 : 0)); });
  });
  o.el.querySelectorAll("text").forEach((x, i) => { const w = x.getComputedTextLength(), m = bord - mots[i].x; if (w > m) x.setAttribute("font-size", ((mots[i].taille || 120) * m) / w); });
  return o;
}
// Des bâtons comptés par 5, le 5e en travers. Renvoie des traits pour craie(). a : l'instant du 1er, pas : le temps entre 2.
export const batons = ({ a, x, y, h = 120, groupes = 1, pas = 0.035, ecart = 34, large = 190, ...z }) => Array.from({ length: groupes * 5 }, (_, i) => { const g = Math.floor(i / 5), k = i % 5, X = x + g * large, j = ((i * 37) % 9) - 4; return { a: a + i * pas, d: 0.09, p: k < 4 ? `M${X + k * ecart + j},${y + j} L${X + k * ecart - j * 0.7},${y + h - j}` : `M${X - 24},${y + h * 0.76 + j} L${X + 3 * ecart + 26},${y + h * 0.2 - j}`, ...z }; });

// 2 réponses de chaque côté de sa tête, là dès l'image 0. Celle dont il parle grossit et prend la couleur, l'autre s'efface un peu.
// etats : [[instant, numéro de celle dont il parle, ou -1]]
export function choix(c, { de = 0, a, items, etats, y = 330, taille = 46 }) {
  const on = (t, i) => suivre([[0, 0], ...etats.map(([s, k]) => [s - 0.06, k === i ? 1 : 0])], t, 0.3, pose), autre = (t, i) => suivre([[0, 0], ...etats.map(([s, k]) => [s - 0.06, k >= 0 && k !== i ? 1 : 0])], t, 0.3, pose);
  return items.map((q, i) => piece(c, "devant", `<span style="display:inline-block;font-size:${taille}px;font-weight:800;letter-spacing:-.045em;line-height:1;padding:.32em .5em .36em;border-radius:.26em;white-space:nowrap;box-shadow:0 10px 26px -8px #0008">${q.texte}</span>`, `left:${q.x - 300}px;width:600px;top:${y - taille}px;text-align:center`, "", de - 0.1, a, { d: 0.01, dy: 0, flou: 0, taille: 1, sortie: 0.15 }, (t, e) => { const p = on(t, i), r = autre(t, i), s = e.firstChild; s.style.transform = `scale(${1 + 0.2 * p - 0.16 * r}) rotate(${mel(q.r ?? 0, 0, p)}deg)`; s.style.background = `color-mix(in srgb,var(--craie) ${Math.round(100 * p)}%,#fff)`; s.style.color = `color-mix(in srgb,#fff ${Math.round(100 * p)}%,#101113)`; s.style.opacity = 1 - 0.28 * r; }));
}

// Les tout premiers mots, 2 fois plus gros que les sous-titres, puis ils laissent la place (réf 6242 : « Six business, »).
// blocs : [{ a, mots: [{ debut, texte }], coupe }]   coupe : le numéro du mot qui passe à la ligne.
export const annonce = (c, { a, blocs, y = 1050, taille = 138 }) => blocs.map((b, k) => piece(c, "devant", b.mots.map((m, i) => (i === b.coupe ? "<br>" : "") + `<span style="display:inline-block;margin:0 .1em">${m.texte}</span>`).join(""), `top:${y}px;font-size:${taille}px;font-weight:700;letter-spacing:-.062em;line-height:.93;color:#fff`, "centre", b.a - 0.01, blocs[k + 1] ? blocs[k + 1].a - 0.01 : a, { d: 0.01, dy: 0, flou: 0, taille: 1, sortie: 0.01, sy: 0 }, (t, e) => e.querySelectorAll("span").forEach((s, i) => { const m = b.mots[i], p = pose(part(t, m.debut - AVANCE, 0.18)), l = 1 - part(t, m.debut + 0.12, 0.3); s.style.opacity = p; s.style.filter = p < 0.98 ? `blur(${(1 - p) * 8}px)` : "none"; s.style.transform = `translateY(${(1 - p) * 16}px)`; s.style.textShadow = `0 4px 26px #0007${i === b.mots.length - 1 ? `,0 0 ${34 * l}px rgba(255,255,255,${0.75 * l})` : ""}`; })));
