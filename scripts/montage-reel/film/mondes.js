// Les mondes en 3D du reel, tous modélisés ici : la maison, le mur, les touches, le bouton, la montée.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
export { THREE };
export const borne = (x) => Math.min(1, Math.max(0, x)), mix = (a, b, k) => a + (b - a) * k;
export const doux = (x) => { x = borne(x); return x * x * x * (x * (x * 6 - 15) + 10) }, sort = (x) => 1 - (1 - borne(x)) ** 4, fonce = (x) => borne(x) ** 3;
export const e = (t, a, b, f = doux) => f((t - a) / (b - a));
export const hasard = (n = 1) => () => { n = (n * 16807) % 2147483647; return n / 2147483647 };
export const ressort = (x) => x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.exp(-6.5 * x) * Math.cos(11 * x) * (1 - x * x);
const rebond = (x) => { x = borne(x); const n = 7.5625, d = 2.75; return x < 1 / d ? n * x * x : x < 2 / d ? n * (x -= 1.5 / d) * x + .75 : x < 2.5 / d ? n * (x -= 2.25 / d) * x + .9375 : n * (x -= 2.625 / d) * x + .984375 };

export const C = { creme: "#FFE9E0", rose: "#FF3F81", pale: "#F9A8BF", moyen: "#E0628C", bord: "#8A1A45", nuit: "#2A0A1C", bois: "#D98E5F", or: "#FFB74A", metal: "#D9D2D4", biscuit: "#E2A65A" };
const M = {}; const mat = (c, o = {}) => { const k = c + JSON.stringify(o); return M[k] ??= new THREE.MeshStandardMaterial({ color: c, roughness: .55, metalness: .02, ...o }) };
const metal = () => mat(C.metal, { metalness: .9, roughness: .25 });
const mesh = (g, m, x = 0, y = 0, z = 0) => { const q = new THREE.Mesh(g, m); q.position.set(x, y, z); q.castShadow = q.receiveShadow = true; return q };
const B = (w, h, d, m, x, y, z, r = .05) => mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), m, x, y, z);
const cyl = (a, b, h, m, x, y, z, n = 40) => mesh(new THREE.CylinderGeometry(a, b, h, n), m, x, y, z);
const G = (...q) => { const g = new THREE.Group(); if (q.length) g.add(...q); return g };
const toile = (w, h, f) => { const c = document.createElement("canvas"); c.width = w; c.height = h; f(c.getContext("2d")); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t };

export function moteur(W, H) {
  const rendu = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  rendu.setPixelRatio(1); rendu.setSize(W, H); rendu.toneMapping = THREE.NeutralToneMapping; rendu.shadowMap.enabled = true; rendu.shadowMap.type = THREE.PCFSoftShadowMap;
  const env = new THREE.PMREMGenerator(rendu).fromScene(new RoomEnvironment(), .03).texture;
  const camera = new THREE.PerspectiveCamera(30, W / H, .1, 300);
  const viser = ({ az, el, d, x = 0, y = 0, z = 0, r = 0, fov = 30 }) => { const a = az * Math.PI / 180, b = el * Math.PI / 180; camera.fov = fov; camera.updateProjectionMatrix(); camera.position.set(x + d * Math.cos(b) * Math.sin(a), y + d * Math.sin(b), z + d * Math.cos(b) * Math.cos(a)); camera.up.set(0, 1, 0); camera.lookAt(x, y, z); camera.rotateZ(r * Math.PI / 180) };
  const monde = (l = 8) => { const s = new THREE.Scene(); s.environment = env; s.environmentIntensity = .5; const sol = new THREE.DirectionalLight("#fff0e4", 2.8); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.radius = 6; Object.assign(sol.shadow.camera, { left: -l, right: l, top: l, bottom: -l, far: 70 }); sol.shadow.bias = -.0005; sol.shadow.normalBias = .03; s.add(sol, sol.target); return { s, sol } };
  return { rendu, camera, viser, monde, image: (s) => rendu.render(s, camera) };
}
export const vue = (a, b, k) => Object.fromEntries(Object.keys(a).map((c) => [c, mix(a[c], b[c] ?? a[c], k)]));
/** Caméra par étapes { t, ...vue, f } ; entre 2 étapes elle file, puis dérive doucement (v). */
export const camera = (K) => (t) => { let i = K.findIndex((k) => k.t > t); if (i < 0) i = K.length; if (!i) return K[0]; const a = K[i - 1], b = K[i], u = t - a.t, A = { ...a, az: a.az + (a.vaz ?? 0) * u, d: a.d + (a.vd ?? 0) * u, y: a.y + (a.vy ?? 0) * u }; if (!b) return A; const f = b.f ?? .28; return u > b.t - a.t - f ? vue(A, b, doux((t - b.t + f) / f)) : A };

