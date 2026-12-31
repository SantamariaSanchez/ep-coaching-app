// Les 9 mises en page relevées sur de vrais reels. Elles se copient telles quelles, avec ses mots à lui.
// Voir la n° 3 : node scripts/montage-reel/plateau/rendu.cjs scripts/montage-reel/plateau/exemple.js dossier vue.jpg --images 3.7 (la mise en page n commence à n secondes)
// Un reel en prend 1, du début à la fin : son titre, ses sous-titres. Et 1 à 3 vrais visuels, au moment où il les nomme.
import * as P from "pieces";
const dit = (s, a, v = 0.2) => s.split(" ").map((texte, i) => ({ texte, debut: a + i * v, fin: a + i * v + v * 0.9 }));
const M = [
  ["boîte sur la poitrine, sous-titres simples", "simple", "pourquoi t'attends ton tour", (c, g) => P.boite(c, { ...g, y: 1050, lignes: ["Personne regarde", "ta série"] }), { vue: "plein", mots: 930 }],
  ["titre en 3 lignes au-dessus de la tête, mot fort en italique", "italique", "t'as rien raté", (c, g) => P.titre(c, { ...g, y: 218, avant: "ta 1re séance", fort: "est moche", taille: 116, clair: 1 }), { vue: "plein" }],
  ["2 lignes énormes qui se touchent", "bloc", "ton logbook", null, { vue: "plein", mots: 1080 }],
  ["vraie photo en haut, visage en bas, ruban sur la coupure", "ruban", "dans la salle", (c, g) => P.moitie(c, { ...g, images: [{ a: 0, src: "/f/00001.jpg" }] }), { vue: "bas" }],
  ["le bas devient noir, 1 explication calme", "simple", "et ça compte", (c, g) => { P.fondu(c, g); P.curseurs(c, { ...g, x: 90, w: 780, y: 990, tete: "Ce que tu regardes", lignes: [{ a: 0, texte: "Le poids", v: 0.95 }, { a: 0, texte: "La série", v: 0.3 }] }); }, { vue: "haut", mots: 850 }],
  ["petite boîte au-dessus de la tête, sous-titres très fins", "fin", "note juste ta série", (c, g) => P.boite(c, { ...g, y: 226, taille: 44, poids: 650, r: 8, lignes: ["Ce que ton logbook", "voit avant toi"] }), { vue: "plein", mots: 1010 }],
  ["la phrase à retenir, seule entre guillemets", "simple", "", (c, g) => P.citation(c, { ...g, mots: dit("Note juste ta série", g.de) }), { vue: "plein" }],
  ["1 ligne légère, 1 ligne forte", "melange", "Avant de changer d'exercice", null, { vue: "plein", mots: 1130 }],
  ["la page de l'appli sous le menton", "simple", "la même charge", (c, g) => P.logbook(c, { ...g, y: 1290, x: 150, w: 780, exercice: "Tirage vertical", lignes: [{ a: g.de, quand: "Avant", charge: 25, reps: 8 }, { a: g.de + 0.3, quand: "Ce soir", charge: 25, reps: 9, fort: 1 }] }), { vue: "plein", mots: 1130 }],
];
const n = Math.min(8, Math.max(0, Math.floor(+new URLSearchParams(location.search).get("t") || 0)));
export default { duree: 9, style: M[n][1], accent: ["#e9f23c", "#c6ea4a", "#fff", "#5b2bff", "#fff", "#2b3cff", "#1d2bf0", "#fff", "#e0243f"][n], nuit: n === 4, mots: M[n][2] ? dit(M[n][2], n) : [], muets: n === 6 ? [[0, 9]] : [], vues: [{ a: 0, ...M[n][4] }], monter: (c) => M[n][3]?.(c, { de: n - 0.5, a: n + 1 }) };
