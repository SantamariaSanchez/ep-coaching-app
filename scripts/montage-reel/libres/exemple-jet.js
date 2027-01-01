import { THREE, studio, eclatable, piste, entre, mix, borne, doux, sort, fonce, lettres, hasard } from "outils";
import terre from "world-atlas/land-110m.json";
import { feature } from "topojson-client";

const BLANC = "#ffffff", ROSE = "#A8123F", NUIT = "#2a0f1a";
function avion() {
  const P = [], V = (x, y) => new THREE.Vector2(x, y);
  const tour = (pts, seg = 72) => { const g = new THREE.LatheGeometry(new THREE.SplineCurve(pts.map(([x, r]) => V(Math.max(r, .0001), x))).getPoints(110), seg); g.rotateZ(-Math.PI / 2); return g };
  P.push([tour([[-5.3, .02], [-4.6, .17], [-3.4, .42], [-2, .62], [0, .66], [2.4, .66], [3.5, .6], [4.3, .42], [4.85, .2], [5.1, .01]]), BLANC]);
  // Une aile : 4 coins, une épaisseur qui s'affine.
  const aile = (a, b, c, d, e1, e2, n = 26) => {
    const pos = [], pt = (u, v, s) => { const q = new THREE.Vector3().lerpVectors(new THREE.Vector3(...a), new THREE.Vector3(...b), u), r = new THREE.Vector3().lerpVectors(new THREE.Vector3(...d), new THREE.Vector3(...c), u); return q.lerp(r, v).addScaledVector(N, s * mix(e1, e2, u) * Math.sqrt(v) * (1 - v) * 2.6) };
    const N = new THREE.Vector3().subVectors(new THREE.Vector3(...b), new THREE.Vector3(...a)).cross(new THREE.Vector3().subVectors(new THREE.Vector3(...d), new THREE.Vector3(...a))).normalize();
    for (const s of [1, -1]) for (let i = 0; i < n; i++) for (let j = 0; j < 12; j++) { const q = [pt(i / n, j / 12, s), pt((i + 1) / n, j / 12, s), pt((i + 1) / n, (j + 1) / 12, s), pt(i / n, (j + 1) / 12, s)]; for (const k of s > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) pos.push(...q[k].toArray()) }
    const g = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
  };
  for (const s of [1, -1]) {
    P.push([aile([1.3, -.36, .45 * s], [-1.5, -.06, 5 * s], [-2.05, -.06, 5 * s], [-1.35, -.36, .45 * s], .14, .04), BLANC]);
    P.push([aile([-1.5, -.06, 5 * s], [-2.15, .62, 5.28 * s], [-2.5, .62, 5.28 * s], [-2.05, -.06, 5 * s], .04, .02, 8), ROSE]);
    P.push([aile([-4.75, 1.86, .02 * s], [-5.5, 1.92, 1.75 * s], [-5.9, 1.92, 1.75 * s], [-5.7, 1.86, .02 * s], .07, .03), BLANC]);
    const m = tour([[-1.15, .2], [-.8, .3], [0, .38], [.7, .37], [.95, .32]], 40); m.translate(-3, .44, .98 * s); P.push([m, BLANC]);
    const f = new THREE.RingGeometry(.0, .31, 32); f.rotateY(Math.PI / 2); f.translate(-2.1, .44, .98 * s); P.push([f, NUIT]);
    const a = new THREE.TorusGeometry(.325, .035, 12, 40); a.rotateY(Math.PI / 2); a.translate(-2.05, .44, .98 * s); P.push([a, "#c9c4c6"]);
    P.push([aile([-2.7, .36, .5 * s], [-2.8, .42, .72 * s], [-3.5, .42, .72 * s], [-3.6, .36, .5 * s], .08, .08, 6), BLANC]);
    // Hublots posés sur la courbe du fuselage.
    for (let i = 0; i < 7; i++) { const g = new THREE.SphereGeometry(1, 20, 14); g.scale(.1, .13, .03); const an = .56; g.rotateX(-an * s); g.translate(2.55 - i * .56, .66 * Math.sin(an), .652 * Math.cos(an) * s); P.push([g, NUIT]) }
    const v = new THREE.SphereGeometry(1, 28, 18); v.scale(.42, .12, .05); v.rotateX(-.75 * s); v.rotateZ(-.3); v.translate(3.85, .36, .335 * s); P.push([v, NUIT]);
  }
  P.push([aile([-3.5, .4, 0], [-4.8, 1.9, 0], [-5.75, 1.9, 0], [-5.1, .2, 0], .13, .07), ROSE]);
  return eclatable(P);
}
/** Le nom se peint sur le fuselage. */
function nom() {
  const c = document.createElement("canvas"); c.width = 1536; c.height = 196;
  const x = c.getContext("2d"), tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const an = .66, g = new THREE.CylinderGeometry(.674, .674, 3.5, 40, 1, true, -an / 2, an); g.rotateZ(Math.PI / 2);
  // Coordonnées reprises de la position : le texte se lit de gauche à droite.
  const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getY(i), p.getZ(i)); uv.setXY(i, p.getX(i) / 3.5 + .5, a / an + .5) }
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, transparent: true, polygonOffset: true, polygonOffsetFactor: -4 }));
  let avant = -1;
  m.position.set(1.75, 0, 0); m.rotation.x = -.02;
  m.ecrire = (k) => { k = Math.round(k * 60) / 60; if (k === avant) return; avant = k; x.clearRect(0, 0, 1536, 196); x.save(); x.beginPath(); x.moveTo(0, 0); x.lineTo(1640 * k + 60, 0); x.lineTo(1640 * k - 60, 196); x.lineTo(0, 196); x.clip(); x.font = "italic 900 176px Playfair"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = ROSE; if (k > 0) x.fillText("Ton nom", 768, 104); x.restore(); tex.needsUpdate = true };
  return m;
}
function globe() {
  const G = new THREE.Group(), R = 3, c = document.createElement("canvas"); c.width = 1440; c.height = 720;
  const x = c.getContext("2d"); x.fillStyle = "#fff";
  for (const f of feature(terre, terre.objects.land).features) for (const poly of f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates) { x.beginPath(); for (const an of poly) an.forEach(([lo, la], i) => x[i ? "lineTo" : "moveTo"]((lo + 180) * 4, (90 - la) * 4)); x.fill("evenodd") }
  const d = x.getImageData(0, 0, 1440, 720).data, N = 26000, pts = [];
  for (let i = 0; i < N; i++) { const y = 1 - 2 * (i + .5) / N, r = Math.sqrt(1 - y * y), a = i * 2.399963, X = Math.cos(a) * r, Z = Math.sin(a) * r, lo = Math.atan2(-Z, X), la = Math.asin(y); if (d[(Math.min(719, Math.floor((90 - la * 180 / Math.PI) * 4)) * 1440 + Math.floor((lo * 180 / Math.PI + 180) * 4) % 1440) * 4 + 3] > 100) pts.push([X, y, Z]) }
  G.add(new THREE.Mesh(new THREE.SphereGeometry(R, 96, 64), new THREE.MeshStandardMaterial({ color: "#8E0F3C", roughness: .55, envMapIntensity: .55 })));
  const im = new THREE.InstancedMesh(new THREE.CircleGeometry(.026, 10), new THREE.MeshBasicMaterial({ color: "#ffe3e2" }), pts.length), o = new THREE.Object3D();
  pts.forEach((q, i) => { o.position.set(...q).multiplyScalar(R * 1.003); o.lookAt(q[0] * 9, q[1] * 9, q[2] * 9); o.updateMatrix(); im.setMatrixAt(i, o.matrix) }); im.frustumCulled = false; G.add(im);
  const lieu = (lo, la) => { lo *= Math.PI / 180; la *= Math.PI / 180; return new THREE.Vector3(Math.cos(la) * Math.cos(lo), Math.sin(la), -Math.cos(la) * Math.sin(lo)) };
  const A = lieu(2.3, 48.8), B = lieu(174.7, -36.8), om = A.angleTo(B), arc = (k) => A.clone().multiplyScalar(Math.sin((1 - k) * om)).addScaledVector(B, Math.sin(k * om)).divideScalar(Math.sin(om)).multiplyScalar(R * (1.02 + .2 * Math.sin(Math.PI * k)));
  const courbe = new THREE.CatmullRomCurve3(Array.from({ length: 80 }, (_, i) => arc(i / 79))), tube = new THREE.Mesh(new THREE.TubeGeometry(courbe, 240, .03, 8), new THREE.MeshBasicMaterial({ color: "#fff" }));
  const pt = new THREE.Mesh(new THREE.SphereGeometry(.085, 20, 14), tube.material); pt.position.copy(A).multiplyScalar(R * 1.02); G.add(tube, pt);
  return Object.assign(G, { arc, tracer: (k) => tube.geometry.setDrawRange(0, Math.floor(k * 240) * 48) });
}