function reveil() {
  const face = mesh(new THREE.CircleGeometry(.52, 48), new THREE.MeshStandardMaterial({ roughness: .5, map: toile(256, 256, (x) => { x.fillStyle = "#fff"; x.fillRect(0, 0, 256, 256); x.fillStyle = C.bord; for (let i = 0; i < 12; i++) { x.save(); x.translate(128, 128); x.rotate(i * Math.PI / 6); x.fillRect(-5, -114, 10, i % 3 ? 14 : 32); x.restore() } }) }), 0, .82, .176);
  const f = cyl(.62, .62, .34, mat(C.rose, { roughness: .25 }), 0, .82, 0); f.rotation.x = Math.PI / 2;
  const aig = (l, w) => { const g = new THREE.BoxGeometry(w, l, .03); g.translate(0, l / 2 - .04, 0); return mesh(g, mat(C.bord), 0, .82, .2) }, g = G(f, face); g.grande = aig(.42, .05); g.petite = aig(.28, .07); g.add(g.grande, g.petite); g.cloches = [];
  for (const s of [1, -1]) { const b = mesh(new THREE.SphereGeometry(.25, 28, 14, 0, 7, 0, Math.PI / 2), mat(C.or, { metalness: .7, roughness: .25 }), .4 * s, 1.36, 0); b.rotation.z = -.62 * s; const p = cyl(.06, .05, .34, mat(C.creme), .38 * s, .18, 0); p.rotation.z = .5 * s; g.add(b, p); g.cloches.push(b) }
  g.marteau = G(cyl(.03, .03, .3, metal(), 0, .15, 0), mesh(new THREE.SphereGeometry(.09, 16, 12), metal(), 0, .32, 0)); g.marteau.position.set(0, 1.4, 0); g.add(g.marteau); return g;
}
const tour = (p, m) => mesh(new THREE.LatheGeometry(p.map((q) => new THREE.Vector2(...q)), 56), m);
function bol() {
  const g = G(tour([[.02, 0], [.3, 0], [.34, .07], [.56, .3], [.7, .66], [.66, .68], [.52, .34], [.02, .16]], mat(C.creme, { side: 2, roughness: .3 })), cyl(.62, .58, .05, mat("#fffaf5"), 0, .56, 0)), r = hasard(8);
  for (let i = 0; i < 30; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * .5, t = mesh(new THREE.TorusGeometry(.085, .04, 10, 18), mat(i % 3 ? C.or : C.rose), Math.cos(a) * d, .62 + r() * .08, Math.sin(a) * d); t.rotation.set(1.2 + r(), r() * 2, 0); g.add(t) }
  const c = cyl(.035, .035, 1, metal(), .5, .98, -.05); c.rotation.z = -.62; g.add(c); return g;
}
export function petitBeurre(m = mat(C.biscuit, { roughness: .8 })) {
  const s = new THREE.Shape(), n = 9, d = 1, p = d / n, pt = []; for (let c = 0; c < 4; c++) for (let i = 0; i < n * 6; i++) { const u = i / 6 * p - d / 2, v = d / 2 + Math.abs(Math.sin(i / 6 * Math.PI)) * .045 - .02, a = c * Math.PI / 2; pt.push([u * Math.cos(a) + v * Math.sin(a), -u * Math.sin(a) + v * Math.cos(a)]) }
  pt.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y));
  const g = new THREE.ExtrudeGeometry(s, { depth: .15, bevelEnabled: true, bevelSize: .02, bevelThickness: .03, bevelSegments: 3 }); g.rotateX(-Math.PI / 2); g.translate(0, .03, 0);
  const im = new THREE.InstancedMesh(new THREE.CylinderGeometry(.022, .022, .01, 10), mat("#9A6126"), 25), o = new THREE.Object3D(); for (let i = 0; i < 25; i++) { o.position.set((i % 5 - 2) * .17, .213, (Math.floor(i / 5) - 2) * .17); o.updateMatrix(); im.setMatrixAt(i, o.matrix) } return G(mesh(g, m), im);
}
function machine() {
  const a = mat(C.creme), n = mat("#3A1426"), g = G(B(1.3, .1, 1.3, a, 0, .05, .1), B(.12, 2.3, .12, a, -.5, 1.2, -.3), B(.12, 2.3, .12, a, .5, 1.2, -.3), B(1.2, .14, .14, a, 0, 2.32, -.3), B(.14, .14, .9, a, 0, 2.32, .1), B(.55, .13, .5, mat(C.rose), 0, .64, .42), B(.12, .52, .12, a, 0, .34, .42), B(.7, .14, .14, mat(C.rose), 0, .95, .15));
  for (let i = 0; i < 9; i++) g.add(B(.76, .12, .26, n, 0, .2 + i * .14, -.3, .03)); g.add(cyl(.014, .014, .6, n, 0, 2, .5, 8)); const b = cyl(.04, .04, 1.3, metal(), 0, 1.72, .5, 16); b.rotation.z = Math.PI / 2; g.add(b);
  for (const s of [1, -1]) { const q = cyl(.05, .05, .3, n, .72 * s, 1.68, .5, 16); q.rotation.z = Math.PI / 2 - .5 * s; g.add(q) } return g;
}
function haltere(k = 1) {
  const b = cyl(.075, .075, .7, metal(), 0, 0, 0, 20); b.rotation.z = Math.PI / 2; const g = G(b);
  for (const s of [1, -1]) { const h = cyl(.3, .3, .3, mat("#3A1426", { roughness: .4 }), .42 * s, 0, 0, 6); h.rotation.z = Math.PI / 2; const r = cyl(.23, .23, .31, mat(C.rose), .425 * s, 0, 0, 6); r.rotation.z = Math.PI / 2; g.add(h, r) } g.scale.setScalar(k); return g;
}
function toileAraignee() {
  const p = [], n = 9, c = [0, 0], R = (i, k) => { const a = i / n * Math.PI * 2 + .2; return [c[0] + Math.cos(a) * k * (.75 + .2 * Math.sin(i * 5)), c[1] + Math.sin(a) * k * (.7 + .15 * Math.cos(i * 3))] };
  for (let i = 0; i < n; i++) { p.push(0, 0, 0, ...R(i, 1), 0); for (let k = 1; k < 7; k++) { const a = R(i, k / 7), b = R(i + 1, k / 7), m = [(a[0] + b[0]) / 2 * .9, (a[1] + b[1]) / 2 * .9]; p.push(...a, 0, ...m, 0, ...m, 0, ...b, 0) } }
  return new THREE.LineSegments(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(p, 3)), new THREE.LineBasicMaterial({ color: "#fff", transparent: true, opacity: .85 }));
}

