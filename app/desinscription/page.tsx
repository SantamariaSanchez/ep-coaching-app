import type { Metadata } from "next";
import { verifyUnsubscribeToken } from "@/lib/email-unsubscribe";
import { setMarketingEmailPreference } from "./actions";

export const metadata: Metadata = {
  title: "Préférences email EP Coaching",
  robots: { index: false, follow: false },
};

const MESSAGES: Record<string, string> = {
  desinscrit: "C'est fait : tu ne recevras plus nos emails d'information (newsletter, relances, suggestions).",
  reinscrit: "C'est noté : tu recevras de nouveau nos emails d'information.",
  invalide: "Ce lien n'est pas valide. Utilise le lien reçu dans ton dernier email, ou écris-nous.",
  erreur: "Ta demande n'a pas pu être enregistrée. Réessaie dans un moment, ou écris-nous.",
};

export default async function DesinscriptionPage({
  searchParams,
}: {
  searchParams: Promise<{ u?: string; t?: string; etat?: string }>;
}) {
  const { u = "", t = "", etat } = await searchParams;
  const valid = !!u && verifyUnsubscribeToken(u, t);
  const message = etat ? MESSAGES[etat] : null;

  return (
    <main className="min-h-screen bg-(--ep-bg) text-(--ep-ink) flex items-center justify-center px-4 py-16">
      <div className="w-full max-w-md bg-(--ep-s1) border border-(--ep-line)/25 rounded-2xl p-6">
        <h1 className="text-lg font-bold text-(--ep-strong) mb-2">Tes emails EP Coaching</h1>
        {message && <p className="text-sm text-(--ep-ink)/80 mb-4" role="status">{message}</p>}
        {!valid ? (
          !message && <p className="text-sm text-(--ep-ink)/70">{MESSAGES.invalide}</p>
        ) : (
          <>
            <p className="text-sm text-(--ep-ink)/70 mb-5">
              Tu peux arrêter les emails d&apos;information : newsletter, relances et suggestions. Les emails
              liés à la sécurité de ton compte et à ton abonnement continuent d&apos;arriver.
            </p>
            <form action={setMarketingEmailPreference} className="flex flex-col gap-2">
              <input type="hidden" name="u" value={u} />
              <input type="hidden" name="t" value={t} />
              {etat !== "desinscrit" ? (
                <button
                  name="action"
                  value="unsubscribe"
                  className="min-h-[44px] rounded-xl bg-(--ep-accent) text-(--ep-on-accent) text-sm font-bold px-4"
                >
                  Ne plus recevoir ces emails
                </button>
              ) : (
                <button
                  name="action"
                  value="resubscribe"
                  className="min-h-[44px] rounded-xl border border-(--ep-line)/30 text-sm font-bold px-4 text-(--ep-ink)/80"
                >
                  Finalement, je veux les recevoir
                </button>
              )}
            </form>
          </>
        )}
      </div>
    </main>
  );
}
