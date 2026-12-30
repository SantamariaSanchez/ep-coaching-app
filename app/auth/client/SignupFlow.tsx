"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { FIRST_SOURCE_KEY } from "@/lib/visit-tracking";
import { ChevronRight } from "lucide-react";
import Pic from "@/components/ui/Pic";
import PasswordInput from "@/components/ui/PasswordInput";
import { selfSignup } from "./actions";
import { auditPrefilled } from "@/lib/source-links";
import { readRememberedContact } from "@/lib/lead-contact";

const BARE: React.CSSProperties = {};

type Step = "info" | "choix";

export default function SignupFlow({ onLoginClick, onCreated }: { onLoginClick: () => void; onCreated: () => void }) {
  const t = useT();
  const router = useRouter();
  const searchParams = useSearchParams();
  const inviteCode = searchParams.get("coach") ?? undefined;
  // Item 41 : lien de parrainage /auth/client?ref=CODE, indépendant du code
  // coach ci-dessus — ne change jamais l'attribution, sert juste à créditer
  // qui a invité.
  const refCode = searchParams.get("ref") ?? undefined;
  // Source du lien suivi : dans l'URL, ou gardée par VisitBeacon depuis la
  // première page vue de l'onglet (ex. /s/linkedin → accueil → inscription).
  const origin = searchParams.get("src") ?? readFirstSource();
  const [step, setStep] = useState<Step>("info");
  const [coachBookingUrl, setCoachBookingUrl] = useState<string | null>(null);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  // Email et numéro déjà laissés pour débloquer un guide : pré-remplis ici,
  // après le montage (le stockage du navigateur n'existe pas côté serveur),
  // sans jamais écraser ce que la personne a commencé à taper.
  useEffect(() => {
    const known = readRememberedContact();
    if (!known) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- lecture unique du stockage local au montage
    setEmail((v) => v || known.email);
    setPhone((v) => v || known.phone);
  }, []);
  // Acceptation explicite des conditions : jamais pré-cochée, et vérifiée aussi
  // côté serveur (voir selfSignup) — une case cochée dans le navigateur ne
  // prouve rien face à une requête forgée.
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  // Consentement newsletter SÉPARÉ (2026-09-10) — jamais pré-coché : la
  // politique de confidentialité promet un consentement distinct de
  // l'acceptation des CGU pour la newsletter, voir selfSignup côté serveur.
  const [error, setError] = useState<string | null>(null);
  const [creatingAccount, setCreatingAccount] = useState(false);
  const [submitting, setSubmitting] = useState<string | null>(null); // "free" | "coaching" | null

  // Compté une fois par onglet, sans rien de ce qui est tapé : on saura si
  // les gens repartent devant le formulaire ou pendant (lib/visit-tracking.ts).
  function markStarted() {
    try {
      if (sessionStorage.getItem("ep-visit:debut")) return;
      sessionStorage.setItem("ep-visit:debut", "1");
      navigator.sendBeacon?.("/api/public/visit", new Blob([JSON.stringify({ path: "/auth/client/debut", ref: null, utm: origin })], { type: "application/json" }));
    } catch {
      // jamais bloquant
    }
  }

  async function handleCreateAccount(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    // Retour direct 2026-09-16 (repasse UX inscription) : un seul message
    // générique quel que soit le champ en cause forçait à relire tout le
    // formulaire pour deviner lequel corriger. Dit maintenant précisément
    // quel champ manque/est invalide, un à la fois (le plus utile en
    // premier).
    if (!fullName.trim()) {
      setError("Ton prénom est requis.");
      return;
    }
    if (!email.trim()) {
      setError("Ton email est requis.");
      return;
    }
    if (password.length < 8) {
      setError("Le mot de passe doit faire au moins 8 caractères.");
      return;
    }
    if (!acceptedTerms) {
      setError("Tu dois accepter les conditions d'utilisation pour créer ton compte.");
      return;
    }
    setCreatingAccount(true);
    try {
      const result = await selfSignup({ fullName, email, phone, password, inviteCode, refCode, acceptedTerms, origin });
      if ("error" in result) {
        setError(result.error);
        setCreatingAccount(false);
        return;
      }
      // Rien à choisir avant d'avoir vu l'appli : le coaching se propose sur
      // l'accueil. Seule une personne invitée par un coach garde le choix.
      if (!result.bookingUrl) {
        router.push("/dashboard/client");
        router.refresh();
        return;
      }
      setCoachBookingUrl(result.bookingUrl);
      setStep("choix");
      onCreated();
    } catch {
      setError("Une erreur est survenue. Réessaie.");
    }
    setCreatingAccount(false);
  }

  // Le compte existe déjà à ce stade (créé à l'étape précédente) : ces deux
  // choix ne font que rediriger, jamais perdre ce que la personne a saisi.
  function handleChoice(choice: "free" | "coaching") {
    setSubmitting(choice);
    if (choice === "coaching") {
      // Prénom et email déjà saisis : Calendly les affiche, on les redemande pas.
      // Invitée par un coach qui a son lien d'appel : on l'y envoie.
      window.location.href = coachBookingUrl ?? auditPrefilled(fullName, email);
    } else {
      router.push("/dashboard/client");
      router.refresh();
    }
  }

  if (step === "choix") {
    return (
      <div className="ep-auth-next">
        <button type="button" onClick={() => handleChoice("free")} disabled={submitting !== null}>
          <Pic name="haltere" size={52} />
          <span><b>{t("Commencer gratuitement")}</b><small>{t("Tes séances, tes repas, tes progrès, pendant 60 jours")}</small></span>
          <ChevronRight size={20} aria-hidden />
        </button>
        <button type="button" onClick={() => handleChoice("coaching")} disabled={submitting !== null}>
          <Pic name="messages" size={52} />
          <span><b>{t("Avoir un coach avec moi")}</b><small>{t("Ton Audit Stratégique, 30 min sans frais")}</small></span>
          <ChevronRight size={20} aria-hidden />
        </button>
      </div>
    );
  }

  return (
    <>
      <form method="post" onSubmit={handleCreateAccount} onChange={markStarted}>
        <label className="ep-af">
          <span>{t("Prénom")}</span>
          <input value={fullName} onChange={(e) => setFullName(e.target.value)} type="text" name="name" autoComplete="given-name" autoCapitalize="words" placeholder={t("Ton prénom")} />
        </label>
        <label className="ep-af">
          <span>{t("Email")}</span>
          <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" name="email" autoComplete="email" inputMode="email" autoCapitalize="none" placeholder={t("ton@email.com")} />
        </label>
        <label className="ep-af">
          <span>{t("Mot de passe")}<em>{password.length > 0 && password.length < 8 ? `${password.length}/8` : ""}</em></span>
          <PasswordInput value={password} onChange={(e) => setPassword(e.target.value)} placeholder={t("8 caractères minimum")} inputStyle={BARE} autoComplete="new-password" />
        </label>

        {/* Le compte gratuit est borné à 60 jours et comporte des limites
            réelles : c'est dit ici en clair, pas seulement dans un lien. */}
        <label className="ep-auth-ok">
          <input type="checkbox" checked={acceptedTerms} onChange={(e) => setAcceptedTerms(e.target.checked)} />
          <span>
            {t("J'accepte les")} <a href="/legal/cgu" target="_blank" rel="noopener noreferrer">{t("conditions d'utilisation")}</a>, <a href="/legal/cgv" target="_blank" rel="noopener noreferrer">{t("les CGV")}</a> {t("et la")} <a href="/legal/confidentialite" target="_blank" rel="noopener noreferrer">{t("politique de confidentialité")}</a>.
          </span>
        </label>

        {error && <p className="ep-auth-error" role="alert">{t(error)}</p>}

        <button type="submit" disabled={creatingAccount} className="ep-btn-primary">{creatingAccount ? t("Création du compte…") : t("Créer mon compte")}</button>
        <p className="ep-auth-fine">
          {t("Après 60 jours, ton accès s'arrête si tu ne prends pas d'accompagnement. Au bout de 60 jours sans ouvrir l'appli, ton compte est supprimé, avec 2 emails avant.")} {t("Newsletter comprise, tu te désinscris en 1 clic.")}
        </p>
      </form>
      <button type="button" className="ep-auth-link" onClick={onLoginClick}>{t("Déjà membre ?")} <b>{t("Me connecter")}</b></button>
    </>
  );
}

function readFirstSource(): string | undefined {
  try {
    return sessionStorage.getItem(FIRST_SOURCE_KEY) ?? undefined;
  } catch {
    return undefined;
  }
}