/** La maison en coupe : sa vie sur 3 étages. Chambre en haut, cuisine au milieu, salle en bas. */
export function maison({ monde, viser, image }) {
  const { s, sol } = monde(8), E = 3.3, L = 5.2, P = 3.2, mur = [mat("#F3799F", { side: 2 }), mat("#FF9F8A", { side: 2 }), mat("#C93D72", { side: 2 })], etages = [];
  const etage = (n, m) => { const g = G(B(L + .3, .18, P + .2, mat(C.creme), 0, -.09, 0, .04), B(L, E, .12, m, 0, E / 2 - .05, -P / 2, .02), B(.12, E, P, m, -L / 2, E / 2 - .05, 0, .02), B(.12, E, P, m, L / 2, E / 2 - .05, 0, .02)); g.y = n * E; s.add(g); etages.push(g); return g };
  const salle = etage(0, mur[2]), cuis = etage(1, mur[1]), cham = etage(2, mur[0]);
  // Salle.
  const ma = machine(); ma.position.set(-1.25, 0, -.5); const web = toileAraignee(); web.position.set(-1.25, 1.55, .22); const fil = new THREE.Mesh(new THREE.BoxGeometry(.012, 1, .012), new THREE.MeshBasicMaterial({ color: "#fff" })), ar = G(mesh(new THREE.SphereGeometry(.12, 20, 14), mat(C.nuit)), mesh(new THREE.SphereGeometry(.075, 16, 12), mat(C.nuit), 0, -.14, .03)); for (let i = 0; i < 8; i++) { const q = cyl(.012, .012, .3, mat(C.nuit), (i % 2 ? 1 : -1) * .16, .07 - Math.floor(i / 2) * .06, 0, 6); q.rotation.z = (i % 2 ? 1 : -1) * (1 + Math.floor(i / 2) * .25); ar.add(q) }
  const rack = G(B(1.7, .08, .5, mat(C.creme), 0, 1.25, 0), B(1.7, .08, .5, mat(C.creme), 0, .6, 0), B(.08, 1.4, .5, mat(C.creme), -.85, .7, 0), B(.08, 1.4, .5, mat(C.creme), .85, .7, 0)); rack.position.set(1.4, 0, -1.1); for (let i = 0; i < 4; i++) { const h = haltere(.55); h.rotation.y = Math.PI / 2; h.position.set(-.6 + i * .4, .8, 0); rack.add(h) }
  const ha = haltere(.95); const tapis = B(1.9, .05, 1.1, mat(C.moyen), 1.3, .03, .75); salle.add(ma, web, fil, ar, rack, ha, tapis);
  // Cuisine.
  const table = G(cyl(1.02, 1.02, .1, mat(C.bois), 0, 1.02, 0, 56), cyl(.09, .13, 1, mat(C.creme), 0, .5, 0), cyl(.5, .55, .06, mat(C.creme), 0, .04, 0)); table.position.set(-.9, 0, .25);
  const bo = bol(); bo.position.set(-.9, 1.07, .25); bo.scale.setScalar(.8); const assiette = tour([[.01, .03], [.45, .03], [.52, .06], [.74, .13], [.75, .1], [.5, 0], [.01, 0]], mat("#fff", { roughness: .2, side: 2 })); assiette.position.set(-.9, 1.07, .25); const fourch = B(.05, .03, .7, metal(), -1.8, 1.09, .3, .01), miettes = G(); { const r = hasard(4); for (let i = 0; i < 7; i++) miettes.add(mesh(new THREE.IcosahedronGeometry(.015 + r() * .025), mat(C.biscuit), -.9 + (r() - .5) * .7, 1.12, .25 + (r() - .5) * .6)) }
  const frigo = G(B(1.25, 2.5, .1, mat(C.creme), 0, 1.3, -.5), B(.1, 2.5, 1, mat(C.creme), -.6, 1.3, 0), B(.1, 2.5, 1, mat(C.creme), .6, 1.3, 0), B(1.25, .1, 1, mat(C.creme), 0, 2.5, 0), B(1.25, .1, 1, mat(C.creme), 0, .1, 0)); const dedans = new THREE.MeshStandardMaterial({ color: "#fff", emissive: "#FFD890", emissiveIntensity: 1.1 }); frigo.add(mesh(new THREE.PlaneGeometry(1.1, 2.3), dedans, 0, 1.3, -.44)); { const r = hasard(9); for (let k = 0; k < 4; k++) { frigo.add(B(1.1, .03, .75, mat("#fff"), 0, .55 + k * .52, -.05, .01)); for (let i = 0; i < 4; i++) { const h = .16 + r() * .2, x = -.4 + i * .27, y = .57 + k * .52 + h / 2, m = mat([C.rose, C.or, C.bord, C.pale, C.biscuit][Math.floor(r() * 5)]); frigo.add(i % 2 ? cyl(.08, .08, h, m, x, y, .05, 20) : B(.18, h, .2, m, x, y, .05)) } } }
  const porte = G(B(1.25, 2.5, .12, mat(C.creme), .62, 0, 0), B(.06, .7, .08, metal(), 1.1, .1, .1)); porte.position.set(-.62, 1.3, .55); frigo.add(porte); frigo.position.set(1.65, 0, -.9); const lueur = new THREE.PointLight("#FFD080", 0, 6, 1.4); lueur.position.set(1.65, 1.6, .3);
  const horloge = G(); { const f = cyl(.5, .5, .1, mat(C.rose), 0, 0, 0); f.rotation.x = Math.PI / 2; const q = mesh(new THREE.CircleGeometry(.43, 48), new THREE.MeshStandardMaterial({ map: toile(256, 256, (x) => { x.fillStyle = "#fff"; x.fillRect(0, 0, 256, 256); x.fillStyle = C.bord; for (let i = 0; i < 12; i++) { x.save(); x.translate(128, 128); x.rotate(i * Math.PI / 6); x.fillRect(-5, -118, 10, i % 3 ? 14 : 30); x.restore() } }) }), 0, 0, .056); const a = (l, w) => { const g = new THREE.BoxGeometry(w, l, .02); g.translate(0, l / 2 - .03, 0); return mesh(g, mat(C.bord), 0, 0, .08) }; horloge.g = a(.36, .035); horloge.p = a(.24, .05); horloge.add(f, q, horloge.g, horloge.p) } horloge.position.set(-.9, 2.45, -1.5);
  const biscuits = Array.from({ length: 3 }, () => { const b = petitBeurre(); b.scale.setScalar(.52); return b }), yaourt = bol(); yaourt.scale.setScalar(.62); { const r = hasard(3); for (let i = 0; i < 9; i++) { const a = r() * 6.28; yaourt.add(mesh(new THREE.SphereGeometry(.12, 16, 12), mat(i % 2 ? C.rose : C.bord, { roughness: .3 }), Math.cos(a) * .35 * r(), .74, Math.sin(a) * .35 * r())) } }
  cuis.add(table, bo, assiette, fourch, miettes, frigo, lueur, horloge, ...biscuits, yaourt);
  // Chambre.
  const lit = G(B(2.6, .35, 1.7, mat(C.bois), 0, .3, 0), B(2.5, .32, 1.6, mat("#fff"), 0, .6, 0, .14), B(1.7, .3, 1.75, mat(C.rose, { roughness: .8 }), .45, .72, 0, .14), B(.6, .24, 1.2, mat("#fff"), -.95, .84, 0, .11), B(.14, 1.3, 1.75, mat(C.bois), -1.32, .65, 0)); lit.position.set(1.05, 0, -.6);
  const chevet = G(B(.95, .8, .8, mat(C.bois), 0, .4, 0), B(.8, .28, .04, mat(C.creme), 0, .5, .41), mesh(new THREE.SphereGeometry(.04, 12, 10), metal(), 0, .5, .46)); chevet.position.set(-1.35, 0, .1); const rv = reveil(); rv.position.set(-1.35, .8, .15); rv.scale.setScalar(.72); const lampe = G(cyl(.05, .05, 2, metal(), 0, 1, 0), cyl(.26, .3, .06, metal(), 0, .03, 0), cyl(.24, .42, .5, new THREE.MeshStandardMaterial({ color: "#FFE2B8", emissive: "#FFB050", emissiveIntensity: 1, side: 2 }), 0, 2.1, 0)); lampe.position.set(-2.15, 0, -1); const lum = new THREE.PointLight("#FFB765", 0, 7, 1.4); lum.position.set(-2, 2, -.5);
  const vitre = new THREE.MeshBasicMaterial({ color: "#FFE3C9", toneMapped: false }), fen = G(B(1.4, 1.4, .12, mat("#fff"), 0, 0, 0), mesh(new THREE.PlaneGeometry(1.2, 1.2), vitre, 0, 0, .07), B(.06, 1.2, .1, mat("#fff"), 0, 0, .06), B(1.2, .06, .1, mat("#fff"), 0, 0, .06)); fen.position.set(.9, 2.15, -1.5); cham.add(lit, chevet, rv, lampe, lum, fen);
  const toit = mesh(new THREE.ExtrudeGeometry(new THREE.Shape([[-3, 0], [3, 0], [0, 1.7]].map((p) => new THREE.Vector2(...p))), { depth: 3.5, bevelEnabled: true, bevelSize: .06, bevelThickness: .06 }), mat(C.bord, { roughness: .7 }), 0, 0, -1.75); toit.y = 3 * E; s.add(toit); etages.push(toit);
  const herbe = cyl(7, 7, .4, mat("#D8487B"), 0, -.4, 0, 80); s.add(herbe); const torche = new THREE.SpotLight("#FFE7C2", 0, 40, .13, .45, 0); torche.position.set(2, 8, 16); s.add(torche, torche.target);
  const CAM = camera([{ t: 2.2, az: -28, el: 14, d: 35, x: 0, y: 7.6, z: 0, r: -3, vaz: 12, vd: -2 }, { t: 3.8, az: 14, el: 6, d: 5.6, x: -1.35, y: 2 * E + 1.8, z: .15, r: 4, vaz: -9 }, { t: 4.58, az: -12, el: 26, d: 6.4, x: -.9, y: E + 1.7, z: .25, r: -4, vaz: 12 }, { t: 5.3, az: -10, el: 5, d: 8.3, x: 1.55, y: E + 1.75, z: -.6, r: 3, vaz: -8, vd: -1.4 }, { t: 5.88, az: 18, el: 6, d: 8.6, x: -1.25, y: 1.75, z: -.2, r: -3, vaz: -14, vd: -1 }, { t: 7.0, az: -16, el: 16, d: 7.6, x: 1.35, y: 1.25, z: .1, r: 4, vaz: 10, vd: -.8 },
    { t: 10.2, az: 26, el: 8, d: 42, x: 0, y: 9.7, z: 0, r: 2, vaz: -11, vd: -4, f: .02 }, { t: 21.7, az: -10, el: 7, d: 35, x: 0, y: 7.4, z: 0, r: 2, vaz: 8, vd: -2, f: .02 }, { t: 22.95, az: -14, el: 30, d: 7, x: -.9, y: E + 1.55, z: .25, r: -3, vaz: 8, f: .34 }, { t: 24.05, az: 4, el: 4, d: 6, x: -.9, y: E + 2.25, z: -1, r: 0, vd: -1, f: .26 }, { t: 24.42, az: -16, el: 34, d: 6.6, x: -.85, y: E + 1.62, z: .25, r: -4, vaz: 14, vd: -.6, f: .24 }]);
  return (t) => {
    const nuitT = t > 10 && t < 12, noir = t > 21 && t < 24.4, jour = !nuitT && !noir;
    etages.forEach((g, i) => { const k = t < 10 ? (t - 2.18 - i * .17) / .42 : 1; g.visible = k > 0; g.position.y = g.y + (1 - rebond(k)) * 9 });
    herbe.visible = true; sol.position.set(-6, 14, 12); sol.target.position.set(0, 5, 0); sol.intensity = jour ? 2.6 : noir ? .05 : .35; sol.color.set(jour ? "#fff0e4" : "#8FA0FF"); s.environmentIntensity = jour ? .5 : noir ? .035 : .12;
    vitre.color.set(jour ? "#FFE3C9" : "#1B1440");
    const lampeOn = nuitT ? 1 - borne((t - 10.95) / .06) : jour ? .5 : 0; lum.intensity = lampeOn * 14; lampe.children[2].material.emissiveIntensity = lampeOn * 1.4;
    const cui = nuitT ? 1 - borne((t - 10.62) / .06) : 0; const ouvert = t > 5.05 && t < 6 ? e(t, 5.12, 5.5, sort) : nuitT ? .9 * cui : 0; porte.rotation.y = -ouvert * 2; lueur.intensity = ouvert * 16; dedans.emissiveIntensity = .2 + ouvert * 1.2;
    const son = t > 3.7 && t < 4.5 ? 1 : 0; rv.rotation.z = Math.sin(t * 75) * .05 * son; rv.position.y = .8 + Math.abs(Math.sin(t * 38)) * .05 * son; rv.marteau.rotation.z = Math.sin(t * 90) * .7 * son; rv.grande.rotation.z = -t * 9; rv.petite.rotation.z = -t * .75;
    bo.visible = t < 12; bo.position.y = 1.07 + (t > 4.4 && t < 5 ? Math.max(0, 1 - e(t, 4.45, 4.72, fonce)) * .6 : 0); assiette.visible = fourch.visible = miettes.visible = t > 20;
    horloge.g.rotation.z = t > 22 ? mix(9 * 6.2832, 0, e(t, 23.1, 24.02)) : -1.2; horloge.p.rotation.z = t > 22 ? mix(4.6, 0, e(t, 23.1, 24.02)) : -.8;
    biscuits.forEach((b, i) => { const k = (t - 24.44 - i * .09) / .36; b.visible = k > 0; b.position.set(-1.12 + i * .1, 1.17 + i * .1 + (1 - rebond(k)) * 3, .3 - i * .05); b.rotation.set(0, i * .5 + (1 - borne(k)) * 3, 0) }); { const k = (t - 24.72) / .4; yaourt.visible = k > 0; yaourt.position.set(-.42, 1.1 + (1 - rebond(k)) * 3, .5) }
    ar.position.set(-.75, 2.9 - 1.15 * e(t, 6.15, 6.7, sort) + Math.sin(t * 5) * .03, .5); fil.position.set(-.75, (ar.position.y + 3.2) / 2, .5); fil.scale.y = 3.2 - ar.position.y; web.material.opacity = .9 * e(t, 6.0, 6.4);
    const chute = (t - 7.62) / .24, u = t - 7.86; ha.position.set(1.3, chute < 1 ? mix(1.6, .3, fonce(chute) ** .67) : .3 + Math.abs(Math.sin(u * 11)) * .32 * Math.exp(-u * 6), mix(-.6, .75, borne(chute))); if (t < 7.62) ha.position.set(1.3, 1.6 + Math.sin(t * 60) * .012 * e(t, 7.1, 7.6), mix(-1.1, -.62, e(t, 7.05, 7.6))); ha.rotation.set(borne(chute) * 1.5, .4 + borne(u * 2) * .5, u > 0 ? Math.sin(u * 20) * .25 * Math.exp(-u * 6) : borne(chute) * .3);
    if (noir) { const k = t - 21.7; torche.intensity = 15 * (t < 24.36 ? 1 : 0); const p = [[0, 1.8, 1.4], [.38, -1.5, 8.2], [.75, 1.6, 4.9], [1.2, -.9, E + 1.1], [2.1, -.9, E + 1.1], [2.35, -.9, E + 2.45]]; let i = p.findIndex((q) => q[0] > k); if (i < 1) i = p.length - 1; const a = p[i - 1], b = p[i], z = doux((k - a[0]) / (b[0] - a[0])); torche.target.position.set(mix(a[1], b[1], z), mix(a[2], b[2], z), 0); torche.angle = t > 22.8 ? .1 : .085; torche.position.set(1, 7, 15) } else torche.intensity = 0;
    const c = CAM(t), ch = u > 0 && u < .6 ? Math.exp(-u * 8) * .12 : 0; viser({ ...c, x: c.x + Math.sin(t * 91) * ch, y: c.y + Math.cos(t * 107) * ch }); image(s);
  };
}

