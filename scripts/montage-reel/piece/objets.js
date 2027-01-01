// Les objets en relief, à reprendre d’un reel à l’autre : le muscle (personnage), haltère, disque, pile de poids, presse, hack squat, siège, téléphone, pot, guide.
import { THREE, RoundedBoxGeometry, borne, mix } from "./piece.js";
export const ROSE = "#FF2E78", BORD = "#7E0F3C", ENCRE = "#3A0A1E", JAUNE = "#FFD41C", CREME = "#FFF4EC";
const mm = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .42, ...o });
const ob = (g, m, x = 0, y = 0, z = 0) => { const k = new THREE.Mesh(g, m); k.position.set(x, y, z); k.castShadow = k.receiveShadow = true; return k };
const B = (w, h, d, c, x = 0, y = 0, z = 0, r = 10, o) => ob(new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2.02, h / 2.02, d / 2.02)), typeof c === "string" ? mm(c, o) : c, x, y, z);
const S = (r, c, x = 0, y = 0, z = 0, o) => ob(new THREE.SphereGeometry(r, 40, 28), mm(c, o), x, y, z);
const Cyl = (r, h, c, x = 0, y = 0, z = 0, axe = "z", o) => { const k = ob(new THREE.CylinderGeometry(r, r, h, 48), typeof c === "string" ? mm(c, o) : c, x, y, z); if (axe === "z") k.rotation.x = Math.PI / 2; if (axe === "x") k.rotation.z = Math.PI / 2; return k };
const G = (...q) => { const g = new THREE.Group(); if (q.length) g.add(...q); return g };
const acier = { metalness: .75, roughness: .28 };
/** Un tube entre 2 points, qu'on peut retendre à chaque image. */
const tube = (r, c, o) => { const k = ob(new THREE.CylinderGeometry(r, r, 1, 20), mm(c, o)); k.userData.tendre = (a, b) => { const A = new THREE.Vector3(...a), V = new THREE.Vector3(...b).sub(A); k.position.copy(A).addScaledVector(V, .5); k.scale.set(1, Math.max(1, V.length()), 1); k.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), V.normalize()) }; return k };

