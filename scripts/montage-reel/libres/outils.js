// Boîte à outils des scènes libres : mouvements, texte géant, studio 3D, objet qui éclate.
// Tout dépend de l'instant demandé, jamais d'une horloge : la même image à chaque rendu.
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
export { THREE };

export const borne = (x) => Math.min(1, Math.max(0, x));
export const doux = (x) => { x = borne(x); return x * x * x * (x * (x * 6 - 15) + 10) };
export const sort = (x) => 1 - (1 - borne(x)) ** 4;
export const fonce = (x) => borne(x) ** 3;
/** Où en est-on entre 2 instants, de 0 à 1. */
export const entre = (t, a, b, e = doux) => e((t - a) / (b - a));
export const mix = (a, b, k) => a + (b - a) * k;
/** Suite d'états { t, ...nombres, e } : la caméra ou un objet passe de l'un à l'autre. */
export function piste(cles) {
  return (t) => {
    const i = cles.findIndex((c) => c.t > t);
    if (i === 0) return cles[0];
    if (i < 0) return cles.at(-1);
    const a = cles[i - 1], b = cles[i], k = (b.e ?? doux)((t - a.t) / (b.t - a.t));
    return Object.fromEntries(Object.keys(a).filter((c) => typeof a[c] === "number").map((c) => [c, mix(a[c], b[c], k)]));
  };
}
/** Hasard toujours identique. */
export const hasard = (n = 1) => () => { n = (n * 16807) % 2147483647; return n / 2147483647 };

/** Lettres qui montent une à une, floues puis nettes. `sortie` : l'instant où tout repart d'un coup. */
export const lettres = (texte, t, a, sortie = 1e9, pas = .03) => [...texte].map((c, i) => {
  const p = sort((t - a - i * pas) / .42), q = fonce((t - sortie - i * .008) / .2);
  return `<span style="display:inline-block;white-space:pre;opacity:${(borne((t - a - i * pas) / .16) * (1 - q)).toFixed(3)};transform:translateY(${((1 - p) * .42 - q * .3).toFixed(4)}em) scale(${(1 + (1 - p) * .12).toFixed(3)});filter:blur(${((1 - p) * .1 + q * .08).toFixed(3)}em)">${c}</span>`;
}).join("");

/** Studio : un fond, un calque de texte derrière les objets, la 3D par-dessus, un calque devant. */
export function studio(racine, { W, H, fov = 32, finesse = .75, fond = "#E0557F" }) {
  racine.style.cssText = `position:absolute;inset:0;width:${W}px;height:${H}px;overflow:hidden;background:${fond}`;
  const calque = (css = "") => { const d = document.createElement("div"); d.style.cssText = `position:absolute;inset:0;${css}`; racine.append(d); return d };
  const derriere = calque();
  const rendu = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  rendu.setPixelRatio(finesse); rendu.setSize(W, H); rendu.toneMapping = THREE.ACESFilmicToneMapping; rendu.toneMappingExposure = 1.05;
  rendu.domElement.style.cssText = `position:absolute;left:0;top:0;width:${W}px;height:${H}px`; racine.append(rendu.domElement);
  const devant = calque(), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(fov, W / H, .1, 400);
  scene.environment = new THREE.PMREMGenerator(rendu).fromScene(new RoomEnvironment(), .03).texture;
  /** Caméra par angles : az 0 de côté, 90 de face ; roulis en degrés. */
  const viser = ({ az, el, d, x = 0, y = 0, z = 0, roulis = 0 }) => {
    const a = az * Math.PI / 180, e = el * Math.PI / 180;
    camera.position.set(x + d * Math.cos(e) * Math.sin(a), y + d * Math.sin(e), z + d * Math.cos(e) * Math.cos(a));
    camera.up.set(0, 1, 0); camera.lookAt(x, y, z); camera.rotateZ(roulis * Math.PI / 180);
  };
  return { derriere, devant, scene, camera, viser, rendu, image: () => rendu.render(scene, camera) };
}

/** Assemble des formes colorées en un seul objet, qui peut éclater et se reformer (`eclat.value`, 0 entier). */
export function eclatable(pieces, reglages = {}) {
  const geo = mergeGeometries(pieces.map(([g, couleur]) => {
    g = g.index ? g.toNonIndexed() : g;
    for (const n of Object.keys(g.attributes)) if (!["position", "normal"].includes(n)) g.deleteAttribute(n);
    const c = new THREE.Color(couleur), n = g.attributes.position.count, t = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) t.set([c.r, c.g, c.b], i * 3);
    return g.setAttribute("color", new THREE.BufferAttribute(t, 3));
  }));
  // Un éclat = un petit paquet de triangles voisins, qui part dans une direction à lui.
  const p = geo.attributes.position, n = p.count, centre = new Float32Array(n * 3), sens = new Float32Array(n * 3), r = hasard(11), paquets = new Map(), pas = reglages.eclat ?? .34;
  for (let i = 0; i < n; i += 3) {
    const m = [0, 1, 2].map((k) => (p.getComponent(i, k) + p.getComponent(i + 1, k) + p.getComponent(i + 2, k)) / 3), cle = m.map((x) => Math.round(x / pas)).join();
    if (!paquets.has(cle)) { const q = new THREE.Vector3(m[0] * .45 + r() - .5, m[1] * 2.2 + (r() - .5) * 1.6, m[2] * 1.6 + (r() - .5) * 1.8).normalize().multiplyScalar(.35 + r() * r() * 1.5); paquets.set(cle, { c: m, s: q.toArray() }) }
    const q = paquets.get(cle);
    for (let j = 0; j < 3; j++) { centre.set(q.c, (i + j) * 3); sens.set(q.s, (i + j) * 3) }
  }
  geo.setAttribute("aCentre", new THREE.BufferAttribute(centre, 3)); geo.setAttribute("aSens", new THREE.BufferAttribute(sens, 3));
  const eclat = { value: 0 }, tourne = { value: 0 };
  const matiere = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .15, roughness: .2, side: THREE.DoubleSide, ...reglages.matiere });
  matiere.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { eclat, tourne });
    s.vertexShader = `attribute vec3 aCentre, aSens; uniform float eclat, tourne;
      vec3 tour(vec3 v, vec3 k, float a) { return v * cos(a) + cross(k, v) * sin(a) + k * dot(k, v) * (1. - cos(a)); }
      ` + s.vertexShader
      .replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\n vec3 axe = normalize(aSens.yzx + .001); float an = tourne * (2. + 5. * fract(length(aCentre) * 7.)); objectNormal = tour(objectNormal, axe, an);")
      .replace("#include <begin_vertex>", "vec3 transformed = aCentre + tour(position - aCentre, axe, an) + aSens * eclat;");
    // L'intérieur d'un morceau est sombre : c'est de la tôle, pas du papier.
    s.fragmentShader = s.fragmentShader.replace("#include <color_fragment>", "#include <color_fragment>\n if (!gl_FrontFacing) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.09, .02, .05), .9);");
  };
  const objet = new THREE.Mesh(geo, matiere); objet.frustumCulled = false;
  return Object.assign(objet, { eclat, tourne });
}
