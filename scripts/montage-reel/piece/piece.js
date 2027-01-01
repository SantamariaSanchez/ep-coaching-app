// La pièce : la personne filmée, son mur, et des mots posés dedans. Une caméra virtuelle voyage de mot en mot.
// Repère : les pixels du rush (1080x1920), le mur continue au-dessus (y négatif). Rien d'écrit ici ne dépend d'un reel.
import * as THREE from "three";
import bloc from "./polices/bloc.json";
import { Font } from "three/examples/jsm/loaders/FontLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
export { THREE, RoundedBoxGeometry };
export const W = 1080, H = 1920, n2 = (x) => +x.toFixed(3);
export const borne = (x) => Math.min(1, Math.max(0, x)), mix = (a, b, k) => a + (b - a) * k;
export const doux = (x) => { x = borne(x); return x < .5 ? 16 * x ** 5 : 1 - (-2 * x + 2) ** 5 / 2 }, sort = (x) => 1 - (1 - borne(x)) ** 4, fonce = (x) => borne(x) ** 3;
export const ressort = (x) => x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.exp(-6.5 * x) * Math.cos(11 * x) * (1 - x * x);
export const hasard = (n) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x) };

/** Caméra : étapes [instant d'arrivée, x, y, zoom, durée du trajet]. Entre deux étapes elle avance doucement. */
export function camera(etapes) {
  const brut = (t) => { let c = { x: etapes[0][1], y: etapes[0][2], z: etapes[0][3] }; for (const [a, x, y, z, d = .3] of etapes) { const k = doux((t - a + d) / d); c = { x: mix(c.x, x, k), y: mix(c.y, y, k), z: mix(c.z, z, k) } } const der = etapes.filter((q) => q[0] <= t).at(-1) ?? etapes[0]; c.z *= 1 + .022 * Math.min(2.5, Math.max(0, t - der[0])); return c };
  const tenir = (c) => { const z = Math.max(1, c.z), w = W / 2 / z, h = H / 2 / z; return { z, x: Math.min(W - w, Math.max(w, c.x)), y: Math.min(H - h, Math.max(-690 + h, c.y)) } };
  return (t) => { const c = tenir(brut(t)), p = tenir(brut(t - 1 / 60)), s = tenir(brut(t + 1 / 60)); return { ...c, vx: Math.abs((s.x - p.x) * c.z), vy: Math.abs((s.y - p.y) * c.z) + Math.abs(s.z - p.z) * 260 } };
}
export async function moteur3d() {
  const r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); r.setPixelRatio(1); r.setSize(W, H); r.toneMapping = THREE.NeutralToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  const s = new THREE.Scene(); s.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), .03).texture; s.environmentIntensity = .55;
  const sol = new THREE.DirectionalLight("#fff4e8", 2.6); sol.position.set(100, 900, 1300); sol.target.position.set(560, -500, 0); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.radius = 9; Object.assign(sol.shadow.camera, { left: -1300, right: 1300, top: 1500, bottom: -1500, near: 10, far: 4500 }); sol.shadow.bias = -.0008; sol.shadow.normalBias = 2; s.add(sol, sol.target);
  const mur = new THREE.Mesh(new THREE.PlaneGeometry(4000, 5000), new THREE.ShadowMaterial({ color: "#3a1420", opacity: .34 })); mur.position.set(540, -700, -95); mur.receiveShadow = true; s.add(mur);
  const cam = new THREE.PerspectiveCamera(34, W / H, 10, 9000), dist = H / 2 / Math.tan(17 * Math.PI / 180);
  const police = new Font(bloc);
  return { s, sol, el: r.domElement, police, mur, image: (c) => { cam.position.set(c.x, -c.y, dist / c.z); cam.updateProjectionMatrix(); r.render(s, cam) } };
}
/** Mot en relief, une pièce par lettre. `place` règle la position de chaque lettre à chaque image. */
export function mot3d(m, texte, { px, couleur, cote, ep = 60, serre = .93, rug = .34 }) {
  const g = new THREE.Group(), face = new THREE.MeshStandardMaterial({ color: couleur, roughness: rug }), bord = new THREE.MeshStandardMaterial({ color: cote, roughness: .5 }); let x = 0; const L = [];
  for (const c of texte) { if (c === " ") { x += px * .3; continue }
    const f = new THREE.ExtrudeGeometry(m.police.generateShapes(c, px), { depth: ep, bevelEnabled: true, bevelThickness: px * .018, bevelSize: px * .012, bevelSegments: 3, curveSegments: 10 }); f.computeBoundingBox(); const b = f.boundingBox, l = b.max.x - b.min.x, haut = "ÂÉÈÊÀ".includes(c) ? 0 : 0;
    f.translate(-(b.min.x + l / 2), -px * .36 + haut, -ep / 2); const q = new THREE.Mesh(f, [face, bord]), piv = new THREE.Group(); q.castShadow = q.receiveShadow = true; piv.add(q); piv.userData = { x: x + l / 2 }; x += l + px * (1 - serre); L.push(piv); g.add(piv) }
  const larg = x - px * (1 - serre); L.forEach((p) => p.userData.x -= larg / 2); g.visible = false; m.s.add(g); return { g, L, larg, face, bord };
}
/** Pose un mot : centre, arc (en radians de bout en bout), et ce que `faire(i, n)` ajoute à chaque lettre. */
export function poser(q, cx, cy, arc, faire) {
  q.g.visible = true; const R = arc ? q.larg / arc : 0;
  q.L.forEach((p, i) => { const u = p.userData.x, a = arc ? u / R : 0, o = faire?.(i, q.L.length, u) ?? {}; p.position.set(cx + (arc ? Math.sin(a) * R : u) + (o.x ?? 0), -cy - (arc ? (1 - Math.cos(a)) * R : 0) + (o.y ?? 0), (o.z ?? 0)); p.rotation.set(o.rx ?? 0, o.ry ?? 0, (o.rz ?? 0) - a); p.scale.setScalar(Math.max(.001, o.s ?? 1)) });
}
/** Lettres qui arrivent en culbute, comme jetées dans la pièce. */
export const culbute = (t, a, { pas = .022, d = .42, sens = -1, force = 1 } = {}) => (i) => { const k = sort((t - a - i * pas) / d), r = 1 - k; return { x: sens * r * 620 * force, y: -r * 420 * (i % 2 ? 1 : -.5) * force, z: r * 700, rx: r * (2.2 + hasard(i) * 2), ry: -r * (2.6 + hasard(i + 9)) * sens + Math.sin(t * 1.1 + i * .5) * .05 + .1, rz: r * (hasard(i + 4) - .5) * 4, s: borne((t - a - i * pas) / .06) } };

