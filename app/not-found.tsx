import Link from "next/link";

// MASTERCLASS.md Axe H : même constat que error.tsx, mais pour les URLs
// inexistantes (route mal tapée, lien cassé, ancienne ressource supprimée).
// Sans ce fichier, Next.js sert sa page 404 générique par défaut.
// Design sobre (2026-12-09) : pas de carte flottante, pas d'icône en
// pastille, pas de micro-titre en majuscules. Un gros chiffre, une phrase,
// un bouton.
export default function NotFound() {
  return (
    <main
      style={{
        minHeight: "100dvh",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        padding: "24px 24px 64px",
        maxWidth: 440,
        margin: "0 auto",
      }}
    >
      <p
        style={{
          fontSize: 72,
          fontWeight: 900,
          lineHeight: 1,
          letterSpacing: "-0.04em",
          color: "var(--ep-accent)",
          margin: "0 0 16px",
        }}
      >
        404
      </p>
      <h1
        style={{
          fontSize: 24,
          fontWeight: 800,
          color: "var(--ep-strong)",
          letterSpacing: "-0.02em",
          margin: "0 0 10px",
        }}
      >
        Cette page n&apos;existe pas.
      </h1>
      <p
        style={{
          fontSize: 15,
          color: "rgba(var(--ep-ink-rgb),0.65)",
          lineHeight: 1.6,
          margin: "0 0 28px",
        }}
      >
        Le lien est cassé ou la page a bougé.
      </p>
      <Link href="/" className="ep-btn-primary" style={{ alignSelf: "flex-start" }}>
        Retour à l&apos;accueil
      </Link>
    </main>
  );
}
