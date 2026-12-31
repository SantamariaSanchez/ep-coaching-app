import type { NextConfig } from "next";
import { hostRedirects } from "./lib/app-url";

// En-têtes de sécurité appliqués à toutes les réponses. Objectif principal :
// réduire la surface de vol du cookie de session (lisible en JS, voir
// lib/auth-cookies.ts pour le détail du compromis).
//
// La CSP reste volontairement permissive sur script-src / connect-src : Next.js
// injecte des scripts inline et l'app parle à Supabase, Stripe et Brevo. Poser
// un script-src strict demanderait une CSP à nonce, à faire dans un second
// temps. Les directives ci-dessous sont, elles, sans risque de régression et
// bloquent de vrais vecteurs d'escalade (iframe piégée, balise base injectée,
// plugin, formulaire détourné vers un domaine tiers).
const CONTENT_SECURITY_POLICY = [
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "object-src 'none'",
  "form-action 'self'",
  "upgrade-insecure-requests",
].join("; ");

const SECURITY_HEADERS = [
  { key: "Content-Security-Policy", value: CONTENT_SECURITY_POLICY },
  // Force le HTTPS : le cookie de session ne peut plus repartir en clair.
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "geolocation=(self), browsing-topics=()" },
];

const nextConfig: NextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  // Pages gardées en mémoire 3 min : un onglet déjà vu s'ouvre sans attendre.
  // Le même réglage avait été retiré en septembre (« je coche, ça se
  // décoche ») : components/ui/InstantNav.tsx vide maintenant cette mémoire à
  // chaque écriture, ce que Next ne fait pas seul.
  experimental: {
    staleTimes: { dynamic: 180, static: 300 },
    // Next.js limite le corps d'une Server Action à 1 Mo par défaut —
    // beaucoup trop bas dès qu'un formulaire envoie une photo (onboarding,
    // photos de progression, check-in...). Une photo de téléphone fait
    // souvent 3 à 10 Mo : au-dessus de la bague, la requête est rejetée
    // après avoir uploadé tout le payload sur une connexion mobile, ce qui
    // se traduit par une longue attente puis un échec silencieux côté
    // utilisateur (bug remonté sur l'onboarding, mais qui touchait
    // potentiellement tous les envois de plusieurs photos à la fois).
    // Complété côté client par une compression des photos avant envoi (voir
    // lib/image-compress.ts), cette limite plus haute sert surtout de filet
    // pour les cas où la compression échoue.
    serverActions: {
      bodySizeLimit: "15mb",
    },
  },
  async redirects() {
    return hostRedirects();
  },
  async headers() {
    // Les illustrations et le logo ne changent presque jamais : gardés 7 jours
    // sur l'appareil au lieu d'être redemandés à chaque écran.
    const keep = [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=2592000" }];
    return [
      { source: "/:path*", headers: SECURITY_HEADERS },
      { source: "/pics/:path*", headers: keep },
      { source: "/brand/:path*", headers: keep },
    ];
  },
};

export default nextConfig;
