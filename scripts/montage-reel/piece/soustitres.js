// Les sous-titres empilés derrière la tête (vidéo envoyée le 24/12/2026 : « c'est exactement le style de sous-titres que je veux »).
//
//   const st = sousTitres(TEXTE, mots, contour, { accent: "#FF2E78" });   // une seule fois, polices chargées
//   st.derriere(t)   dans #mur (derrière la personne)      st.devant(t)   dans #dev (sur la poitrine)
//   st.cadre(t)      { x, y, z, vx, vy, eclat } : plan fixe qui avance à peine, coupe franche à chaque « ! »
//
// TEXTE : tout ce qui est dit, dans l'ordre. 1 ligne = 1 bloc, les lignes empilées sont séparées par « / » (3 au plus), la suite sur la poitrine par « > » (2 lignes au plus, sinon Instagram la recouvre).
//   mot normal : petit blanc      _petit italique      #énorme gras      *mot fort, serif italique, couleur de marque      ! en tête : changement de plan
//   Exemple : « _quand je regarde / cette / #année > *folle »
import { W, H, n2, borne, mix, sort, fonce } from "./piece.js";
const STYLE = { n: { f: "Sans", w: 620, l: -.05, px: 92, larg: 800, h: .82, haut: .78 }, _: { f: "Sans", w: 520, i: 1, l: -.05, px: 88, larg: 800, h: .82, haut: .78 }, "#": { f: "Sans", w: 780, l: -.065, px: 330, larg: 940, h: .8, haut: .76 }, "*": { f: "Acc", w: 640, i: 1, l: -.045, px: 330, larg: 900, h: .78, haut: .8 } };
const vite = (x) => x <= 0 ? 0 : x >= 1 ? 1 : 1 - (1 - x) ** 4.2;
export function sousTitres(texte, mots, contour, { accent = "#FF2E78", tete, poitrine = 1100 } = {}) {
  const x = document.createElement("canvas").getContext("2d"), dits = texte.trim().split("\n").map((l) => l.trim()).filter(Boolean); let k = 0;
  const police = (s, px) => `${s.i ? "italic " : ""}${s.w} ${px}px ${s.f}`, large = (s, px, txt) => { x.font = police(s, px); return x.measureText(txt).width + txt.length * s.l * px };
  const blocs = dits.map((l) => {
    const coupe = l[0] === "!", parts = l.replace(/^!\s*/, "").split(">").map((p, j) => p.split("/").map((q) => q.trim()).filter(Boolean).map((q) => {
      const c = "_#*".includes(q[0]) ? q[0] : "n", s = STYLE[c], txt = (c === "n" ? q : q.slice(1)).replace(/[.,;:]/g, "").trim(), n = txt.split(/\s+/).length; if (k + n > mots.length) throw Error(`Trop de mots à partir de « ${txt} »`);
      const a = mots[k].debut, dit = mots.slice(k, k + n).map((m) => m.texte).join(" "); k += n; const g = j && s.px > 200 ? .62 : 1, px = Math.min(s.px * g, s.px * s.larg / large(s, s.px, txt)); return { c, s, txt, dit, a: a - .07, px, w: large(s, px, txt) };
    })); return { coupe, parts, a: parts[0][0].a };
  });
  if (k !== mots.length) throw Error(`${mots.length - k} mots dits ne sont pas écrits, à partir de « ${mots[k].texte} »`);
  blocs.forEach((b, i) => { b.z = Math.min(blocs[i + 1]?.a ?? 1e9, mots.at(-1).fin + .5); b.sens = i % 2 ? -1 : 1;
    // La dernière ligne s'accroche au sommet du crâne : sa moitié basse passe derrière les cheveux, le reste se lit.
    const y = tete ?? Math.min(...[0, .4, .8].map((d) => { const p = contour[Math.round((b.a + d) * 30) + 1]; return p ? Math.min(...p.map((q) => q[1])) : 230 })) + 34;
    b.parts.forEach((lignes, j) => { let h = 0; lignes.forEach((l) => { l.y = h; h += l.px * l.s.h }); const der = lignes.at(-1), bas = der.y + der.px * .86; b[j ? "yp" : "yd"] = j ? poitrine : Math.max(-40, y + Math.min(92, der.px * .33) - bas) }) });
  const rendu = (t, j) => blocs.map((b) => {
    const L = b.parts[j]; if (!L || t < L[0].a || t >= b.z) return ""; const s = fonce((t - b.z + .13) / .13), filtres = [], h = L.map((l, i) => {
      const u = (t - l.a) / .36; if (u <= 0) return ""; const e = vite(u), dv = vite(u + .07) - e, cote = j === 1 && l.c !== "*", d = cote ? 900 : Math.max(150, l.px * .8);
      // Tant que les lignes suivantes ne sont pas là, celle-ci reste plus bas : chaque arrivée pousse le bloc vers le haut.
      const pousse = j ? 0 : L.slice(i + 1).reduce((p, q) => p + (1 - vite((t - q.a) / .5)) * q.px * q.s.h * .42, 0);
      const fl = dv * d * .55, sort_ = s * 1250 * b.sens, fs = s > 0 && s < 1 ? s * 60 : 0, fx = (cote ? fl : 0) + fs, fy = cote ? 0 : fl, id = `st${j}${i}`; if (fx + fy > .6) filtres.push(`<filter id="${id}" x="-60%" y="-120%" width="220%" height="340%"><feGaussianBlur stdDeviation="${n2(fx)} ${n2(fy)}"/></filter>`);
      return `<div style="position:absolute;white-space:nowrap;left:${n2(W / 2 - l.w / 2 + (cote ? (e - 1) * d * b.sens : 0) + sort_)}px;top:${n2(b[j ? "yp" : "yd"] + l.y + pousse + (cote ? 0 : (1 - e) * d))}px;font:${police(l.s, n2(l.px))}/1 ${l.s.f};letter-spacing:${l.s.l}em;color:${l.c === "*" ? accent : "#fff"};opacity:${n2(borne(u * 3.2) * (1 - s * .6))};z-index:${l.c === "*" ? 0 : 1};${fx + fy > .6 ? `filter:url(#${id});` : "text-shadow:0 .02em .09em rgba(20,4,10,.32);"}">${l.txt}</div>`.replace(`/1 ${l.s.f};`, `;font-family:${l.s.f};line-height:1;`).replace(`px ${l.s.f};font-family`, "px x;font-family");
    }).join(""); return `<svg width="0" height="0" style="position:absolute"><defs>${filtres.join("")}</defs></svg><div style="isolation:isolate;position:absolute;inset:0">${h}</div>`;
  }).join("");
  const plans = [[0, 1], ...blocs.filter((b, i) => b.coupe && i).map((b, i) => [b.a + .02, i % 2 ? 1 : 1.08])];
  return { blocs, derriere: (t) => rendu(t, 0), devant: (t) => rendu(t, 1), cadre: (t) => { const p = plans.findLast((q) => t >= q[0]) ?? plans[0], u = t - p[0], z = p[1] * (1 + .005 * Math.min(6, u)); return { x: W / 2, y: 695, z, vx: 0, vy: 0, eclat: p[0] ? Math.exp(-u * 9) : 0 } } };
}
