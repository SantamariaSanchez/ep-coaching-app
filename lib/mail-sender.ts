// Qui envoie les mails de l'appli, à un seul endroit (26/12/2026).
// Gmail demande que le domaine qui signe soit celui de l'adresse d'envoi : un
// « gmail.com » envoyé par Brevo ne peut pas l'être. Le jour où le domaine est
// relié et vérifié dans Brevo, mettre MAIL_FROM_EMAIL dans Vercel suffit.
// Les réponses arrivent toujours dans la boîte d'Emmanuel.

export const REPLY_TO = "peccoux.manu@gmail.com";

/** Une adresse mal écrite dans les réglages ne doit jamais bloquer un envoi. */
export function cleanMailFrom(raw: string | undefined): string {
  const v = raw?.trim().toLowerCase();
  return v && /^[a-z0-9._+-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(v) ? v : REPLY_TO;
}

export const MAIL_SENDER = { name: "EP Coaching", email: cleanMailFrom(process.env.MAIL_FROM_EMAIL) };
