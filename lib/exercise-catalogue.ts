// Le catalogue d'exercices de l'appli (24/12/2026, demande d'Emmanuel :
// « plus simple si on a le pattern et après on peut nommer l'exo comme on
// veut »). Un mouvement = une ligne. Pas de marque, pas de doublon, pas
// d'exercice au poids du corps en salle, pas de développé couché haltères.
//
// - La prise, l'angle ou « un côté » se choisissent APRÈS (`variants`).
// - La marque et les réglages de la machine se notent pendant la séance.
// - `home` : seulement pour quelqu'un qui s'entraîne chez lui. Jamais montré
//   dans une salle.
//
// Statut : décision produit d'Emmanuel, cohérente avec la page Notion « Choix
// des exercices (0RIR) » (machines stables, faciles à reproduire, charge qui
// monte par petits paliers). Fichier pur, testé dans
// lib/__tests__/exercise-catalogue.test.ts.

export type CatalogueCategory = "compose" | "isolation";

export interface Movement {
  name: string;
  group: string;
  /** Zone du muscle, montrée seulement quand elle aide à choisir. */
  zone: string | null;
  /** Valeur de EQUIPMENT_OPTIONS (lib/exercise-library-content.ts). */
  equipment: string;
  category: CatalogueCategory;
  /** Une phrase pour bien le faire. */
  how: string;
  /** Précisions proposées une fois l'exercice choisi, ajoutées au nom. */
  variants?: string[];
  /** Autres noms, anciens noms compris (sans accent, en minuscules). */
  alias?: RegExp;
  /** Matériel : chaque groupe doit avoir au moins une clé (lib/gym-equipment.ts). */
  needs: string[][];
  home?: boolean;
}

const LAT = "Grand dorsal";
const TRAP = "Trapèzes, rhomboïdes";
const BENCH = ["flat_bench", "adjustable_bench"];

