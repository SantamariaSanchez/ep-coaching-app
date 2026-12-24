import { THREE, RoundedBoxGeometry, W, H, n2, borne, mix, doux, sort, fonce, ressort, hasard, camera, moteur3d, mot3d, poser, culbute, ecrit, trait } from "./piece.js";
const $ = (q) => document.getElementById(q);
const ROSE = "#FF2E78", BORD = "#7E0F3C", ENCRE = "#3A0A1E";
// [arrivée, x, y, zoom, durée du trajet]
const cam = camera([[0, 662, 760, 1.3], [1.3, 540, 640, 1, .34], [2.3, 470, 830, 1.2, .3], [3.24, 470, 960, 1.42, .26], [3.72, 700, 700, 1.34, .26], [5.02, 540, 560, 1.0, .3], [5.94, 540, 660, 1.0, .26], [6.36, 620, 700, 1.24, .22], [7.08, 540, 620, 1, .26], [8.3, 460, 760, 1.6, .24], [8.86, 540, 560, 1, .28], [9.5, 480, 900, 1.3, .26], [10.4, 540, 600, 1, .3], [11.3, 480, 900, 1.25, .28], [12.12, 540, 640, 1, .24]]);
// Couleur du mur, multipliée : [de, à, couleur, force, éclairage sur lui]
const MUR = [[1.1, 2.18, "#FF5C95", 0], [4.96, 5.86, "#1B1650", .52], [8.84, 9.5, "#FF2E78", 0], [10.3, 11.22, "#2A0B3D", .5], [12.1, 13.4, "#FF5C95", 0]];
const ECLATS = [[1.1, .4], [5.86, .5], [8.84, .4], [12.13, .35]];
let m, q, contour;
const mm = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .45, ...o });
const ob = (g, mat, x = 0, y = 0, z = 0) => { const k = new THREE.Mesh(g, mat); k.position.set(x, y, z); k.castShadow = k.receiveShadow = true; return k };
const bloc = (w, h, d, c, x, y, z, r = 8, o) => ob(new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2.02, h / 2.02, d / 2.02)), mm(c, o), x, y, z);
const cyl = (r, h, c, x, y, z, o) => { const k = ob(new THREE.CylinderGeometry(r, r, h, 56), mm(c, o), x, y, z); k.rotation.x = Math.PI / 2; return k };
function reveil() {
  const g = new THREE.Group(), corps = cyl(140, 74, ROSE, 0, 0, 0), t = new THREE.Mesh(new THREE.TorusGeometry(134, 13, 20, 60), mm("#FFD9E4", { metalness: .3, roughness: .2 })); t.position.z = 38; t.castShadow = true; g.add(corps, t, cyl(122, 6, "#FFF6EF", 0, 0, 38));
  for (let i = 0; i < 12; i++) { const a = i / 12 * 6.2832, k = bloc(i % 3 ? 6 : 11, i % 3 ? 16 : 26, 5, BORD, Math.sin(a) * 100, Math.cos(a) * 100, 43, 2); k.rotation.z = -a; g.add(k) }
  const h = new THREE.Group(), mi = new THREE.Group(); h.add(bloc(13, 62, 7, BORD, 0, 27, 49, 5)); mi.add(bloc(9, 90, 7, ROSE, 0, 40, 55, 4)); g.add(h, mi, cyl(12, 16, BORD, 0, 0, 54));
  for (const s of [-1, 1]) { const c = ob(new THREE.SphereGeometry(52, 32, 20, 0, 6.3, 0, 1.6), mm("#FFB74A", { metalness: .5, roughness: .22 }), s * 88, 132, 0); c.rotation.z = -s * .6; const p = bloc(22, 62, 22, BORD, s * 88, -146, 0, 10); p.rotation.z = s * .5; g.add(c, p) } g.userData = { h, mi }; return g;
}
function assiette() {
  const g = new THREE.Group(); g.add(ob(new THREE.LatheGeometry([[0, 0], [95, 0], [110, 6], [168, 26], [172, 32], [160, 32], [106, 15], [92, 10], [0, 10]].map(([x, y]) => new THREE.Vector2(x, y)), 72), mm("#FF7FA9", { roughness: .22 }), 0, 0, 0));
  g.children[0].material.side = THREE.DoubleSide; g.children[0].rotation.x = Math.PI / 2; const riz = new THREE.Group(); for (let i = 0; i < 150; i++) { const a = hasard(i) * 6.28, r = Math.sqrt(hasard(i + 99)) * 58, k = ob(new THREE.CapsuleGeometry(5, 13, 4, 8), mm("#FFF3DC"), -34 + Math.cos(a) * r * .8, 26 + Math.sin(a) * r * .8, 22 + (1 - r / 60) * 26); k.rotation.set(hasard(i + 3) * 3, hasard(i + 7) * 3, hasard(i + 5) * 3); riz.add(k) }
  for (let i = 0; i < 7; i++) { const a = i * .9 + .2, r = 34 + (i % 2) * 18, k = ob(new THREE.SphereGeometry(18 + hasard(i) * 6, 20, 14), mm(i % 3 ? "#5FA345" : "#F04B3A", { roughness: .3 }), 48 + Math.cos(a) * r * .75, 34 + Math.sin(a) * r, 26); riz.add(k) }
  const f = new THREE.Group(); for (let i = 0; i < 4; i++) { const k = bloc(96, 26, 20, i % 2 ? "#F58A6B" : "#FF9F80", 6, -48 - i * 6 + 9, 24 + i * 5, 10); k.rotation.z = -.12 + i * .05; f.add(k) } riz.add(f); riz.scale.setScalar(1.38); riz.position.set(-14, -6, -4); g.add(riz); return g;
}
window.preparer = async (mots, c) => {
  contour = c; await Promise.all(["900 100px Sans", "italic 100px Dm", "700 100px Main", "100px Bloc"].map((f) => document.fonts.load(f))); m = await moteur3d(); $("trois").append(m.el);
  const w = (x, px, o = {}) => mot3d(m, x, { px, couleur: ROSE, cote: BORD, ep: px * .28, ...o });
  q = { demain: w("DEMAIN", 212, { couleur: "#FFF4EC" }), machine: w("MACHINE", 178), lache: w("LÂCHÉ", 238), tout: w("TOUT", 318, { couleur: "#FFF4EC" }), savoir: w("SAVOIR", 208, { couleur: "#FFF4EC" }), qui: w("QUI", 330, { couleur: "#FFF4EC" }), tient: w("TIENT", 262, { couleur: "#FFF4EC" }) };
  q.reveil = { g: reveil() }; q.assiette = { g: assiette() }; for (const k of ["reveil", "assiette"]) m.s.add(q[k].g); return true;
};
function trois(t) {
  for (const k in q) q[k].g.visible = false; const nuit = MUR.find((x) => t >= x[0] && t < x[1] && x[3]); m.sol.intensity = nuit ? 1 : 2.6;
  const part = (z) => fonce((t - z) / .16);
  if (t > .98 && t < 2.32) { const o = part(2.14), c = culbute(t, .98); poser(q.demain, 540, 60 - o * 700, .62, c) }
  if (t > 3.5 && t < 4.42) { const k = ressort((t - 3.52) / .5), o = part(4.24), g = q.reveil.g, sonne = Math.exp(-Math.max(0, t - 3.8) * 3) * Math.sin(t * 90) * .12; g.visible = true; g.position.set(872 + (1 - k) * 420, -690 + o * -900, 60); g.rotation.set(.1, -.42 + (1 - k) * 2, sonne + o * 2); g.scale.setScalar(1.0); g.userData.mi.rotation.z = -t * 9; g.userData.h.rotation.z = -t * .75 - 2 }
  if (t > 4.24 && t < 5.06) { const k = ressort((t - 4.26) / .5), o = part(4.92), g = q.assiette.g; g.visible = true; g.position.set(872, -650 + (1 - k) * 900 - o * 900, 70); g.rotation.set(-.5 + (1 - k) * 3, -.3 + Math.sin(t * 2) * .12, t * .5); g.scale.setScalar(.95) }
  if (t > 5.8 && t < 7.0) { const f = doux((t - 6.26) / .3), o = part(6.86); poser(q.machine, 540, 60 - o * 700, .5, (i, n, u) => { const b = culbute(t, 5.8, { sens: 1, pas: .014, d: .34 })(i); return { ...b, x: b.x + f * (620 + i * 40), y: b.y + Math.sin(f * 9 + i) * 40 * (1 - f), rz: b.rz - f * .5 + Math.sin(t * 30 + i) * .05 * f, ry: b.ry + f * .8 } }) }
  if (t > 7.36 && t < 8.34) poser(q.lache, 540, 20, .3, (i) => { const b = culbute(t, 7.38, { pas: .02, d: .3 })(i), u = Math.max(0, t - 7.86 - [.05, 0, .1, .03, .13][i]); return { ...b, y: b.y - u * u * 5200, x: b.x + u * (i - 2) * 160, rz: b.rz + u * [2, -3, 1.6, -2.4, 3][i], rx: b.rx + u * 1.5 } });
  if (t > 8.84 && t < 9.52) { const o = part(9.38); poser(q.tout, 540, -170 - o * 600, 0, culbute(t, 8.88, { pas: .02, d: .3 })); poser(q.savoir, 540, 180 - o * 900, 0, culbute(t, 9.02, { pas: .016, d: .28, sens: 1 })) }
  if (t > 11.98 && t < 13.5) { const tomb = (a) => (i) => { const k = borne((t - a - i * .018) / .15), y = (1 - k * k) * 1100, v = Math.max(0, t - a - .15 - i * .018), r = Math.exp(-v * 11) * Math.sin(v * 38) * 26; return { y: y + Math.abs(r), rz: (1 - k) * (hasard(i) - .5) * 2, ry: Math.sin(t * 1.2 + i * .4) * .06 + .12, s: k > 0 ? 1 : 0 } }; poser(q.qui, 540, -160, 0, tomb(11.98)); poser(q.tient, 540, 165, 0, tomb(12.02)) }
}
/** Tout ce qui est écrit sur le mur, derrière lui. */
function mur(t) {
  let h = ecrit(t, { a: .08, z: 1.05, x: 700, y: 560, px: 104, st: "i", c: ROSE, txt: "Imagine", ombre: false, rot: -5 }) + ecrit(t, { a: .48, z: 1.05, x: 716, y: 674, px: 54, st: "s", c: ENCRE, txt: "on commence", mots: [.48, .56], ombre: false, rot: -5 }) + ecrit(t, { a: .88, z: 1.05, x: 708, y: 722, px: 74, st: "b", c: ENCRE, txt: "ensemble", ombre: false, rot: -5, css: "letter-spacing:-.075em;" });
  h += ecrit(t, { a: 3.6, z: 4.24, x: 712, y: 232, px: 54, c: ENCRE, txt: "Tes", ombre: false, rot: 4 }) + ecrit(t, { a: 3.76, z: 4.24, x: 698, y: 276, px: 96, st: "i", c: ROSE, txt: "horaires", ombre: false, rot: 4 });
  h += ecrit(t, { a: 4.24, z: 4.92, x: 716, y: 250, px: 54, c: ENCRE, txt: "ce que tu", mots: [4.24, 4.4, 4.48], ombre: false, rot: -4 }) + ecrit(t, { a: 4.56, z: 4.92, x: 704, y: 296, px: 100, st: "i", c: ROSE, txt: "manges", ombre: false, rot: -4 });
  if (t > 4.7 && t < 5.9) { const p = t - 5.5; h += ecrit(t, { a: 4.86, z: 5.78, x: 540, y: -250, px: 82, c: "#C9C3FF", txt: "quand t'es", mots: [4.86, 4.98], ancre: "mid" }) + ecrit(t, { a: 5.16, z: 5.78, x: 540, y: -150, px: 372, st: "i", c: "#FFF1DE", txt: "crevée", ancre: "mid", css: "text-shadow:0 0 60px rgba(255,214,170,.55);", lettre: (i) => { const g = doux((p - i * .02) / .34); return `translate:0 ${n2(g * (30 + i * 16))}px;rotate:${n2(g * [9, -7, 12, 6, 16, 22][i])}deg;` } }) }
  if (t > 10.2 && t < 11.24) { const v = t < 10.62 ? (hasard(Math.floor(t * 30)) > .42 ? 1 : .25) : 1, neon = (c) => `color:#fff;-webkit-text-stroke:0;opacity:${v};text-shadow:0 0 10px ${c},0 0 26px ${c},0 0 70px ${c},0 0 150px ${c};`; h += `<div style="opacity:${v}">` + ecrit(t, { a: 10.3, z: 11.16, x: 200, y: -250, px: 78, c: "#fff", txt: "ton", rot: -4, css: neon("#FFB74A") }) + ecrit(t, { a: 10.46, z: 11.16, x: 540, y: -210, px: 330, st: "i", txt: "mardi", ancre: "mid", rot: -4, css: neon("#FF2E78") }) + ecrit(t, { a: 10.82, z: 11.16, x: 800, y: 80, px: 250, st: "i", txt: "soir", ancre: "mid", rot: -4, css: neon("#FF2E78") }) + "</div>" }
  h += ecrit(t, { a: 6.96, z: 7.76, x: 540, y: -300, px: 78, c: ENCRE, txt: "les fois où t'as", mots: [6.96, 7.12, 7.3, 7.42], ancre: "mid", ombre: false }) + ecrit(t, { a: 5.76, z: 6.24, x: 90, y: -190, px: 84, c: ENCRE, txt: "la", ombre: false });
  return h;
}
/** Devant lui, sur le torse. */
function devant(t) {
  let h = ecrit(t, { a: 1.44, z: 2.16, x: 540, y: 1180, px: 74, txt: "Voilà ce", mots: [1.44, 1.7], ancre: "mid" }) + ecrit(t, { a: 1.84, z: 2.16, x: 540, y: 1252, px: 128, st: "b", txt: "qu'on fait", mots: [1.84, 1.98], ancre: "mid" });
  h += ecrit(t, { a: 2.24, z: 3.5, x: 470, y: 1190, px: 62, txt: "D'abord, tu me racontes".replace(",", ""), mots: [2.24, 2.54, 2.68, 2.8], ancre: "mid" }) + ecrit(t, { a: 3.1, z: 3.5, x: 470, y: 1236, px: 210, st: "i", c: "#fff", txt: "ta vie", mots: [3.1, 3.26], ancre: "mid" });
  h += ecrit(t, { a: 6.16, z: 6.9, x: 620, y: 1120, px: 76, txt: "que t'évites", mots: [6.16, 6.3], ancre: "mid" });
  h += ecrit(t, { a: 8.14, z: 8.78, x: 470, y: 1120, px: 48, txt: "et", ancre: "mid" }) + ecrit(t, { a: 8.3, z: 8.78, x: 470, y: 1154, px: 128, st: "i", txt: "pourquoi", ancre: "mid" }) + ecrit(t, { a: 8.7, z: 9.4, x: 540, y: 1190, px: 88, txt: "Je veux", mots: [8.7, 8.86], ancre: "mid" });
  h += ecrit(t, { a: 9.44, z: 10.24, x: 480, y: 1190, px: 58, txt: "parce que si", mots: [9.44, 9.5, 9.66], ancre: "mid" }) + ecrit(t, { a: 9.76, z: 10.24, x: 480, y: 1248, px: 98, st: "b", txt: "je connais pas", mots: [9.76, 9.9, 10.1], ancre: "mid" });
  h += ecrit(t, { a: 11.2, z: 12.0, x: 480, y: 1180, px: 58, txt: "je peux pas te faire", mots: [11.2, 11.28, 11.42, 11.52, 11.66], ancre: "mid" }) + ecrit(t, { a: 11.76, z: 12.0, x: 480, y: 1226, px: 176, st: "i", txt: "un plan", mots: [11.76, 11.84], ancre: "mid" });
  h += ecrit(t, { a: 12.54, z: 99, x: 540, y: 1230, px: 112, st: "h", txt: "le mardi soir", mots: [12.54, 12.64, 12.94], ancre: "mid" }) + trait(t, 13.0, 99, "M300 1352C420 1334 640 1332 790 1350", 9, "#FFD3E1", .22);
  return h;
}
const charger = async (im, src) => { if (im.dataset.s === src) return; im.dataset.s = src; im.src = src; await im.decode() };
window.seek = async (t) => {
  const i = Math.round(t * 30) + 1, num = String(i).padStart(4, "0"), c = { ...cam(t) }; await Promise.all([charger($("rush"), `../f/rush/${num}.jpg`), charger($("miroir"), `../f/rush/${num}.jpg`), charger($("cut"), `../f/cut/${num}.webp`)]);
  // Un choc quand « qui tient » se pose, et quand « lâché » tombe.
  for (const [a, f] of [[12.13, 22], [12.2, 16], [1.3, 8]]) if (t >= a) { const u = t - a; c.y += Math.sin(u * 62) * f * Math.exp(-u * 13) }
  const T = `translate(${n2(W / 2 - c.x * c.z)}px,${n2(H / 2 - c.y * c.z)}px) scale(${n2(c.z)})`; for (const k of ["c1", "mur", "c2", "dev"]) $(k).style.transform = T;
  const s = MUR.find((x) => t >= x[0] && t < x[1]); $("teinte").style.background = s ? s[2] : "transparent"; const lum = s?.[3] ? `brightness(${s[3]}) saturate(.8) hue-rotate(-8deg)` : ""; $("cut").style.filter = lum;
  trois(t); m.image(c); $("trois").style.filter = "";
  $("mur").innerHTML = mur(t); $("dev").innerHTML = devant(t); $("bas").style.opacity = 1;
  const pts = contour[i]; if (pts && t > 2.7 && t < 3.56) $("dev").innerHTML += trait(t, 2.72, 3.5, "M" + pts[0].join(" ") + pts.slice(1, -1).map((p, j) => `Q${p.join(" ")} ${(p[0] + pts[j + 2][0]) / 2} ${(p[1] + pts[j + 2][1]) / 2}`).join(""), 9, ROSE, .62);
  const fx = c.vx > 5 ? c.vx * .42 : 0, fy = c.vy > 5 ? c.vy * .42 : 0; $("gb").setAttribute("stdDeviation", `${n2(Math.min(60, fx))} ${n2(Math.min(60, fy))}`); $("image").style.filter = fx + fy > 1 ? "url(#file)" : "";
  $("eclat").style.opacity = n2(Math.max(0, ...ECLATS.map(([a, k]) => t >= a - .001 && t < a + .3 ? k * Math.exp(-(t - a) * 17) : 0))); $("grain").style.backgroundPosition = `${(i * 137) % 256}px ${(i * 71) % 256}px`;
};
