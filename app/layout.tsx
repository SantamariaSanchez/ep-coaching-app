import VisitBeacon from "@/components/VisitBeacon";
import StaleBuildGuard from "@/components/StaleBuildGuard";
import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import AccessibilityMotionConfig from "@/components/ui/AccessibilityMotionConfig";
import { ACCESSIBILITY_INIT_SCRIPT } from "@/lib/accessibility";
import { AMBIANCE_INIT_SCRIPT } from "@/lib/theme-color";
import ConfirmDialogProvider from "@/components/ui/ConfirmDialogProvider";
import NavTrailTracker from "@/components/ui/NavTrailTracker";
import "./globals.css";
import { APP_URL } from "@/lib/app-url";

// Polices servies depuis le dépôt (polices variables latin, mêmes fichiers
// que Google Fonts) : next/font/google fait échouer le build Turbopack par
// intermittence (« next/font/google queries have exactly one entry »).
const montserrat = localFont({
  src: "./fonts/montserrat-latin.woff2",
  variable: "--font-montserrat",
  weight: "400 900",
  // Un seul mot sous le logo : chargée quand il s'affiche, jamais avant.
  preload: false,
});

// Inter : police du texte de l'appli (lisibilité des petits corps sur mobile).
// Montserrat reste pour le logo et quelques titres de marque.
const inter = localFont({
  src: "./fonts/inter-latin.woff2",
  variable: "--font-inter",
  weight: "100 900",
});

const playfair = localFont({
  src: [
    { path: "./fonts/playfair-latin.woff2", style: "normal", weight: "400 700" },
    { path: "./fonts/playfair-latin-italic.woff2", style: "italic", weight: "400 700" },
  ],
  variable: "--font-playfair",
  preload: false,
});

const SITE_TITLE = "EP Coaching";
const SITE_DESCRIPTION =
  "Ton programme, tes repas et tes progrès dans une seule appli, faits pour ton objectif et ta semaine. 60 jours gratuits, sans carte bancaire.";

const LAUNCH_SCREENS = [
  [375, 667, 2], [375, 812, 3], [390, 844, 3], [393, 852, 3], [402, 874, 3], [414, 896, 2], [414, 896, 3],
  [428, 926, 3], [430, 932, 3], [440, 956, 3], [820, 1180, 2], [1024, 1366, 2],
] as const;

export const metadata: Metadata = {
  metadataBase: new URL(APP_URL),
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  manifest: "/manifest.json?v=2412",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "EP",
    // Logo plein écran au lancement sur iPhone (scripts/build-logo.py).
    startupImage: LAUNCH_SCREENS.map(([w, h, d]) => ({
      url: `/brand/launch-${w}x${h}@${d}.jpg?v=2412`,
      media: `(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${d}) and (orientation: portrait)`,
    })),
  },
  icons: {
    apple: [{ url: "/brand/ep-apple.png?v=2412", sizes: "180x180" }],
    icon: [
      { url: "/brand/ep-192.png?v=2412", sizes: "192x192", type: "image/png" },
      { url: "/brand/ep-512.png?v=2412", sizes: "512x512", type: "image/png" },
    ],
  },
  openGraph: {
    type: "website",
    locale: "fr_FR",
    url: APP_URL,
    siteName: SITE_TITLE,
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [{ url: "/og-image.jpg", width: 1200, height: 630, alt: "EP Coaching" }],
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: ["/og-image.jpg"],
  },
};

export const viewport: Viewport = {
  themeColor: "#FDF5F6",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  // maximumScale seul ne suffit pas : Safari iOS zoome quand même au focus
  // d'un champ, puis dézoome à la perte du focus (déjà limité en forçant
  // 16px sur les champs mobiles dans globals.css, mais ça reste fragile —
  // un futur champ oublié reproduirait le bug). userScalable=false coupe le
  // zoom entièrement, dans une appli ce n'est pas un site de contenu où le
  // zoom d'accessibilité est attendu.
  userScalable: false,
};

// Garder le doigt appuyé sur un lien ou une image n'ouvre jamais le menu du
// navigateur (« Ouvrir dans un nouvel onglet »). La sélection de texte, elle,
// est coupée dans app/globals.css (@media pointer: coarse).
const NO_TOUCH_MENU_SCRIPT = `document.addEventListener("contextmenu",function(e){var t=e.target;if(e.pointerType==="touch"&&!(t&&t.closest&&t.closest("input,textarea,[contenteditable],.ep-selectable")))e.preventDefault()});`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // suppressHydrationWarning : le script de <head> peut poser
    // data-text-scale / data-reduce-motion sur <html> avant l'hydratation
    // (Paramètres > Accessibilité), le DOM doit alors l'emporter.
    <html lang="fr" data-theme="douce" data-accent="rose" className={`${montserrat.variable} ${inter.variable} ${playfair.variable} h-full`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: ACCESSIBILITY_INIT_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: AMBIANCE_INIT_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: NO_TOUCH_MENU_SCRIPT }} />
      </head>
      <body className="min-h-full">
        {/* "Mouvement réduit" (app/globals.css) couvre déjà les animations
            CSS (classes .animate-*, transitions Tailwind) via
            @media (prefers-reduced-motion: reduce), mais Framer Motion ne
            lit jamais cette media query de lui-même : les 5 endroits qui
            l'utilisent (assistant de création programme/repas, questionnaire
            + tour d'onboarding, pastille active de la nav) continuaient à
            faire glisser/translater leur contenu même pour qui a explicitement
            demandé moins de mouvement au niveau OS (motion sickness, trouble
            vestibulaire) — un seul point de réglage ici plutôt que 5 fixes
            dispersés. reducedMotion="user" est l'API native de Framer Motion
            pour ça : elle respecte la préférence système en temps réel et
            neutralise transforms/layout animations (translateX, la pastille
            de nav qui glisse via layoutId) tout en gardant les fondus
            d'opacité, exactement la même doctrine que le bloc CSS existant.
            AccessibilityMotionConfig force en plus le mode réduit quand il
            est activé dans Paramètres > Accessibilité. */}
        {/* Fil des pages vues dans l'onglet, pour les boutons « Retour » (lib/nav-trail.ts). */}
        <NavTrailTracker />
        {/* Visites des pages publiques, sans cookie (lib/visit-tracking.ts). */}
        <VisitBeacon />
        {/* Appli rouverte après une mise à jour : rechargement propre (lib/stale-build.ts). */}
        <StaleBuildGuard />
        <AccessibilityMotionConfig>
          <ConfirmDialogProvider>{children}</ConfirmDialogProvider>
        </AccessibilityMotionConfig>
      </body>
    </html>
  );
}