/** Un mur, une feuille, une punaise : le plan qui tombe, puis qui tient ; puis qui change. */
export function mur({ monde, viser, image }) {
  const { s, sol } = monde(5), fond = mesh(new THREE.PlaneGeometry(40, 40), mat("#F27BA0", { roughness: .9 })), lw = 3.6, lh = 4.3; s.add(fond);
  const g = new THREE.PlaneGeometry(lw, lh, 24, 28), base = g.attributes.position.array.slice(), feuille = mesh(g, new THREE.MeshStandardMaterial({ side: 2, roughness: .9, map: toile(900, 1075, (x) => { x.fillStyle = "#FFF6F0"; x.fillRect(0, 0, 900, 1075); x.strokeStyle = "#F2C9CF"; x.lineWidth = 3; for (let i = 0; i <= 7; i++) { x.beginPath(); x.moveTo(60 + i * 111.4, 150); x.lineTo(60 + i * 111.4, 1015); x.stroke() } x.fillStyle = C.bord; x.font = "800 62px Sans"; x.textAlign = "center"; "LMMJVSD".split("").forEach((l, i) => x.fillText(l, 116 + i * 111.4, 118)) }) })), F = G(feuille); s.add(F);
  const J = [[0, 0, 2, C.rose], [0, 3, 1, C.pale], [1, 1, 1, C.pale], [1, 3, 2, C.or], [2, 0, 2, C.rose], [3, 2, 1, C.pale], [3, 4, 1, C.or], [4, 0, 1, C.pale], [4, 2, 2, C.rose], [5, 1, 1, C.or], [6, 3, 1, C.pale]], N = [[1, 1, 2], [0, 1, 1], [1, 4, 1], [0, 3, 2], [3, 0, 2], [2, 0, 1], [3, 3, 1], [4, 1, 1], [5, 2, 2], [4, 3, 1], [6, 1, 1]], pas = .4456, X = (i) => -lw / 2 + .24 + pas * (i + .5), Y = (j, h) => lh / 2 - .75 - (j + h / 2) * .66;
  const blocs = J.map(([i, j, h, c]) => { const b = B(pas * .84, h * .66 - .08, .1, mat(c, { roughness: .4 }), X(i), Y(j, h), .06, .05); F.add(b); return b }), bis = petitBeurre(); bis.rotation.x = Math.PI / 2; bis.scale.setScalar(.44); F.add(bis);
  const pun = G(cyl(.2, .15, .14, mat(C.bord, { roughness: .2 }), 0, .42, 0), cyl(.1, .1, .26, mat(C.bord, { roughness: .2 }), 0, .24, 0), cyl(.22, .22, .06, mat(C.bord, { roughness: .2 }), 0, .1, 0), cyl(.018, .004, .3, metal(), 0, -.05, 0)); pun.rotation.x = Math.PI / 2; s.add(pun);
  const lampe = new THREE.SpotLight("#FFC98A", 0, 30, .42, .8, 0); lampe.position.set(3, 5, 9); s.add(lampe, lampe.target);
  const ond = new THREE.Mesh(new THREE.RingGeometry(.9, 1, 64), new THREE.MeshBasicMaterial({ color: "#fff", transparent: true })); ond.position.set(0, 2, .03); s.add(ond);
  return (t) => {
    const nuit = t < 20; sol.position.set(-4, 7, 9); sol.intensity = nuit ? .5 : 2.7; s.environmentIntensity = nuit ? .18 : .5; lampe.intensity = nuit ? 4.2 : 0; fond.material.color.set(nuit ? "#7A2348" : "#F27BA0");
    const arr = e(t, 11.1, 11.5, sort), chute = nuit ? e(t, 11.9, 12.3, fonce) : 0, ti = 12.34, u = t - ti, tenu = nuit ? u > 0 : true, k = tenu ? ressort(u / .5) : 0, a = g.attributes.position, pli = (x, y) => { const v = (lh / 2 - y) / lh; return tenu ? v * v * .12 * (1 + Math.sin(t * 3) * .4) : chute * (.9 * (1 - v) + Math.sin(x * 2 + t * 14) * .14) };
    F.position.set(0, nuit ? (1 - arr) * 7 - (tenu ? (1 - Math.min(1, k * 1.2)) * .9 : chute * 1.6) : 0, .05); F.rotation.z = nuit ? (tenu ? .22 * (1 - k) + Math.sin(u * 9) * .03 * Math.exp(-u * 3) : chute * .35) : Math.sin(t * 2) * .006;
    for (let i = 0; i < a.count; i++) a.setZ(i, pli(base[i * 3], base[i * 3 + 1])); a.needsUpdate = true; g.computeVertexNormals();
    F.rotation.x = tenu ? 0 : chute * .28; blocs.forEach((b, i) => { const q = nuit ? 0 : ressort((t - 30.42 - i * .035) / .55), [x0, y0, h0] = J[i], [x1, y1, h1] = N[i], saut = nuit ? 0 : Math.sin(borne((t - 30.42 - i * .035) / .4) * Math.PI); b.position.set(mix(X(x0), X(x1), q), mix(Y(y0, h0), Y(y1, h1), q), .06 + saut * .5); b.position.z += pli(b.position.x, b.position.y); b.scale.y = mix(1, (h1 * .66 - .08) / (h0 * .66 - .08), q); b.rotation.z = saut * .2 * (i % 2 ? 1 : -1); if (!nuit) b.position.z += (1 - sort((t - 29.1 - i * .03) / .3)) * 3 });
    { const q = (t - 30.75) / .4; bis.visible = !nuit && q > 0; bis.position.set(X(2), Y(2, 1), .1 + (1 - sort(q)) * 4); bis.rotation.z = (1 - sort(q)) * 3 }
    const pk = nuit ? e(t, ti - .16, ti, fonce) : 1; pun.visible = pk > 0; pun.position.set(0, 1.93, mix(6, .16, pk)); ond.visible = nuit && u > 0 && u < .45; ond.scale.setScalar(.2 + sort(u / .45) * 1.8); ond.material.opacity = 1 - borne(u / .45);
    const ch = nuit && u > 0 ? Math.exp(-u * 9) * .09 : 0; viser(nuit ? { az: mix(-20, 8, e(t, 11.1, 13.4)), el: 3, d: mix(14.5, 11.8, e(t, 11.9, 12.5)), x: Math.sin(t * 90) * ch, y: 1.32 + Math.cos(t * 80) * ch, z: 0, r: mix(-4, 2, e(t, 11.4, 12.6)) } : { az: mix(24, -16, e(t, 29, 31.4, (x) => x)), el: 4, d: mix(14, 11.6, e(t, 29, 31.4, (x) => x)), x: 0, y: 1.15, z: 0, r: mix(3, -2, e(t, 29, 31.3)) }); image(s);
  };
}