/** Texte à plat, posé dans la pièce. Les lettres montent une à une avec un léger flou. */
const F = { s: "font-weight:640;letter-spacing:-.04em", b: "font-weight:900;letter-spacing:-.06em", i: "font-family:Dm;font-style:italic;letter-spacing:-.035em", h: "font-family:Main;font-weight:700", k: "font-family:Bloc;letter-spacing:-.05em" };
export function ecrit(t, { a, z = 99, x, y, px, st = "s", c = "#fff", rot = 0, txt, mots, ancre = "left", ombre = true, css = "", lettre }) {
  if (t < a - .1 || t > z) return ""; const q = fonce((t - z + .1) / .1);
  let k = 0; const h = txt.split(" ").map((w, j) => { const d = mots?.[j] ?? a; return `<span style="display:inline-block">${[...w].map((l, i) => { const u = t - d + .07 - i * .012, p = sort(u / .22), o = lettre?.(k++, u) ?? ""; return `<span style="display:inline-block;opacity:${n2(borne(u / .07))};transform:translateY(${n2((1 - p) * .55)}em) rotate(${n2((1 - p) * 10)}deg);filter:blur(${n2((1 - p) * .1)}em);${o}">${l}</span>` }).join("")}</span>` }).join(`<span style="display:inline-block;width:${st === "i" ? .2 : .24}em"></span>`);
  return `<div class="m" style="left:${x}px;top:${y}px;transform:translateX(${ancre === "left" ? 0 : ancre === "mid" ? -50 : -100}%) rotate(${rot}deg) translateY(${n2(-q * 30)}px);transform-origin:0 50%;font-size:${px}px;line-height:1;${F[st]};color:${c};opacity:${n2(1 - q)};${ombre ? "text-shadow:0 .04em .16em rgba(40,5,20,.45);" : ""}${css}">${h}</div>`;
}
/** Trait de feutre tremblé, qui se dessine. */
export const trait = (t, a, z, d, w, c, dur = .35) => t < a || t > z ? "" : `<svg width="1080" height="1920" style="position:absolute;left:0;top:0;overflow:visible"><g transform="translate(${n2(hasard(Math.floor(t * 12)) * 5)} ${n2(hasard(Math.floor(t * 12) + 5) * 5)})"><path d="${d}" pathLength="1" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="1" stroke-dashoffset="${n2(1 - doux((t - a) / dur))}"/></g></svg>`;
