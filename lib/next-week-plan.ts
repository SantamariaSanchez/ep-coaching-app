// « Quelque chose de prévu la semaine prochaine ? » était lu par le coach, et
// rien ne se passait dans l'appli. Une réponse ouvre 2 gestes déjà existants :
// décaler une séance, ou « Je pars ». « Non » et « RAS » n'ouvrent rien.
const NOTHING = /^(?:non+|no|nope|nan|rien|ras|r\.a\.s\.?|aucun(?:e)?|pas (?:vraiment|sp[ée]cialement|cette semaine|de souci|d'impr[ée]vu)|rien (?:de (?:pr[ée]vu|sp[ée]cial|particulier)|du tout|à signaler)|nothing|none|0|-|\/|x)[\s.!)]*$/iu;

export function hasSomethingPlanned(answer: string | null | undefined): boolean {
  const s = (answer ?? "").trim().replace(/’/g, "'");
  return s.length > 1 && !NOTHING.test(s);
}
