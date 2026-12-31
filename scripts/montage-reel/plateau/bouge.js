// Le mouvement, mesuré image par image sur les références.
// Une chose arrive en 0,3 s : elle sort du flou, fait 20 à 30 px, et finit en douceur. Elle part 2 fois plus vite.
export const borne = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const part = (t, de, d) => borne((t - de) / d);
export const pose = (x) => 1 - Math.pow(1 - x, 4);           // arrive vite, freine longtemps
export const file = (x) => x * x * x;                         // part doucement, s'échappe
export const doux = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
export const mel = (a, b, x) => a + (b - a) * x;
// Suit des étapes [[instant, valeur], …] : reste sur une valeur, va à la suivante en d secondes.
export function suivre(etapes, t, d = 0.5, allure = doux) { let v = etapes[0][1]; for (let i = 1; i < etapes.length; i++) { const [a, b, dd] = etapes[i]; if (t >= a) v = mel(v, b, allure(part(t, a, dd || d))); } return v; }
// Pose un élément entre « de » et « a ». sens : d'où il vient. L'élément doit être en position absolue.
export function passe(el, t, de, a, { d = 0.34, dx = 0, dy = 28, flou = 14, taille = 0.965, base = "", sortie = 0.17, sx = 0, sy = -18 } = {}) {
  if (t < de || t >= a) { el.style.visibility = "hidden"; return false; }
  const p = pose(part(t, de, d)), q = file(part(t, a - sortie, sortie));
  el.style.visibility = "visible"; el.style.opacity = Math.min(1, part(t, de, d * 0.45)) * (1 - q);
  const f = (1 - p) * flou + q * flou * 0.8;
  el.style.filter = f > 0.15 ? `blur(${f.toFixed(2)}px)` : "none";
  el.style.transform = `translate(${mel(dx, 0, p) + sx * q}px,${mel(dy, 0, p) + sy * q}px) scale(${mel(taille, 1, p) - 0.02 * q}) ${base}`;
  return true;
}
// Flou de vitesse horizontal : un gros mot file dans le cadre au lieu d'apparaître.
let n = 0;
export function filtreVitesse(racine) { const id = "v" + n++; const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"); s.setAttribute("width", 0); s.setAttribute("height", 0); s.style.position = "absolute"; s.innerHTML = `<filter id="${id}" x="-60%" y="-20%" width="220%" height="140%"><feGaussianBlur stdDeviation="0 0"/></filter>`; racine.append(s); const g = s.querySelector("feGaussianBlur"); return { css: `url(#${id})`, regle: (x) => g.setAttribute("stdDeviation", `${Math.max(0, x).toFixed(1)} 0`) }; }