export const MOVEMENTS: Movement[] = [
  // Pectoraux
  { name: "Développé horizontal", group: "Pectoraux", zone: "Milieu", equipment: "Machine", category: "compose", how: "Poignées à hauteur du milieu de la poitrine, omoplates serrées contre le dossier.", variants: ["prise neutre", "1 bras", "guidé"], alias: /chest press|developpe (couche|a la machine|decline|machine)|\bdc\b(?!.*inclin)|bench press|pec press/, needs: [["chest_press_machine", "smith", "cable_station", "barbell"]] },
  { name: "Développé incliné", group: "Pectoraux", zone: "Haut", equipment: "Machine", category: "compose", how: "Dossier incliné, pousse vers le haut et un peu vers l'intérieur.", variants: ["prise neutre", "1 bras", "guidé"], alias: /inclin.*(smith|press|developpe)|(smith|press|developpe|\bdc\b).*inclin/, needs: [["chest_press_machine", "smith", "barbell"]] },
  { name: "Écarté", group: "Pectoraux", zone: "Milieu", equipment: "Machine", category: "isolation", how: "Bras presque tendus, ouvre jusqu'à sentir l'étirement, referme sans à-coup.", variants: ["poulie", "poulie basse", "1 bras"], alias: /^(?!.*(reverse|inverse|arriere)).*(pec deck|butterfly|pec fly|chest fly|crossover|cross-over|ecarte)/, needs: [["pec_deck", "cable_station"]] },

  // Dos
  { name: "Tirage vertical", group: "Dos", zone: LAT, equipment: "Poulie", category: "compose", how: "Tire les coudes vers les hanches, laisse les bras s'allonger en haut.", variants: ["prise serrée", "prise large", "prise neutre", "1 bras"], alias: /tirage vertical|pulldown|pull-down|traction|pull-?up|chin-?up/, needs: [["lat_pulldown", "cable_station"]] },
  { name: "Tirage horizontal", group: "Dos", zone: LAT, equipment: "Machine", category: "compose", how: "Buste fixe, coudes près du corps, tire vers la hanche.", variants: ["prise neutre", "poulie basse", "1 bras"], alias: /tirage horizontal|rowing|\brow\b|t-bar/, needs: [["seated_row_machine", "tbar_row", "low_row", "cable_station"]] },
  { name: "Pull-over", group: "Dos", zone: LAT, equipment: "Poulie", category: "isolation", how: "Bras presque tendus, descends la barre jusqu'aux cuisses sans bouger le buste.", variants: ["machine", "corde", "1 bras"], alias: /pull-?over|bras tendus|straight-arm/, needs: [["lat_pulldown", "cable_station"]] },
  { name: "Tirage coudes ouverts", group: "Dos", zone: TRAP, equipment: "Machine", category: "compose", how: "Coudes à hauteur d'épaules, serre les omoplates en fin de mouvement.", variants: ["poulie", "prise large", "1 bras"], alias: /coudes? (ouverts|ecartes)|high row|seal row|face pull|rowing haut|kelso/, needs: [["seated_row_machine", "tbar_row", "low_row", "cable_station"]] },
  { name: "Shrug", group: "Dos", zone: TRAP, equipment: "Machine", category: "isolation", how: "Monte les épaules vers les oreilles, bras relâchés.", variants: ["poulie", "guidé", "haltères"], alias: /shrug|haussement/, needs: [["smith", "cable_station", "dumbbells", "barbell"]] },

  // Épaules
  { name: "Développé épaules", group: "Épaules", zone: "Avant", equipment: "Machine", category: "compose", how: "Dos collé au dossier, pousse au-dessus de la tête sans cambrer.", variants: ["prise neutre", "1 bras", "guidé"], alias: /shoulder press|developpe (epaule|militaire|nuque)|overhead press|militaire|landmine press|arnold/, needs: [["shoulder_press_machine", "smith", "barbell"]] },
  { name: "Élévation latérale", group: "Épaules", zone: "Côté", equipment: "Poulie", category: "isolation", how: "Bras presque tendu, monte sur le côté jusqu'à hauteur d'épaule.", variants: ["machine", "haltères", "1 bras"], alias: /elevations? laterales?|lateral raise|side raise/, needs: [["lateral_raise_machine", "cable_station", "dumbbells"]] },
  { name: "Oiseau", group: "Épaules", zone: "Arrière", equipment: "Machine", category: "isolation", how: "Bras presque tendus, ouvre vers l'arrière sans serrer les omoplates.", variants: ["poulie", "1 bras"], alias: /reverse pec|pec deck inverse|reverse fly|rear delt|oiseau|elevations? posterieures?|butterfly inverse|ecarte (inverse|arriere)/, needs: [["pec_deck", "cable_station"]] },

  // Bras
  { name: "Curl", group: "Biceps", zone: null, equipment: "Poulie", category: "isolation", how: "Coudes fixes le long du corps, descends jusqu'aux bras tendus.", variants: ["barre", "corde", "bras en arrière", "1 bras"], alias: /^(?!.*(leg curl|nordic|jambe|ischio|poignet|wrist|jefferson)).*\bcurl/, needs: [["cable_station", "low_row", "dumbbells", "ez_bar", "barbell"]] },
  { name: "Curl pupitre", group: "Biceps", zone: null, equipment: "Machine", category: "isolation", how: "Aisselles calées sur le pupitre, garde les bras posés jusqu'en bas.", variants: ["poulie", "1 bras"], alias: /pupitre|larry scott|preacher|curl machine|machine a biceps/, needs: [["biceps_curl_machine", "preacher_bench"]] },
  { name: "Curl marteau", group: "Biceps", zone: null, equipment: "Poulie", category: "isolation", how: "Pouces vers le haut, coudes fixes.", variants: ["corde", "haltères", "1 bras"], alias: /marteau|hammer curl/, needs: [["cable_station", "low_row", "dumbbells"]] },
  { name: "Extension triceps", group: "Triceps", zone: null, equipment: "Poulie", category: "isolation", how: "Coudes fixes, tends les bras jusqu'au bout.", variants: ["corde", "barre", "1 bras", "machine"], alias: /extensions? (triceps|poulie haute)|pushdown|push-down|kickback triceps|triceps machine/, needs: [["cable_station", "lat_pulldown", "triceps_machine"]] },
  { name: "Extension triceps au-dessus de la tête", group: "Triceps", zone: null, equipment: "Poulie", category: "isolation", how: "Bras près des oreilles, descends derrière la tête puis tends.", variants: ["corde", "barre", "1 bras"], alias: /overhead|au-dessus de la tete|barre au front|skull|katana|nuque haltere/, needs: [["cable_station", "low_row"]] },
  { name: "Dips machine", group: "Triceps", zone: null, equipment: "Machine", category: "compose", how: "Épaules basses, coudes vers l'arrière, pousse vers le bas.", alias: /\bdips?\b/, needs: [["dip_machine"]] },
  { name: "Flexion du poignet", group: "Avant-bras", zone: null, equipment: "Poulie", category: "isolation", how: "Avant-bras posés, enroule le poignet vers toi.", variants: ["1 bras"], alias: /curl (de )?poignet|wrist curl|flexion.*poignet/, needs: [["cable_station", "low_row", "dumbbells"]] },
  { name: "Extension du poignet", group: "Avant-bras", zone: null, equipment: "Poulie", category: "isolation", how: "Paumes vers le bas, relève le dos de la main.", variants: ["1 bras"], alias: /extension.*poignet|wrist extension/, needs: [["cable_station", "low_row", "dumbbells"]] },

  // Jambes
  { name: "Presse à cuisses", group: "Quadriceps", zone: null, equipment: "Machine", category: "compose", how: "Pieds au milieu du plateau, descends tant que le bas du dos reste collé.", variants: ["pieds bas", "1 jambe"], alias: /presse|leg press/, needs: [["leg_press"]] },
  { name: "Hack squat", group: "Quadriceps", zone: null, equipment: "Machine", category: "compose", how: "Dos plaqué, laisse les genoux avancer, descends le plus bas que tu contrôles.", variants: ["pieds bas"], alias: /hack/, needs: [["hack_squat"]] },
  { name: "Squat guidé", group: "Quadriceps", zone: null, equipment: "Smith machine", category: "compose", how: "Pieds un peu devant la barre, descends en contrôlant.", variants: ["pieds avancés"], alias: /squat.*(smith|guide)|smith.*squat|\bsquat\b/, needs: [["smith"]] },
  { name: "Pendulum squat", group: "Quadriceps", zone: null, equipment: "Machine", category: "compose", how: "Dos plaqué, descends jusqu'en bas sans rebondir.", alias: /pendul/, needs: [["pendulum_squat"]] },
  { name: "Belt squat", group: "Quadriceps", zone: null, equipment: "Machine", category: "compose", how: "La charge est à la ceinture, garde le buste droit.", alias: /belt squat/, needs: [["belt_squat"]] },
  { name: "Leg extension", group: "Quadriceps", zone: null, equipment: "Machine", category: "isolation", how: "Genoux dans l'axe de la machine, tends jusqu'au bout et retiens la descente.", variants: ["1 jambe"], alias: /leg extension|extensions? (de )?jambes?/, needs: [["leg_extension"]] },
  { name: "Leg curl assis", group: "Ischio-jambiers", zone: null, equipment: "Machine", category: "isolation", how: "Cuisses bien bloquées, buste penché en avant, plie jusqu'au bout.", variants: ["1 jambe"], alias: /leg curl|nordic|glute-ham|ghr/, needs: [["leg_curl_seated"]] },
  { name: "Leg curl allongé", group: "Ischio-jambiers", zone: null, equipment: "Machine", category: "isolation", how: "Hanches collées au banc, ramène les talons vers les fesses.", variants: ["1 jambe"], alias: /leg curl (couche|allonge|debout)|lying leg curl/, needs: [["leg_curl_lying", "leg_curl_standing"]] },
  { name: "Soulevé de terre roumain", group: "Ischio-jambiers", zone: null, equipment: "Barre", category: "compose", how: "Recule les fesses, dos plat, descends jusqu'à sentir l'arrière des cuisses.", variants: ["guidé", "haltères", "1 jambe"], alias: /souleve de terre|romanian|roumain|\brdl\b|deadlift|good morning|jambes tendues/, needs: [["barbell", "smith", "dumbbells"]] },
  { name: "Hip thrust", group: "Fessiers", zone: null, equipment: "Machine", category: "compose", how: "Menton rentré, monte le bassin et serre les fesses en haut.", variants: ["guidé", "1 jambe"], alias: /hip ?th?rust|glute bridge|pont fessier/, needs: [["hip_thrust_machine", "smith", "barbell"]] },
  { name: "Presse à cuisses pieds hauts", group: "Fessiers", zone: null, equipment: "Machine", category: "compose", how: "Pieds en haut du plateau, descends les genoux vers la poitrine.", variants: ["1 jambe"], alias: /(presse|leg press).*pieds? hauts?/, needs: [["leg_press"]] },
  { name: "Fente bulgare", group: "Fessiers", zone: null, equipment: "Smith machine", category: "compose", how: "Pied arrière sur le banc, buste un peu penché, descends droit.", variants: ["haltères"], alias: /fente|bulgar|lunge|split squat|step-?up/, needs: [["smith", "dumbbells"], BENCH] },
  { name: "Extension de hanche", group: "Fessiers", zone: null, equipment: "Machine", category: "isolation", how: "Au banc à lombaires, plie à la hanche et remonte en serrant les fesses.", variants: ["1 jambe"], alias: /hyperextension|extension (lombaire|de hanche|du dos)|back extension|pull-through|reverse hyper/, needs: [["back_extension", "ghd"]] },
  { name: "Kickback", group: "Fessiers", zone: null, equipment: "Poulie", category: "isolation", how: "Buste appuyé, pousse le talon vers l'arrière sans cambrer.", variants: ["machine"], alias: /^(?!.*triceps).*(kick-?back|donkey kick)/, needs: [["cable_station", "low_row", "glute_kickback_machine"]] },
  { name: "Abduction", group: "Fessiers", zone: null, equipment: "Machine", category: "isolation", how: "Ouvre les genoux le plus loin possible, retiens le retour.", variants: ["buste penché", "poulie"], alias: /abduct/, needs: [["abductor_machine", "cable_station"]] },
  { name: "Adduction", group: "Adducteurs", zone: null, equipment: "Machine", category: "isolation", how: "Pars bien ouvert, referme sans à-coup.", variants: ["poulie"], alias: /adduct/, needs: [["adductor_machine", "cable_station"]] },
  { name: "Mollets assis", group: "Mollets", zone: null, equipment: "Machine", category: "isolation", how: "Descends le talon au maximum, marque un temps en bas.", variants: ["1 jambe"], alias: /mollets? assis|seated calf/, needs: [["calf_seated"]] },
  { name: "Mollets debout", group: "Mollets", zone: null, equipment: "Machine", category: "isolation", how: "Jambes tendues, talons le plus bas possible, puis monte sur la pointe.", variants: ["à la presse", "1 jambe"], alias: /mollet|calf|calves/, needs: [["calf_standing", "calf_donkey", "leg_press", "smith"]] },

  // Abdominaux
  { name: "Crunch", group: "Abdominaux", zone: null, equipment: "Poulie", category: "isolation", how: "Enroule le buste vers le bassin, sans tirer avec les bras.", variants: ["machine", "corde"], alias: /crunch|releves? de jambes|abdo|toes to bar/, needs: [["cable_station", "ab_machine", "lat_pulldown"]] },
  { name: "Rotation du buste", group: "Abdominaux", zone: null, equipment: "Poulie", category: "isolation", how: "Bassin fixe, tourne le buste sans élan.", variants: ["machine"], alias: /rotation du buste|woodchopper|obliques|russian twist|pallof/, needs: [["cable_station", "ab_machine"]] },

  // Cardio
  { name: "Tapis", group: "Full Body / Cardio", zone: null, equipment: "Machine", category: "isolation", how: "Marche en pente ou course, à une allure que tu tiens.", variants: ["en pente"], alias: /tapis|treadmill|marche inclinee/, needs: [["treadmill"]] },
  { name: "Vélo", group: "Full Body / Cardio", zone: null, equipment: "Machine", category: "isolation", how: "Selle à hauteur de hanche, jambe presque tendue en bas.", alias: /velo|\bbike/, needs: [["bike"]] },
  { name: "Escalier", group: "Full Body / Cardio", zone: null, equipment: "Machine", category: "isolation", how: "Pose tout le pied, mains à peine posées.", alias: /stair|escalier/, needs: [["stair_climber"]] },
  { name: "Rameur", group: "Full Body / Cardio", zone: null, equipment: "Machine", category: "isolation", how: "Pousse d'abord avec les jambes, tire ensuite.", alias: /rameur|rowing machine/, needs: [["rower"]] },
  { name: "Elliptique", group: "Full Body / Cardio", zone: null, equipment: "Machine", category: "isolation", how: "Dos droit, pousse et tire avec les bras.", alias: /elliptique/, needs: [["elliptical"]] },

  // ── À la maison seulement ──────────────────────────────────────────────
  { name: "Développé haltères au sol", group: "Pectoraux", zone: null, equipment: "Haltères", category: "compose", how: "Dos au sol, descends jusqu'à poser les coudes.", needs: [["dumbbells"]], home: true },
  { name: "Pompes", group: "Pectoraux", zone: null, equipment: "Poids du corps", category: "compose", how: "Mains sur un meuble ou genoux au sol si besoin, corps bien droit.", alias: /pompe|push-?up/, needs: [], home: true },
  { name: "Tirage haltère", group: "Dos", zone: LAT, equipment: "Haltères", category: "compose", how: "Main libre en appui, tire le coude vers la hanche.", needs: [["dumbbells"]], home: true },
  { name: "Tirage élastique", group: "Dos", zone: LAT, equipment: "Élastique", category: "compose", how: "Élastique accroché devant toi, tire les coudes vers l'arrière.", needs: [["resistance_bands"]], home: true },
  // Sans rien chez soi, rien ne se tire : un sac à dos rempli de livres remplace l'haltère (25/12/2026).
  { name: "Tirage sac à dos", group: "Dos", zone: LAT, equipment: "Poids du corps", category: "compose", how: "Sac à dos rempli de livres, une main en appui sur une chaise, tire le coude vers la hanche.", needs: [], home: true },
  { name: "Développé épaules haltères", group: "Épaules", zone: null, equipment: "Haltères", category: "compose", how: "Dos droit, pousse au-dessus de la tête sans cambrer.", needs: [["dumbbells"]], home: true },
  { name: "Élévation latérale haltères", group: "Épaules", zone: null, equipment: "Haltères", category: "isolation", how: "Bras presque tendus, monte jusqu'à hauteur d'épaule.", needs: [["dumbbells"]], home: true },
  { name: "Curl haltères", group: "Biceps", zone: null, equipment: "Haltères", category: "isolation", how: "Coudes fixes, descends jusqu'aux bras tendus.", needs: [["dumbbells"]], home: true },
  { name: "Extension triceps haltère", group: "Triceps", zone: null, equipment: "Haltères", category: "isolation", how: "Bras près de l'oreille, descends derrière la tête puis tends.", needs: [["dumbbells"]], home: true },
  { name: "Squat gobelet", group: "Quadriceps", zone: null, equipment: "Haltères", category: "compose", how: "Haltère contre la poitrine, buste droit.", alias: /gobelet|goblet/, needs: [["dumbbells", "kettlebells"]], home: true },
  { name: "Squat sans charge", group: "Quadriceps", zone: null, equipment: "Poids du corps", category: "compose", how: "Descends en 3 secondes, remonte sans verrouiller.", alias: /air squat|squat (poids du corps|sans charge)/, needs: [], home: true },
  { name: "Soulevé de terre roumain haltères", group: "Ischio-jambiers", zone: null, equipment: "Haltères", category: "compose", how: "Recule les fesses, dos plat, haltères le long des jambes.", needs: [["dumbbells"]], home: true },
  { name: "Leg curl au sol", group: "Ischio-jambiers", zone: null, equipment: "Poids du corps", category: "isolation", how: "Sur le dos, talons sur une serviette qui glisse, ramène-les vers toi.", needs: [], home: true },
  { name: "Fente arrière", group: "Fessiers", zone: null, equipment: "Poids du corps", category: "compose", how: "Grand pas en arrière, buste un peu penché.", alias: /fentes? (avant|arriere|marchee)/, needs: [], home: true },
  { name: "Pont fessier", group: "Fessiers", zone: null, equipment: "Poids du corps", category: "compose", how: "Dos au sol, monte le bassin et serre les fesses.", variants: ["1 jambe", "haltère"], alias: /pont fessier|glute bridge/, needs: [], home: true },
  { name: "Abduction élastique", group: "Fessiers", zone: null, equipment: "Élastique", category: "isolation", how: "Élastique au-dessus des genoux, ouvre et retiens.", needs: [["resistance_bands"]], home: true },
  { name: "Mollets sur une marche", group: "Mollets", zone: null, equipment: "Poids du corps", category: "isolation", how: "Talon dans le vide, descends au maximum puis monte.", variants: ["1 jambe"], needs: [], home: true },
  { name: "Crunch au sol", group: "Abdominaux", zone: null, equipment: "Poids du corps", category: "isolation", how: "Enroule le haut du dos, sans tirer sur la nuque.", needs: [], home: true },
];

