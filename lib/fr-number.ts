// Un nombre affiché : « 1 267 », jamais « 1267 ». Le séparateur du navigateur est
// une espace fine que notre police resserre jusqu'à la faire disparaître.
export const frNumber = (n: number, options?: Intl.NumberFormatOptions) => n.toLocaleString("fr-FR", options).replace(/\u202f/g, "\u00a0");
