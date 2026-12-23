"use client";

import Glyph from "@/components/ui/Glyph";
import { useT } from "@/components/i18n/I18nProvider";
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { FIRST_SOURCE_KEY } from "@/lib/visit-tracking";
import { ChevronRight, Dumbbell, PhoneCall } from "lucide-react";
import PasswordInput from "@/components/ui/PasswordInput";
import { selfSignup } from "./actions";
import { prequalPrefill } from "@/lib/prequal-prefill";
import { readRememberedContact } from "@/lib/lead-contact";

// Avant de reserver un appel, le prospect passe par un questionnaire de
// prequalification — plus de lien Calendly direct.
const PREQUALIFICATION_URL = "https://ep-coaching-formulaires.vercel.app/prequalification";

const inputStyle: React.CSSProperties = {
  width: "100%",
  background: "rgba(var(--ep-shade-rgb),0.4)",
  border: "1px solid rgba(var(--ep-accent-rgb),0.15)",
  borderRadius: 8,
  color: "var(--ep-ink)",
  padding: "11px 14px",
  fontFamily: "var(--font-inter,'Inter'),system-ui,sans-serif",
  fontWeight: 500,
  fontSize: 14,
  outline: "none",
};

const labelStyle: React.CSSProperties = {
  display: "block",
  fontSize: 13,
  fontWeight: 600,
  color: "rgba(var(--ep-ink-rgb),0.75)",
  marginBottom: 7,
};

type Step = "info" | "choix";