export default async function jet({ racine, W, H }) {
  const S = studio(racine, { W, H, fond: "radial-gradient(120% 75% at 50% 38%, #F28CA8 0%, #DE5A84 48%, #B93866 100%)" });
  const jet = new THREE.Group(), corps = avion(), marque = nom(); jet.add(corps, marque);
  const monde = globe(), soleil = new THREE.DirectionalLight("#fff3ea", 3.2), contre = new THREE.DirectionalLight("#ffb3c6", 2.2);
  soleil.position.set(6, 9, 8); contre.position.set(-8, 3, -9); S.scene.add(jet, monde, soleil, contre); S.scene.environmentIntensity = .75;
  // Ombre au sol, pour que l'avion pèse.
  const oc = document.createElement("canvas"); oc.width = oc.height = 256; const ox = oc.getContext("2d"), og = ox.createRadialGradient(128, 128, 0, 128, 128, 128); og.addColorStop(0, "rgba(70,8,34,.62)"); og.addColorStop(.5, "rgba(70,8,34,.26)"); og.addColorStop(1, "rgba(70,8,34,0)"); ox.fillStyle = og; ox.fillRect(0, 0, 256, 256);
  const ombre = new THREE.Mesh(new THREE.PlaneGeometry(14, 5), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(oc), transparent: true, depthWrite: false })); ombre.rotation.x = -Math.PI / 2; ombre.position.y = -1.7; S.scene.add(ombre);

  // Braises : elles partent avec les morceaux et reviennent avec eux.
  const al = hasard(5), nb = 700, dir = Array.from({ length: nb }, () => new THREE.Vector3(al() - .5, al() - .42, al() - .5).normalize().multiplyScalar(.4 + al() ** 2 * 2.6)), bp = new Float32Array(nb * 3), bg = new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(bp, 3));
  const rond = document.createElement("canvas"); rond.width = rond.height = 64; const rx = rond.getContext("2d"), rg = rx.createRadialGradient(32, 32, 0, 32, 32, 32); rg.addColorStop(0, "#fff"); rg.addColorStop(.35, "#FFE08A"); rg.addColorStop(1, "rgba(255,150,60,0)"); rx.fillStyle = rg; rx.fillRect(0, 0, 64, 64);
  const braises = new THREE.Points(bg, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(rond), size: .34, transparent: true, depthWrite: false, toneMapped: false })); braises.frustumCulled = false; S.scene.add(braises);
  const vite = (x) => { x = borne(x); return x < .5 ? 16 * x ** 5 : 1 - (-2 * x + 2) ** 5 / 2 };
  const cam1 = piste([{ t: 0, az: 112, el: -7, d: 8.5, x: 3.4, y: .1, z: 0, roulis: -9 }, { t: 1.55, az: 60, el: 10, d: 30, x: -.3, y: -.5, z: 0, roulis: 0, e: sort }, { t: 3, az: 53, el: 12, d: 29.5, x: -.3, y: -.5, z: 0, roulis: 0, e: (x) => x }, { t: 4.15, az: 12, el: 4, d: 12.4, x: 1.7, y: .1, z: 0, roulis: -3, e: vite }, { t: 6.35, az: -4, el: 3, d: 11.2, x: 1.7, y: .1, z: 0, roulis: -3, e: (x) => x }, { t: 6.9, az: -10, el: 3, d: 12, x: 2.6, y: .1, z: 0, roulis: -5 }]);
  const cam3 = piste([{ t: 10.84, az: 44, el: 7, d: 33, x: -.2, y: -.3, z: 0, roulis: 0 }, { t: 13.12, az: 62, el: 3, d: 24, x: 0, y: -.1, z: 0, roulis: 3, e: (x) => x * x }, { t: 13.9, az: 63, el: 4, d: 25, x: 0, y: 0, z: 0, roulis: 0, e: sort }, { t: 15.8, az: 74, el: 9, d: 27, x: 0, y: 0, z: 0, roulis: -2, e: (x) => x }, { t: 16.9, az: 50, el: 9, d: 30.5, x: -.2, y: -.2, z: 0, roulis: 0, e: vite }, { t: 18.2, az: 43, el: 9, d: 30, x: -.2, y: -.2, z: 0, roulis: 0, e: (x) => x }]);
  const gros = (h, css) => `<div style="position:absolute;left:0;width:${W}px;text-align:center;color:#fff;font-family:Sans;font-weight:900;letter-spacing:-.07em;line-height:.86;white-space:nowrap;${css}">${h}</div>`;
  const heure = (s) => [s / 3600, s / 60 % 60, s % 60].map((x) => String(Math.floor(x)).padStart(2, "0"));

  return (t) => {
    const acte = t < 6.79 ? 1 : t < 10.84 ? 2 : 3;
    let h = "", dv = "", fx = "";
    monde.visible = acte === 2; braises.visible = false; ombre.visible = acte !== 2; jet.scale.setScalar(1); jet.position.set(0, 0, 0); jet.quaternion.identity(); corps.eclat.value = corps.tourne.value = 0; marque.visible = true;
    if (acte === 1) {
      const part = fonce((t - 6.3) / .58);
      jet.position.set(part * 13, Math.sin(t * 1.3) * .06 + part * 1.4, 0); jet.rotation.set(Math.sin(t) * .02, 0, part * .16);
      marque.ecrire(entre(t, 4.95, 5.7)); S.viser(cam1(t)); ombre.position.x = jet.position.x;
      if (t > 1.55 && t < 3.4) h = gros(lettres("3 000", t, 1.66, 3.02), `top:${H * .115}px;font-size:392px`) + gros(lettres("000 €", t, 1.84, 3.06), `top:${H * .115 + 338}px;font-size:392px`);
      fx = part > .02 ? `blur(${(part * 9).toFixed(1)}px)` : "";
    } else if (acte === 2) {
      const k = entre(t, 6.7, 8.25), q = monde.arc(k), q2 = monde.arc(k + .004), haut = q.clone().normalize(), av = q2.sub(q).normalize();
      // Le globe tourne pour garder l'avion devant nous.
      const suivi = q.clone().normalize(), rec = entre(t, 8.3, 9.15);
      monde.rotation.set(0, 0, 0); monde.quaternion.setFromUnitVectors(suivi, new THREE.Vector3(mix(-.35, .12, k), mix(.3, .42, k), 1).normalize()); monde.updateMatrixWorld();
      monde.tracer(k);
      const X = av, Z = new THREE.Vector3().crossVectors(X, haut).normalize(), Y = new THREE.Vector3().crossVectors(Z, X);
      jet.position.copy(q); jet.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z)); jet.applyMatrix4(monde.matrixWorld); jet.scale.setScalar(.135);
      S.viser({ az: mix(-16, 6, entre(t, 6.88, 10.8, (x) => x)), el: 6, d: mix(mix(13, 17, entre(t, 6.88, 8.2, sort)), 19.5, rec), x: 0, y: mix(-.5, 1.15, rec), z: 0, roulis: mix(-7, 0, entre(t, 6.88, 8, sort)) });
      if (t > 8.7) h = gros(lettres("48", t, 8.8), `top:${H * .085}px;font-size:760px`) + (t > 9.2 ? gros(lettres("heures", t, 9.28), `top:${H * .085 + 610}px;font-size:215px;font-family:Playfair;font-style:italic;letter-spacing:-.04em`) : "");
      const en = 1 - sort((t - 6.79) / .3); fx = en > .02 ? `blur(${(en * 9).toFixed(1)}px)` : "";
    } else {
      const boum = 13.16, u = Math.max(0, t - boum);
      const loin = u > 0 ? (sort(u / 1.5) * 5.2 + u * .5) : 0, retour = 1 - doux((t - 15.7) / 1.05);
      corps.eclat.value = loin * retour; corps.tourne.value = u > 0 ? (sort(u / 2) * .55 + u * .1) * retour : 0;
      if (u > 0 && retour > .02) { braises.visible = true; const l = (sort(u / 1.1) * 4.4 + u * .7) * retour; dir.forEach((q, i) => { bp[i * 3] = q.x * l * 1.5; bp[i * 3 + 1] = q.y * l - u * u * .12 * retour; bp[i * 3 + 2] = q.z * l }); bg.attributes.position.needsUpdate = true; braises.material.opacity = .25 + .75 * Math.exp(-u * 1.1) }
      const tr = t < boum ? fonce((t - 11.2) / 1.95) * .07 : 0;
      jet.position.set(Math.sin(t * 71) * tr, Math.sin(t * 1.3) * .06 + Math.sin(t * 93) * tr, 0); marque.visible = u === 0 || t > 16.75; marque.ecrire(1); S.viser(cam3(t));
      ombre.position.x = 0; ombre.material.opacity = u > 0 ? 1 - retour * .85 : 1;
      if (t < boum + .06) { const [a, b, c] = heure(48 * 3600 * (1 - entre(t, 10.95, 13.12, (x) => borne(x) ** 1.5))); const ch = (x) => x.split("").map((d) => `<span style="display:inline-block;width:.6em">${d}</span>`).join(""); h = gros(ch(a), `top:${H * .065}px;font-size:660px`) + gros(`${ch(b)}<span style="opacity:.55">:</span>${ch(c)}`, `top:${H * .065 + 530}px;font-size:250px`) }
      if (u > 0 && u < .5) dv = `<div style="position:absolute;inset:0;background:radial-gradient(circle at 50% 44%,#fff 0%,#fff ${(20 + u * 90).toFixed(0)}%,rgba(255,244,236,.0) ${(60 + u * 130).toFixed(0)}%);opacity:${((1 - u / .5) ** 2).toFixed(3)}"></div>`;
      if (u > 0 && u < .9) { const r = sort(u / .9) * 1500; dv += `<div style="position:absolute;left:${W / 2 - r}px;top:${H * .44 - r}px;width:${2 * r}px;height:${2 * r}px;border-radius:50%;border:${((1 - u / .9) * 90).toFixed(1)}px solid #fff;box-sizing:border-box;opacity:${(1 - u / .9).toFixed(3)}"></div>` }
      const sec = Math.exp(-u * 5) * (u > 0 ? 34 : 0); racine.style.scale = u > 0 && u < 1.2 ? (1 + .07 * (1 - doux(u / 1.2))).toFixed(4) : ""; racine.style.translate = `${(Math.sin(t * 83) * sec).toFixed(1)}px ${(Math.cos(t * 97) * sec).toFixed(1)}px`;
    }
    if (acte !== 3) racine.style.translate = racine.style.scale = "";
    S.derriere.innerHTML = h; S.devant.innerHTML = dv; S.rendu.domElement.style.filter = fx; S.image();
  };
}
