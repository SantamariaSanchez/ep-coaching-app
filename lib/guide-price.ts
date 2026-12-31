// Le prix d'un guide, seul endroit où il s'écrit (lib/guide-sale.ts l'encaisse).
export const GUIDE_PRICE_CENTS = 1000;
export const GUIDE_PRICE_LABEL = "10 €";
/** Dite dans la description d'un reel qui demande un numéro : le prix avant le lien. */
export const GUIDE_PRICE_LINE = `Le guide est à ${GUIDE_PRICE_LABEL}, je t'envoie le lien en message.`;

/** `leads.source` : l'email est laissé, le guide n'est pas payé. Il ne s'ouvre donc pas. */
export const GUIDE_PENDING_SOURCE = "guide_a_payer";
export const GUIDE_BOUGHT_SOURCE = "guide_achete";