export default function SignupFlow({ onLoginClick }: { onLoginClick: () => void }) {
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

  async function handleCreateAccount(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    // Retour direct 2026-09-16 (repasse UX inscription) : un seul message
    // générique quel que soit le champ en cause forçait à relire tout le
    // formulaire pour deviner lequel corriger. Dit maintenant précisément
    // quel champ manque/est invalide, un à la fois (le plus utile en
    // premier).
    if (!fullName.trim()) {
      setError("Ton prénom et nom sont requis.");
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
      setCoachBookingUrl(result.bookingUrl ?? null);
      setStep("choix");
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
      // Coordonnées déjà saisies : transmises dans le fragment (jamais envoyé
      // à un serveur ni journalisé) pour ne pas les redemander au formulaire.
      // Invitée par un coach qui a son lien d'appel : on l'y envoie.
      window.location.href = coachBookingUrl ?? `${PREQUALIFICATION_URL}#${prequalPrefill(fullName, email, phone)}`;
    } else {
      router.push("/dashboard/client");
      router.refresh();
    }
  }

  return (
    <div>
      {step === "info" && (
        <form method="post" onSubmit={handleCreateAccount} className="animate-fade-up" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ marginBottom: 2 }}>
            <h2 style={{ fontWeight: 700, fontSize: 19, color: "var(--ep-ink)", letterSpacing: "-0.02em", margin: "0 0 4px" }}>
              {t("Crée ton compte")}
            </h2>
            <p style={{ fontSize: 12.5, color: "var(--ep-muted)", margin: 0, lineHeight: 1.5 }}>
              {t("Accès immédiat à ton entraînement, ta nutrition et ton suivi de progression. Gratuit pendant 60 jours, en 30 secondes.")}
            </p>
          </div>
          <div>
            <label style={labelStyle}>{t("Prénom et nom")}</label>
            <input value={fullName} onChange={(e) => setFullName(e.target.value)} type="text" name="name" autoComplete="name" autoCapitalize="words" placeholder={t("Ton prénom et nom")} aria-label={t("Ton prénom et nom")} style={inputStyle} />
          </div>
          <div>
            <label style={labelStyle}>{t("Email")}</label>
            <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" name="email" autoComplete="email" inputMode="email" autoCapitalize="none" placeholder={t("ton@email.com")} aria-label={t("ton@email.com")} style={inputStyle} />
          </div>
          <div>
            <label style={labelStyle}>{t("Téléphone (optionnel)")}</label>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} type="tel" name="tel" autoComplete="tel" inputMode="tel" placeholder="06 12 34 56 78" aria-label="Téléphone" style={inputStyle} />
          </div>
          <div>
            <label style={labelStyle}>{t("Mot de passe")}</label>
            <PasswordInput
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              inputStyle={inputStyle}
              autoComplete="new-password"
            />
            {/* Retour direct 2026-09-16 : le seuil de 8 caractères n'était
                visible qu'après un premier échec de soumission. Le dire
                avant évite cet aller-retour, surtout ici où la promesse
                affichée juste au-dessus est "en 30 secondes". */}
            <p style={{ fontSize: 11, color: "var(--ep-muted)", margin: "6px 0 0" }}>
              {t("8 caractères minimum.")}
            </p>
          </div>

          {/* Acceptation des conditions. Le compte gratuit est borné à 60 jours
              et comporte des limites réelles : c'est dit ici en clair, pas
              seulement dans un lien que personne n'ouvre. */}
          <label
            style={{
              display: "flex", alignItems: "flex-start", gap: 10, cursor: "pointer",
              padding: "12px 14px", borderRadius: 8,
              background: acceptedTerms ? "rgba(var(--ep-ink-rgb),0.06)" : "rgba(var(--ep-ink-rgb),0.03)",
              border: `1px solid ${acceptedTerms ? "rgba(var(--ep-accent-rgb),0.3)" : "rgba(var(--ep-ink-rgb),0.08)"}`,
              transition: "background 160ms ease, border-color 160ms ease",
            }}
          >
            <input
              type="checkbox"
              checked={acceptedTerms}
              onChange={(e) => setAcceptedTerms(e.target.checked)}
              style={{ width: 17, height: 17, marginTop: 1, accentColor: "var(--ep-accent)", flexShrink: 0, cursor: "pointer" }}
            />
            <span style={{ fontSize: 11.5, lineHeight: 1.5, color: "var(--ep-muted)" }}>
              {t("J'accepte les")}{" "}
              <a href="/legal/cgu" target="_blank" rel="noopener noreferrer" style={{ color: "var(--ep-accent)", fontWeight: 700 }}>
                {t("conditions d'utilisation")}
              </a>
              ,{" "}
              <a href="/legal/cgv" target="_blank" rel="noopener noreferrer" style={{ color: "var(--ep-accent)", fontWeight: 700 }}>
                {t("les CGV")}
              </a>{" "}
              {t("et la")}{" "}
              <a href="/legal/confidentialite" target="_blank" rel="noopener noreferrer" style={{ color: "var(--ep-accent)", fontWeight: 700 }}>
                {t("politique de confidentialité")}
              </a>
              {t(". Je comprends que le compte gratuit dure 60 jours, qu'il est suspendu ensuite si je ne prends pas d'accompagnement, et qu'un compte laissé sans connexion pendant 60 jours est supprimé.")}{" "}
              {t("Tu recevras aussi la newsletter, désinscription en un clic dans chaque e-mail.")}
            </span>
          </label>

          {error && (
            <div style={{
              padding: "12px 16px",
              background: "rgba(var(--ep-accent-rgb),0.08)", border: "1px solid rgba(var(--ep-accent-rgb),0.25)",
              borderRadius: 8, fontSize: 13, color: "var(--ep-pink)",
            }}>
              <Glyph value="⚠" /> {t(error)}
            </div>
          )}

          <button type="submit" disabled={creatingAccount} className="ep-btn-primary" style={{ width: "100%", minHeight: 50, marginTop: 4 }}>
            {creatingAccount ? t("Création du compte…") : t("Créer mon compte")}
          </button>
        </form>
      )}

      {step === "choix" && (
        <div className="animate-fade-up" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div>
            <h2 style={{ fontWeight: 700, fontSize: 19, color: "var(--ep-ink)", letterSpacing: "-0.02em", margin: "0 0 4px" }}>
              {t("Compte créé")}
            </h2>
            <p style={{ fontSize: 13, color: "var(--ep-muted)", margin: 0 }}>
              {t("Ton espace est prêt. Commence à ton rythme, ou fais-toi accompagner.")}
            </p>
          </div>

          <button
            type="button"
            onClick={() => handleChoice("free")}
            disabled={submitting !== null}
            style={{
              display: "flex", alignItems: "center", gap: 12,
              padding: "16px 18px", borderRadius: 12,
              border: "1px solid rgba(var(--ep-ink-rgb),0.3)",
              background: "rgba(var(--ep-ink-rgb),0.1)",
              color: "var(--ep-ink)", cursor: "pointer", textAlign: "left",
            }}
          >
            <Dumbbell size={20} style={{ color: "var(--ep-ink)", flexShrink: 0 }} strokeWidth={1.8} />
            <span style={{ flex: 1 }}>
              <span style={{ display: "block", fontWeight: 700, fontSize: 14 }}>{t("Commencer gratuitement")}</span>
              <span style={{ display: "block", fontSize: 11, color: "var(--ep-muted)", marginTop: 2 }}>
                {t("Tes séances, ta nutrition, ton suivi, pendant 60 jours")}
              </span>
            </span>
            {submitting === "free" ? (
              <div style={{ width: 16, height: 16, border: "2px solid var(--ep-ink)", borderTopColor: "transparent", borderRadius: "50%" }} className="animate-spin" />
            ) : (
              <ChevronRight size={16} style={{ color: "var(--ep-ink)" }} />
            )}
          </button>

          <div style={{ display: "flex", alignItems: "center", gap: 10, margin: "2px 0" }}>
            <div style={{ flex: 1, height: 1, background: "rgba(var(--ep-ink-rgb),0.08)" }} />
            <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.15em", color: "var(--ep-muted)", textTransform: "uppercase" }}>{t("ou")}</span>
            <div style={{ flex: 1, height: 1, background: "rgba(var(--ep-ink-rgb),0.08)" }} />
          </div>

          <button
            type="button"
            onClick={() => handleChoice("coaching")}
            disabled={submitting !== null}
            style={{
              display: "flex", alignItems: "center", gap: 12,
              padding: "16px 18px", borderRadius: 12,
              border: "1px solid rgba(var(--ep-accent-rgb),0.45)",
              background: "rgba(var(--ep-accent-rgb),0.12)",
              color: "var(--ep-ink)", cursor: "pointer", textAlign: "left",
            }}
          >
            <PhoneCall size={18} style={{ color: "var(--ep-accent)", flexShrink: 0 }} strokeWidth={1.8} />
            <span style={{ flex: 1 }}>
              <span style={{ display: "block", fontWeight: 700, fontSize: 14 }}>{t("Avoir un coach avec moi")}</span>
              <span style={{ display: "block", fontSize: 11, color: "var(--ep-muted)", marginTop: 2 }}>
                {t("Ton Audit Stratégique, 30 min sans frais")}
              </span>
            </span>
            {submitting === "coaching" ? (
              <div style={{ width: 16, height: 16, border: "2px solid var(--ep-accent)", borderTopColor: "transparent", borderRadius: "50%" }} className="animate-spin" />
            ) : (
              <ChevronRight size={16} style={{ color: "rgba(var(--ep-accent-rgb),0.6)" }} />
            )}
          </button>
        </div>
      )}

      {step === "info" && (
        <button
          type="button"
          onClick={onLoginClick}
          style={{
            display: "block", width: "100%", textAlign: "center",
            marginTop: 8, minHeight: 44, background: "none", border: "none",
            color: "var(--ep-muted)", fontSize: 14, fontWeight: 600, cursor: "pointer",
          }}
        >
          {t("Déjà membre ?")}{" "}<span style={{ color: "var(--ep-accent)" }}>{t("Me connecter")}</span>
        </button>
      )}
    </div>
  );
}

function readFirstSource(): string | undefined {
  try {
    return sessionStorage.getItem(FIRST_SOURCE_KEY) ?? undefined;
  } catch {
    return undefined;
  }
}