const plain = (v: string) => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

const BY_LENGTH = [...MOVEMENTS].sort((a, b) => b.name.length - a.name.length).map((m) => ({ m, key: plain(m.name) }));
// Les alias précis d'abord : « presse pieds hauts » avant « presse ».
const ALIASES = [
  "Presse à cuisses pieds hauts", "Leg curl allongé", "Tirage coudes ouverts", "Oiseau", "Extension triceps au-dessus de la tête", "Curl marteau", "Flexion du poignet",
  "Curl pupitre", "Développé incliné", "Pont fessier", "Squat gobelet", "Squat sans charge", "Fente arrière", "Mollets assis", "Mollets debout", "Hack squat", "Belt squat", "Pendulum squat", "Fente bulgare",
  "Rameur", "Dips machine",
];
const ORDERED = [...ALIASES.map((n) => MOVEMENTS.find((m) => m.name === n)!), ...MOVEMENTS.filter((m) => !ALIASES.includes(m.name))].filter((m) => m.alias);

/**
 * Le mouvement derrière un nom écrit librement : « Tirage vertical prise
 * serrée », « DC incliné smith » ou un ancien nom de la bibliothèque.
 */
export function movementOf(name: string | null | undefined): Movement | null {
  const n = plain(name ?? "").replace(/œ/g, "oe");
  if (!n) return null;
  const exact = BY_LENGTH.find(({ key }) => n === key || (n.startsWith(key) && /[\s,(]/.test(n[key.length])));
  // « Curl » ou « Crunch » au début d'un nom plus précis : l'alias précis l'emporte.
  const alias = ORDERED.find((m) => m.alias!.test(n));
  if (exact && (exact.key.length > 8 || n === exact.key || !alias)) return exact.m;
  return alias ?? exact?.m ?? null;
}

/** Le nom complet : le mouvement puis ses précisions. */
export function movementLabel(m: Movement, variants: readonly string[]): string {
  return [m.name, ...(m.variants ?? []).filter((v) => variants.includes(v))].join(" ");
}

/** Les précisions déjà dans le nom, ou null si le nom a été écrit à la main. */
export function variantsIn(name: string, m: Movement): string[] | null {
  const chosen = (m.variants ?? []).filter((v) => ` ${name} `.includes(` ${v} `));
  return movementLabel(m, chosen) === name.trim() ? chosen : null;
}

/** Les exercices de maison ne se montrent jamais dans une salle. */
export function isHomeMovement(name: string): boolean {
  return !!MOVEMENTS.find((m) => m.name === name)?.home;
}

// ── Rappel des mouvements d'une séance ─────────────────────────────────────

const PUSH = ["Développé horizontal", "Développé incliné", "Développé épaules", "Élévation latérale", "Extension triceps"];
const PULL = ["Tirage vertical", "Tirage horizontal", "Tirage coudes ouverts", "Oiseau", "Curl"];
const LEGS = ["Presse à cuisses", "Soulevé de terre roumain", "Leg extension", "Leg curl assis", "Mollets assis"];
const GLUTES = ["Hip thrust", "Presse à cuisses pieds hauts", "Soulevé de terre roumain", "Kickback", "Abduction"];
const UPPER = ["Développé horizontal", "Tirage vertical", "Développé épaules", "Tirage horizontal", "Élévation latérale", "Curl", "Extension triceps"];
const LOWER = ["Hip thrust", "Presse à cuisses", "Soulevé de terre roumain", "Leg extension", "Leg curl assis", "Mollets assis"];
const FULL = ["Presse à cuisses", "Tirage vertical", "Développé horizontal", "Hip thrust", "Tirage horizontal", "Leg curl assis", "Élévation latérale"];

const SESSIONS: [RegExp, string[]][] = [
  [/full|corps entier|tout le corps/, FULL],
  [/push|pouss/, PUSH],
  [/pull|tirage/, PULL],
  [/upper|\bhaut\b/, UPPER],
  [/lower|\bbas\b/, LOWER],
];
const PARTS: [RegExp, string[]][] = [
  [/\bpecs?\b|pector|poitrine|chest/, ["Développé horizontal", "Développé incliné", "Écarté"]],
  [/\bdos\b|back/, ["Tirage vertical", "Tirage horizontal", "Tirage coudes ouverts", "Pull-over"]],
  [/epaule|shoulder/, ["Développé épaules", "Élévation latérale", "Oiseau"]],
  [/\bbras\b|\barms?\b/, ["Curl", "Extension triceps", "Curl marteau", "Extension triceps au-dessus de la tête"]],
  [/bicep/, ["Curl", "Curl marteau"]],
  [/tricep/, ["Extension triceps", "Extension triceps au-dessus de la tête"]],
  [/fess|glute|booty/, GLUTES],
  [/\blegs?\b|jambe/, LEGS],
  [/quad|cuisse/, ["Presse à cuisses", "Hack squat", "Leg extension"]],
  [/ischio|hamstring/, ["Soulevé de terre roumain", "Leg curl assis"]],
  [/mollet/, ["Mollets assis", "Mollets debout"]],
  [/abdo|\babs\b/, ["Crunch", "Rotation du buste"]],
];

/** Les mouvements attendus d'après le nom de la séance (« Push », « Dos et biceps », « Haut 2 »). */
export function sessionMovements(label: string): string[] {
  const n = plain(label);
  const whole = SESSIONS.find(([re]) => re.test(n));
  if (whole) return whole[1];
  return [...new Set(PARTS.filter(([re]) => re.test(n)).flatMap(([, list]) => list))];
}

/** Le même rappel chez soi : ce qui remplace chaque mouvement de salle, haltères d'abord, puis sans rien. */
const AT_HOME: Record<string, string[]> = {
  "Développé horizontal": ["Développé haltères au sol", "Pompes"], "Développé incliné": ["Pompes"], "Écarté": [],
  "Développé épaules": ["Développé épaules haltères"], "Élévation latérale": ["Élévation latérale haltères"],
  "Extension triceps": ["Extension triceps haltère"], "Extension triceps au-dessus de la tête": ["Extension triceps haltère"],
  "Tirage vertical": ["Tirage haltère", "Tirage sac à dos"], "Tirage horizontal": ["Tirage élastique"], Curl: ["Curl haltères"], "Curl marteau": ["Curl haltères"],
  "Presse à cuisses": ["Squat gobelet", "Squat sans charge"], "Hack squat": ["Squat sans charge"], "Leg extension": ["Squat sans charge"],
  "Hip thrust": ["Pont fessier"], "Presse à cuisses pieds hauts": ["Fente arrière"], Abduction: ["Abduction élastique"],
  "Soulevé de terre roumain": ["Soulevé de terre roumain haltères"], "Leg curl assis": ["Leg curl au sol"], "Mollets assis": ["Mollets sur une marche"], "Mollets debout": ["Mollets sur une marche"], Crunch: ["Crunch au sol"],
};

/** Ce qu'il manque encore, parmi ce qui se fait là où elle s'entraîne. */
export function missingMovements(label: string, names: string[], possible?: ReadonlySet<string>): string[] {
  const have = new Set(names.map((n) => movementOf(n)?.name).filter(Boolean));
  const list = sessionMovements(label).flatMap((m) => {
    if (!possible || possible.has(m)) return [m];
    const home = (AT_HOME[m] ?? []).find((n) => possible.has(n));
    return home ? [home] : [];
  });
  return [...new Set(list)].filter((m) => !have.has(m));
}