export function muscle() {
  const chair = mm("#FF5C93", { roughness: .38 }), fonce = mm("#D92566"), corps = ob(new THREE.SphereGeometry(80, 56, 40), chair); corps.scale.set(1, .96, .88);
  const stries = [-1, 0, 1].map((i) => { const k = ob(new THREE.TorusGeometry(80.5, 2.6, 8, 60, 1.25), fonce); k.rotation.set(0, i * .42 + Math.PI / 2 + Math.PI, 0); k.rotation.order = "YXZ"; k.rotation.z = .95; k.scale.set(.89, .965, 1); k.castShadow = false; return k });
  const yeux = [-1, 1].map((s) => { const o = S(21, "#fff", s * 27, 16, 62, { roughness: .2 }), p = S(11.5, "#22060F", 0, 0, 14, { roughness: .1 }), l = S(3.6, "#fff", 4, 5, 10, { roughness: .1, emissive: "#fff", emissiveIntensity: .6 }); o.castShadow = p.castShadow = l.castShadow = false; p.add(l); o.add(p); o.userData.p = p; return o });
  const cils = [-1, 1].map((s) => { const k = B(34, 8, 8, "#7E0F3C", s * 27, 48, 70, 4); k.castShadow = false; return k });
  const bouche = ob(new THREE.TorusGeometry(13, 4, 10, 30, Math.PI), mm("#7E0F3C"), 0, -20, 72); bouche.rotation.z = Math.PI; bouche.castShadow = false;
  const bras = [-1, 1].map((s) => { const b = G(ob(new THREE.CapsuleGeometry(12, 30, 8, 16), chair, 0, -20, 0), S(17, "#FF5C93", 0, -44, 0)); b.position.set(s * 74, 4, 10); return b });
  const gouttes = [0, 1, 2].map(() => { const k = S(9, "#8FDCFF", 0, 0, 0, { roughness: .1 }); k.scale.y = 1.4; k.visible = false; return k });
  const ame = G(corps, ...stries.slice(0, 0), ...yeux, ...cils, bouche, ...bras), g = G(ame, ...gouttes); g.visible = false;
  /** sq : écrasé (0 à 1). lx, ly : regard. rouge : effort. triste : bouche et sourcils. bl, br : angle des bras. */
  g.userData.pose = ({ x = 0, y = 0, z = 60, s = 1, sq = 0, lx = 0, ly = 0, rx = 0, ry = 0, rz = 0, rouge = 0, triste = 0, bl = -.5, br = .5, t = 0, sueur = 0, plisse = 0 } = {}) => {
    g.visible = s > .01; g.position.set(x, -y, z); g.scale.setScalar(Math.max(.001, s)); g.rotation.set(rx, ry, rz); ame.scale.set(1 + sq * .55, 1 - sq * .55, 1 + sq * .3); ame.position.y = -sq * 42; chair.color.set("#FF5C93").lerp(new THREE.Color("#F01838"), rouge);
    const c = Math.sin(t * 1.9 + 1) > .985 ? .12 : 1 - plisse * .6; yeux.forEach((o) => { o.scale.set(1, c, 1); o.userData.p.position.set(lx * 9, ly * 9, 14) }); cils.forEach((k, i) => { k.rotation.z = (i ? -1 : 1) * (triste * .5 - rouge * .55) * 1; k.position.y = 46 + triste * 3 - rouge * 7 });
    bouche.rotation.z = triste > .5 || rouge > .5 ? 0 : Math.PI; bouche.position.y = triste > .5 || rouge > .5 ? -30 : -20; bras[0].rotation.z = bl; bras[1].rotation.z = br;
    gouttes.forEach((k, i) => { const u = (t * 1.7 + i / 3) % 1; k.visible = sueur > 0; k.position.set((i - 1) * 88 + (i - 1) * u * 40, 78 + Math.sin(u * 3) * 40 - u * 60 + (i === 1 ? 20 : 0), 40); k.scale.setScalar(sueur * (1 - u * .5)); k.scale.y *= 1.4 });
  };
  return g;
}
export function haltere() {
  const g = G(Cyl(17, 210, "#DFD6DA", 0, 0, 0, "x", acier)); for (const s of [-1, 1]) { const h = ob(new THREE.CylinderGeometry(82, 82, 92, 6), mm("#2B0E1C", { roughness: .5 }), s * 138, 0, 0); h.rotation.z = Math.PI / 2; const a = ob(new THREE.TorusGeometry(58, 7, 12, 6), mm(JAUNE), s * 185, 0, 0); a.rotation.y = Math.PI / 2; g.add(h, a) } return g;
}
export function disque(r = 120, c = "#2B0E1C") { const a = ob(new THREE.TorusGeometry(r * .74, r * .07, 14, 60), mm(JAUNE), 0, 0, r * .19); return G(Cyl(r, r * .34, c), a, Cyl(r * .2, r * .4, "#DFD6DA", 0, 0, 0, "z", acier)) }
/** Pile de poids. monter(n, h) : les n plaques du haut montent de h. */
export function pile(n = 9, w = 250) {
  const P = Array.from({ length: n }, (_, i) => { const k = G(B(w, 40, 92, i % 2 ? "#3A1428" : "#2B0E1C", 0, 0, 0, 9), B(48, 12, 6, JAUNE, 0, 0, 48, 4)); return k }), h = n * 45;
  const cadre = [-1, 1].map((s) => B(26, h + 420, 40, ROSE, s * (w / 2 + 34), (h + 420) / 2 - 40, -20, 10)), haut = B(w + 94, 34, 52, ROSE, 0, h + 380, -20, 12), bas = B(w + 120, 34, 110, ROSE, 0, -46, 0, 12), cable = tube(5, "#EFE4E8", acier), poulie = Cyl(34, 26, CREME, 0, h + 330, 0), goupille = Cyl(9, 90, JAUNE, w / 2 + 6, 0, 40, "x");
  const g = G(...P, ...cadre, haut, bas, cable, poulie, goupille); g.userData.monter = (q, d) => { P.forEach((p, i) => { p.position.y = i * 45 + (i >= n - q ? d : 0) }); goupille.position.y = (n - q) * 45 + d; cable.userData.tendre([0, (n - 1) * 45 + 20 + d, 0], [0, h + 330, 0]) }; g.userData.haut = (q, d) => (n - 1) * 45 + d; g.userData.monter(0, 0); return g;
}
/** Machine à chariot sur rail incliné. genre « presse » : assis en bas, les pieds poussent le chariot. « hack » : le dos sur le chariot, les pieds sur la plateforme. pousser(u) : 0 fléchi, 1 tendu. */
export function chariot(genre, perso) {
  const g = G(), presse = genre === "presse", A = Math.PI / 4, ux = Math.cos(A), uy = Math.sin(A), c1 = presse ? ROSE : JAUNE;
  g.add(B(620, 34, 150, c1, 0, -214, 0, 14)); for (const z of [-52, 52]) { const r = tube(13, "#EFE4E8", acier); r.userData.tendre([-150, -190, z], [250, 210, z]); g.add(r) } const mont = tube(17, c1); mont.userData.tendre([250, 210, 0], [265, -205, 0]); g.add(mont);
  const ch = G(), jambes = [-26, 26].map(() => tube(15, "#FF5C93")), pieds = [-26, 26].map((z) => B(54, 24, 34, "#fff", 0, 0, z, 10)); g.add(ch, ...jambes, ...pieds);
  if (presse) { const pl = B(26, 210, 170, "#FFE6D8", 0, 0, 0, 10); ch.add(pl); for (const z of [-104, 104]) { const d = disque(74); d.position.set(40, 34, z); ch.add(d) } const dos = B(34, 220, 130, "#2B0E1C", -232, -76, 0, 14); dos.rotation.z = .5; const as = B(150, 34, 130, "#2B0E1C", -146, -158, 0, 14); as.rotation.z = .12; g.add(dos, as) }
  else { const dos = B(34, 270, 130, "#2B0E1C", 0, 0, 0, 14); ch.add(dos); for (const z of [-46, 46]) ch.add(B(90, 32, 36, "#2B0E1C", -40, 118, z, 12)); for (const z of [-104, 104]) { const d = disque(74); d.position.set(40, -30, z); ch.add(d) } const pf = B(26, 190, 170, "#FFE6D8", -205, -150, 0, 10); pf.rotation.z = -.95; g.add(pf) }
  g.add(perso); g.userData = { pousser(u, o = {}) {
    if (presse) { const d = mix(150, 268, u), cx = -165 + ux * d, cy = -150 + uy * d; ch.position.set(cx + 20, cy + 20, 0); ch.rotation.z = A; perso.userData.pose({ x: -172, y: 92 - 0, z: 0, s: .82, ry: .55, rz: -.12, bl: -.2, br: .2, ...o }); jambes.forEach((j, i) => { const z = i ? 26 : -26; j.userData.tendre([-128, -112, z], [cx, cy, z]); pieds[i].position.set(cx, cy, z); pieds[i].rotation.z = A + 1.57 }) }
    else { const d = mix(150, 262, u), cx = -190 + ux * d, cy = -170 + uy * d; ch.position.set(cx + 56, cy + 44, 0); ch.rotation.z = A - 1.57 + 1.57 - .785 + .0; ch.rotation.z = -A; perso.userData.pose({ x: cx - 4, y: -(cy + 40), z: 0, s: .82, ry: -.45, rz: -.5, bl: -.9, br: .9, ...o }); jambes.forEach((j, i) => { const z = i ? 26 : -26; j.userData.tendre([cx - 30, cy - 10, z], [-190, -140, z]); pieds[i].position.set(-188, -138, z); pieds[i].rotation.z = .62 }) } } }; return g;
}
export function siege() {
  const g = G(), mat = B(44, 520, 44, "#EFE4E8", 0, 40, -30, 8, acier); g.add(mat, B(240, 36, 150, ROSE, 0, -220, 0, 14)); for (let i = 0; i < 8; i++) g.add(Cyl(8, 6, "#2B0E1C", 0, -140 + i * 52, -6)); const a = G(B(230, 52, 150, "#2B0E1C", 0, 0, 40, 22), B(200, 210, 44, "#2B0E1C", 0, 150, -6, 24), B(208, 12, 154, ROSE, 0, -28, 40, 6), S(24, JAUNE, 0, -44, 60)); g.add(a); g.userData.a = a; return g;
}
export function telephone() { const g = G(), c = mm("#2B0E1C", { roughness: .25 }); for (const [w, h, x, y] of [[30, 660, -185, 0], [30, 660, 185, 0], [400, 34, 0, 328], [400, 70, 0, -310]]) g.add(ob(new RoundedBoxGeometry(w, h, 36, 4, 14), c, x, y, 0)); const b = Cyl(25, 10, "#fff", 0, -310, 20); g.add(b); g.userData.b = b; return g }
export function pot() { const g = G(), t = ob(new THREE.CylinderGeometry(96, 70, 120, 48), mm("#D9743F", { roughness: .7 }), 0, -60, 0); g.add(t, ob(new THREE.CylinderGeometry(106, 106, 30, 48), mm("#E58751", { roughness: .7 }), 0, 6, 0), ob(new THREE.CylinderGeometry(92, 92, 6, 48), mm("#4A2716", { roughness: 1 }), 0, 20, 0)); g.userData.f = [-1, 1].map((s) => { const p = G(), f = ob(new THREE.SphereGeometry(1, 28, 18), mm("#5FAE4A"), s * 40, 0, 0); f.scale.set(46, 19, 9); p.add(f); p.userData.s = s; g.add(p); return p }); return g }
export function guide() {
  const g = G(), couv = (c) => { const p = G(B(300, 410, 16, c, 150, 0, 0, 7)); return p }, a = couv(ROSE), b = couv(ROSE), pages = [], dos = B(20, 410, 52, BORD, 0, 0, -4, 7); for (let i = 0; i < 7; i++) { const p = G(B(284, 392, 4, "#FFF9F1", 145, 0, 0, 2)); for (let j = 0; j < 6; j++) p.add(B(j ? 190 - (j % 3) * 34 : 120, j ? 9 : 18, 2, j ? "#EBCFD3" : ROSE, j ? 140 - (j % 3) * 17 : 105, 130 - j * 46, 3, 3)); p.position.z = 14 - i * 4; pages.push(p); g.add(p) }
  a.position.z = 24; b.position.z = -20; const m = ob(new THREE.SphereGeometry(52, 32, 20), mm("#FFB3CC"), 150, 20, 10); m.scale.z = .25; a.add(m, B(150, 16, 5, JAUNE, 150, -90, 10, 4), B(96, 16, 5, CREME, 150, -124, 10, 4)); g.add(a, b, dos); g.userData.ouvrir = (k) => { a.rotation.y = -k * 2.9; pages.forEach((p, i) => { p.rotation.y = -borne(k * 1.6 - i * .1) * (2.75 - i * .42) }) }; return g;
}
export function pansement() { const g = G(B(300, 96, 14, "#F3B58C", 0, 0, 0, 40), B(110, 96, 18, "#FFD9BE", 0, 0, 0, 8)); for (let i = 0; i < 12; i++) g.add(Cyl(5, 4, "#D98F62", (i % 4 - 1.5) * 24, (Math.floor(i / 4) - 1) * 26, 9)); return g }
export function boule() { return G(S(105, JAUNE, 0, 0, 0, { roughness: .3 })) }