function morceaux(l, h, m) {
  const Q = new THREE.Group(), r = hasard(21), [nx, ny, nz] = [4, 3, 4], P = [], id = (i, j, k) => P[(i * (ny + 1) + j) * (nz + 1) + k];
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) for (let k = 0; k <= nz; k++) P.push([(i / nx - .5 + (i % nx ? (r() - .5) * .16 : 0)) * l, (j / ny - .5 + (j % ny ? (r() - .5) * .2 : 0)) * h, (k / nz - .5 + (k % nz ? (r() - .5) * .16 : 0)) * l]);
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) for (let k = 0; k < nz; k++) {
    const S = [id(i, j, k), id(i + 1, j, k), id(i + 1, j + 1, k), id(i, j + 1, k), id(i, j, k + 1), id(i + 1, j, k + 1), id(i + 1, j + 1, k + 1), id(i, j + 1, k + 1)], c = [0, 1, 2].map((a) => S.reduce((n, q) => n + q[a], 0) / 8), pos = [];
    for (const f of [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [3, 7, 6, 2], [0, 4, 7, 3], [1, 2, 6, 5]]) for (const q of [0, 1, 2, 0, 2, 3]) pos.push(...S[f[q]].map((v, a) => v - c[a]));
    const g = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); const o = mesh(g, m, ...c); o.c = c; o.v = [c[0] * 4 + (r() - .5) * 1.5, 2.6 + r() * 4, c[2] * 4 + (r() - .5) * 1.5]; o.w = [(r() - .5) * 14, (r() - .5) * 14, (r() - .5) * 14]; Q.add(o);
  }
  Q.bouger = (u) => Q.children.forEach((o) => { o.position.set(o.c[0] + o.v[0] * u, o.c[1] + o.v[1] * u - 6 * u * u, o.c[2] + o.v[2] * u); o.rotation.set(o.w[0] * u, o.w[1] * u, o.w[2] * u) }); return Q;
}
/** Ses 7 jours en touches de clavier. */
export function touches({ monde, viser, image }) {
  const { s, sol } = monde(6), pas = 1.32, X = (i) => (i - 3) * pas, noms = ["LUN", "MAR", "MER", "JEU", "VEN", "SAM", "DIM"], socle = B(pas * 7 + .5, .5, 2.1, mat(C.nuit, { roughness: .35 }), 0, -.3, 0, .15), sols = mesh(new THREE.PlaneGeometry(80, 80), mat("#F27BA0", { roughness: .8 }), 0, -.56, 0); sols.rotation.x = -Math.PI / 2; s.add(sols, socle);
  const ge = new RoundedBoxGeometry(1.16, .72, 1.3, 5, .14); { const p = ge.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 - .14 * borne((p.getY(i) + .1) / .5); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k) } ge.computeVertexNormals() }
  const T = noms.map((n, i) => { const m = new THREE.MeshStandardMaterial({ color: C.creme, roughness: .38, emissive: C.rose, emissiveIntensity: 0 }), o = mesh(ge, m), l = new THREE.Mesh(new THREE.PlaneGeometry(.82, .82), new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false, map: toile(256, 256, (x) => { x.fillStyle = "#fff"; x.font = "900 118px Sans"; x.textAlign = "center"; x.textBaseline = "middle"; x.letterSpacing = "-6px"; x.fillText(n, 125, 132) }) })); l.rotation.x = -Math.PI / 2; l.position.y = .365; const g = G(o); g.add(l); g.m = m; g.l = l.material; g.position.x = X(i); s.add(g); return g });
  const glow = T.map((_, i) => { const p = new THREE.PointLight(C.rose, 0, 3.4, 1.2); p.position.set(X(i), .1, .95); s.add(p); return p }), cas = morceaux(1.1, .72, mat(C.creme, { flatShading: true, side: 2 })); cas.position.x = X(2); s.add(cas); const bis = petitBeurre(); bis.scale.set(1.05, 2.4, 1.2); s.add(bis);
  const CAM = camera([{ t: 17.5, az: -34, el: 38, d: 13.5, x: X(0) + .7, y: .5, z: 0, r: -8, vaz: 10, vd: -1.6 }, { t: 18.85, az: 20, el: 30, d: 12, x: X(1) + .6, y: .6, z: 0, r: 5, vaz: -6, f: .45 }, { t: 19.95, az: -14, el: 42, d: 9.6, x: X(2), y: .55, z: 0, r: -5, vaz: 6, vd: -2, f: .4 }, { t: 27.4, az: 24, el: 40, d: 9.4, x: X(3) - .4, y: .55, z: 0, r: 6, vaz: -8, f: .02 }, { t: 28.75, az: -26, el: 32, d: 15.5, x: X(4), y: .5, z: 0, r: -5, vaz: -5, f: .85 }]);
  return (t) => {
    const A = t < 24, tps = A ? [18.1, 18.55, 20.42] : [0, 0, 0, 27.62, 28.08, 28.36, 28.62], u = t - 20.42; sol.position.set(-6, 10, 6); s.environmentIntensity = .45;
    T.forEach((g, i) => { const a = tps[i], on = a !== undefined && t > a && !(A && i === 2), p = a === undefined ? 0 : a === 0 ? 1 : Math.sin(borne((t - a + .07) / .2) * Math.PI) * .7 + e(t, a, a + .15) * .3, k = on ? 1 : 0, f = on && a ? Math.exp(-(t - a) * 6) : 0; g.position.y = .32 - p * .3; g.m.color.set(on ? C.rose : C.creme); g.m.emissiveIntensity = k * (.12 + f * 1.4); g.l.color.set(on ? "#fff" : C.bord); glow[i].intensity = k * 3 + f * 14; g.visible = !(i === 2 && (!A || u > 0)); g.position.x = X(i) + (A && i === 2 && t > 20.1 ? Math.sin(t * 95) * .035 * e(t, 20.1, 20.4) : 0) });
    cas.visible = A && u > 0; if (cas.visible) { cas.position.y = .32; cas.bouger(u) } bis.visible = !A; bis.position.set(X(2), .0, 0);
    const ch = A && u > 0 ? Math.exp(-u * 7) * .16 : 0, c = CAM(t); viser({ ...c, x: c.x + Math.sin(t * 91) * ch, y: c.y + Math.cos(t * 77) * ch }); image(s);
  };
}
/** Le gros bouton : à elle de jouer. */
export function bouton({ monde, viser, image }) {
  const { s, sol } = monde(5), m = new THREE.MeshPhysicalMaterial({ color: C.rose, roughness: .18, clearcoat: 1, emissive: C.rose, emissiveIntensity: .1 }), fond = mesh(new THREE.PlaneGeometry(60, 60), mat(C.nuit, { roughness: .6 })); fond.rotation.x = -Math.PI / 2; const an = tour([[1.62, 0], [2.15, 0], [2.2, .12], [2.1, .42], [1.95, .5], [1.7, .5], [1.62, .42]], metal()), haut = tour([[0, -.1], [1.58, -.1], [1.57, .6], [1.5, .78], [1.35, .88], [1.05, .94], [0, .96]], m), f = new THREE.Shape([[-.36, -.56], [.62, 0], [-.36, .56]].map((p) => new THREE.Vector2(...p))), fl = mesh(new THREE.ExtrudeGeometry(f, { depth: .08, bevelEnabled: true, bevelSize: .09, bevelThickness: .03, bevelSegments: 4 }), new THREE.MeshStandardMaterial({ color: "#fff", emissive: "#fff", emissiveIntensity: .35 }), 0, .93, 0); fl.rotation.x = -Math.PI / 2; const B2 = G(haut, fl), lum = new THREE.PointLight(C.rose, 0, 12, 1); lum.position.y = 1.2; s.add(fond, an, B2, lum);
  const on = [0, 1, 2].map(() => { const r = new THREE.Mesh(new THREE.RingGeometry(.94, 1, 90), new THREE.MeshBasicMaterial({ color: C.rose, transparent: true, side: 2 })); r.rotation.x = -Math.PI / 2; r.position.y = .02; s.add(r); return r });
  return (t) => { const a = 17.36, u = t - a, p = Math.sin(borne((u + .1) / .24) * Math.PI); sol.position.set(-5, 9, 4); sol.intensity = 1.6; s.environmentIntensity = .4; B2.position.y = -.42 * p; m.emissiveIntensity = .12 + (u > 0 ? 1.2 * Math.exp(-u * 3) : .1 * Math.sin(t * 12)); lum.intensity = u > 0 ? 40 * Math.exp(-u * 3) : 3; on.forEach((r, i) => { const v = (u - i * .09) / .6; r.visible = v > 0 && v < 1; r.scale.setScalar(2 + sort(v) * 9); r.material.opacity = 1 - borne(v) }); viser({ az: mix(-60, 0, e(t, 16.5, 17.3)), el: mix(62, 40, e(t, 16.5, 17.3)), d: mix(17, 11.5, e(t, 16.5, 17.36)) + (u > 0 ? Math.sin(u * 40) * .2 * Math.exp(-u * 7) : 0), x: 0, y: 1.0, z: 0, r: mix(-14, 0, e(t, 16.5, 17.3)) }); image(s) };
}
/** 26 semaines, 6 mois : le relief monte et se colore. */
export function montee({ monde, viser, image }) {
  const { s, sol } = monde(13), NS = 26, NX = 11, g = new RoundedBoxGeometry(.94, 1, .94, 3, .09); g.translate(0, .5, 0); const im = new THREE.InstancedMesh(g, mat("#fff", { roughness: .45 }), NS * NX), o = new THREE.Object3D(), r = hasard(7), c = new THREE.Color(), a = new THREE.Color("#FFE4DB"), b = new THREE.Color("#FF7FA6"), d = new THREE.Color("#FF2E75"); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; s.add(im); s.fog = new THREE.Fog("#FFB9A8", 22, 60);
  const alea = Array.from({ length: NS * NX }, () => r()), hf = (z, x) => .5 + (z / (NS - 1)) ** 1.5 * 9 * Math.exp(-(((x - 5) / 4.2) ** 2)) + alea[z * NX + x] * (.5 + z * .05);
  return (t) => {
    const u = t - 35.2; for (let z = 0; z < NS; z++) for (let x = 0; x < NX; x++) { const i = z * NX + x, k = ressort((u - .15 - z * .085 - alea[i] * .15) / .6), h = Math.max(.12, .25 + hf(z, x) * k + Math.sin(t * 3 + x + z) * .04); o.position.set((x - 5), 0, -z); o.scale.set(1, h, 1); o.updateMatrix(); im.setMatrixAt(i, o.matrix); const q = borne((z / NS) * 1.05 + (alea[i] - .5) * .3) * borne(k); c.copy(a).lerp(b, borne(q * 2)); if (q > .5) c.lerp(d, (q - .5) * 2); im.setColorAt(i, c) } im.instanceMatrix.needsUpdate = im.instanceColor.needsUpdate = true;
    const k = t < 39 ? e(t, 35.2, 38.3) : 1, z = -k * 21; sol.position.set(-9, 14 + k * 6, z + 9); sol.target.position.set(0, 0, z - 3); sol.intensity = 3; s.environmentIntensity = .5;
    viser(t < 39 ? { az: mix(34, -22, k), el: mix(24, 20, k), d: mix(12, 19, k), x: 0, y: mix(1, 5.5, k), z: z - 1, r: mix(6, -3, k) } : { az: mix(-24, 10, e(t, 39.9, 41.6, sort)), el: mix(8, 15, e(t, 39.9, 41.6)), d: mix(24, 29, e(t, 39.9, 41.6, sort)), x: 0, y: 8.2, z: -23, r: mix(-4, 0, e(t, 39.9, 41.2)) }); image(s);
  };
}
