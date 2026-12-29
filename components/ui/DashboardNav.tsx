"use client";

import GlassTabBar from "@/components/ui/GlassTabBar";
import { MeProvider, MyFace } from "@/components/ui/MyAvatar";
import Link from "next/link";
import { hiddenSegments, showsCycle, type AppSetup, type Modules } from "@/lib/app-setup";
import { cleanPositioning, isPositioningDone } from "@/lib/positioning";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Home, Users, ClipboardCheck, Dumbbell, Apple,
  ClipboardList, TrendingUp, User, BookOpen,
  MessageCircle, GraduationCap, Activity, Watch,
  ListChecks, Heart, Trophy, HelpCircle, Crown, UtensilsCrossed, Video, SlidersHorizontal, UsersRound, NotebookPen, LifeBuoy,
  MessageSquareText, LibraryBig,
  Search, FlaskConical, CalendarDays, Droplet, MessageCircleQuestion,
  ArrowLeftRight, Settings, Shield, Mail, Sparkles,
  Wallet, Network, HeartPulse, Rocket, FileText, PhoneCall, Megaphone,
  BookOpenCheck, Award, Crosshair, BrainCircuit,
  MessageSquareHeart, type LucideIcon,
} from "lucide-react";
import { loadSupabase } from "@/lib/supabase-lazy";
import { EPLogo } from "@/components/ui/EPLogo";
import BackButton from "@/components/ui/BackButton";
import ActiveSessionBanner from "@/components/ui/ActiveSessionBanner";
import InstantNav from "@/components/ui/InstantNav";
import SurprisePop from "@/components/ui/SurprisePop";
import SwipeNavigator from "@/components/ui/SwipeNavigator";
import type { SwipeContext } from "@/lib/swipe-nav";
import CommandPalette from "@/components/ui/CommandPalette";
import { useT } from "@/components/i18n/I18nProvider";
import { useTypingInSession } from "@/components/client/session/useTypingInSession";

// ── Types ──────────────────────────────────────────────────────────────────────

type BadgeKey = "pending" | "messages" | "questions" | "clientsGroup";

export type TabItem = {
  label: string;
  icon: React.ElementType;
  href: string;
  matchSegments: string[];
  exactMatch?: boolean;
  badge?: BadgeKey;
  /** L'onglet de la personne : sa photo, comme sur Instagram ou YouTube. */
  me?: boolean;
};

export type SidebarGroup = {
  group: string;
  items: Array<{
    label: string;
    icon: React.ElementType;
    segment: string;
    badge?: BadgeKey;
    href?: string; // overrides the computed `${base}/${segment}` link
    locked?: boolean; // shows a small lock badge (premium teaser for free members)
    // Réservé aux clients coachés uniquement (checkin, tasks, live) : lock
    // affiché seulement pour les membres gratuits, jamais pour un client payant.
    freeLocked?: boolean;
  }>;
};

// ── Navigation data ─────────────────────────────────────────────────────────

// 5 onglets au plus. Le dernier est la personne, avec sa photo (29/12/2026,
// « aucune appli n'a, tout à droite, un truc Plus ») : ce qui n'a pas d'onglet
// est rangé dans son profil.
const CLIENT_TABS: TabItem[] = [
  {
    label: "Accueil",
    icon: Home,
    href: "/dashboard/client",
    matchSegments: [],
    exactMatch: true,
  },
  {
    label: "Séances",
    icon: Dumbbell,
    href: "/dashboard/client/program",
    matchSegments: ["program", "logbook", "performances", "exercises", "gyms"],
  },
  {
    label: "Suivi",
    icon: TrendingUp,
    href: "/dashboard/client/bilan",
    matchSegments: ["photos", "nutrition", "progress", "roadmap", "bilan", "steps", "tracking", "mindset", "agenda", "cycle", "semaine", "checkin"],
  },
  {
    label: "Coach",
    icon: MessageCircle,
    href: "/dashboard/client/messages",
    matchSegments: ["messages", "reminders", "tasks", "coach", "live"],
    badge: "messages",
  },
  {
    label: "Profil",
    icon: User,
    me: true,
    href: "/dashboard/client/plus",
    matchSegments: ["plus", "formations", "recettes", "science", "communaute", "abonnement", "profile", "parametres", "mon-appli", "notes", "aide", "claude"],
  },
];

const COACH_TABS: TabItem[] = [
  {
    label: "Accueil",
    icon: Home,
    href: "/dashboard/coach",
    matchSegments: [],
    exactMatch: true,
  },
  {
    label: "Clients",
    icon: Users,
    href: "/dashboard/coach/clients",
    matchSegments: ["clients", "programmation", "messages", "prioritaires", "mailing", "assistant", "inbox", "live"],
    badge: "clientsGroup",
  },
  {
    label: "Business",
    icon: Rocket,
    href: "/dashboard/coach/studio",
    matchSegments: ["studio", "formations", "admin/ventes", "compta"],
  },
  {
    label: "Suivi",
    icon: Activity,
    href: "/dashboard/coach/moi/bilan",
    matchSegments: ["moi"],
  },
  {
    label: "Profil",
    icon: User,
    me: true,
    href: "/dashboard/coach/plus",
    matchSegments: ["plus", "positionnement", "admin/equipe", "business", "mon-equipe", "documents", "masterclass", "moi/formations", "ressources", "recettes", "exercises", "gyms", "science", "contraintes", "communaute", "profile", "parametres", "mon-appli", "finance", "admin", "notes", "aide", "claude"],
    badge: "questions",
  },
];

export const COACH_SIDEBAR: SidebarGroup[] = [
  {
    group: "",
    items: [{ label: "Accueil", icon: Home, segment: "" }],
  },
  {
    group: "Clients",
    items: [
      { label: "Clients",  icon: Users,          segment: "clients",   badge: "pending" },
      { label: "Messages", icon: MessageCircle,  segment: "messages",  badge: "messages" },
      { label: "Live", icon: Video, segment: "live" },
    ],
  },
  {
    group: "Mon business",
    // Ordre par utilité (demande d'Emmanuel 2026-10-28) : le Studio
    // d'abord, c'est ce qu'il ouvre tous les jours ; « Business » sur mobile
    // ouvre le PREMIER élément de ce groupe (computeNav → firstVisible), donc
    // l'ordre ci-dessous est aussi la page d'arrivée. La niche et l'avatar se
    // posent une fois puis se consultent peu : ils passent après les outils
    // du quotidien.
    items: [
      { label: "Studio", icon: Sparkles, segment: "studio" },
      { label: "Appels", icon: PhoneCall, segment: "admin/ventes" },
      { label: "Formations", icon: GraduationCap, segment: "formations" },
      { label: "Équipe", icon: UsersRound, segment: "mon-equipe" },
      { label: "Pub", icon: Megaphone, segment: "business/ads" },
      { label: "Niche", icon: Crosshair, segment: "positionnement" },
      { label: "Stratégie", icon: Rocket, segment: "business" },
      { label: "Documents", icon: FileText, segment: "documents" },
      { label: "Masterclass", icon: BookOpenCheck, segment: "masterclass" },
    ],
  },
  {
    // Axe 4 (VISION.md) : journal revenus/dépenses du coach pour SON
    // activité — distinct de "Mon abonnement plateforme" (Compte) et du
    // MRR plateforme (Administration, réservé au fondateur).
    group: "Comptabilité",
    items: [
      { label: "Compta", icon: Wallet, segment: "compta" },
    ],
  },
  {
    group: "Mes notes",
    items: [{ label: "Notes", icon: NotebookPen, segment: "notes" }],
  },
  {
    group: "Bibliothèque",
    items: [
      { label: "Guides", icon: BookOpen, segment: "ressources" },
      { label: "Recettes", icon: UtensilsCrossed, segment: "recettes" },
      { label: "Exercices", icon: LibraryBig, segment: "exercises" },
      { label: "Santé", icon: HeartPulse, segment: "contraintes" },
      { label: "Études", icon: FlaskConical, segment: "science" },
    ],
  },
  {
    group: "Communauté",
    items: [
      { label: "Victoires", icon: Trophy, segment: "communaute/victoires" },
      { label: "Questions", icon: HelpCircle, segment: "communaute/questions", badge: "questions" },
      { label: "Mot du coach", icon: MessageSquareText, segment: "communaute/coach" },
      { label: "Membres", icon: Heart, segment: "communaute/membres" },
    ],
  },
  {
    group: "Mon Suivi",
    items: [
      { label: "Bilan", icon: ClipboardCheck, segment: "moi/bilan" },
      { label: "Nutrition",      icon: Apple,          segment: "moi/nutrition" },
      // Remonté ici (retour direct 2026-09-22 : "l'agenda c'est important
      // alors en max 2 clics à accéder") — en 7e position sur 12, la
      // pastille "Agenda" tombait hors de l'écran mobile et n'était
      // atteignable qu'en faisant défiler la bande de sous-onglets
      // horizontalement, ce qui la rendait perçue comme cachée même si
      // techniquement accessible en 2 taps. 3e position = visible d'emblée,
      // juste après Bilan et Nutrition, sans scroll.
      { label: "Agenda",         icon: CalendarDays,   segment: "moi/agenda" },
      { label: "Programme",      icon: Dumbbell,       segment: "moi/programme" },
      // Manquait entièrement (trouvé en audit 2026-08-19) : un coach était
      // redirigé hors de toute page de lecture de formation, aucun moyen
      // de suivre son propre contenu (dont ENTREPRENARIAL SECRET, écrit
      // pour un coach). Voir app/dashboard/coach/moi/formations/page.tsx.
      { label: "Formations",     icon: GraduationCap,  segment: "moi/formations" },
      { label: "Sommeil",        icon: Watch,          segment: "moi/tracking" },
    ],
  },
  {
    group: "Compte",
    items: [
      { label: "Profil", icon: User, segment: "profile" },
      // Questionnaire de personnalisation (2026-09-29) : ce que chacun suit.
      { label: "Mon appli", icon: SlidersHorizontal, segment: "mon-appli" },
      { label: "Claude", icon: BrainCircuit, segment: "claude" },
      { label: "Réglages", icon: Settings, segment: "parametres" },
      { label: "Aide", icon: LifeBuoy, segment: "aide" },
    ],
  },
];

export const CLIENT_SIDEBAR: SidebarGroup[] = [
  {
    group: "",
    items: [{ label: "Accueil", icon: Home, segment: "" }],
  },
  {
    group: "Training",
    items: [
      { label: "Programme", icon: Dumbbell,  segment: "program" },
    ],
  },
  {
    group: "Suivi",
    items: [
      { label: "Bilan", icon: ClipboardCheck, segment: "bilan" },
      { label: "Nutrition",      icon: Apple,           segment: "nutrition" },
      // Remonté ici (retour direct 2026-09-22 : "l'agenda c'est important
      // alors en max 2 clics à accéder") — même correctif que côté coach
      // ci-dessus : 4e pastille sur 9 = hors écran, scroll nécessaire.
      { label: "Agenda",         icon: CalendarDays,    segment: "agenda" },
      { label: "Sommeil",       icon: Watch,           segment: "tracking" },
      { label: "Check-in", icon: ClipboardList, segment: "checkin", freeLocked: true },
      // N'apparaît que pour les clientes dont la fiche client indique le
      // genre "Femme" — filtré dynamiquement dans useNavState (showCycle).
      { label: "Cycle",          icon: Droplet,         segment: "cycle" },
    ],
  },
  {
    group: "Coach",
    items: [
      // Item 25 : qui est ton coach, comment le joindre, ce qui est inclus —
      // freeLocked comme les autres items coach-only de ce groupe.
      { label: "Messages", icon: MessageCircle, segment: "messages", badge: "messages" },
      { label: "Mon coach", icon: User, segment: "coach", freeLocked: true },
      // locked: sans coach personnel, ces trois pages affichent le message
      // "reserve aux membres coaching" (CoachOnlyGate) plutot que du contenu
      // vide — voir app/dashboard/client/{tasks,checkin,live}/page.tsx.
      { label: "Tâches", icon: ListChecks,  segment: "tasks", freeLocked: true },
      { label: "Live", icon: Video,   segment: "live", freeLocked: true },
    ],
  },
  {
    group: "Mes notes",
    items: [{ label: "Notes", icon: NotebookPen, segment: "notes" }],
  },
  {
    group: "Contenu",
    items: [
      { label: "Réponses", icon: MessageCircleQuestion, segment: "science" },
      { label: "Formations", icon: GraduationCap, segment: "formations" },
      { label: "Recettes", icon: UtensilsCrossed, segment: "recettes" },
      { label: "Exercices", icon: LibraryBig, segment: "exercises" },
    ],
  },
  {
    group: "Communauté",
    items: [
      { label: "Classement", icon: Award, segment: "communaute/classement" },
      { label: "Victoires", icon: Trophy, segment: "communaute/victoires" },
      { label: "Questions", icon: HelpCircle, segment: "communaute/questions" },
      { label: "Mot du coach", icon: MessageSquareText, segment: "communaute/coach" },
      { label: "Abonnement", icon: Crown, segment: "abonnement" },
    ],
  },
  {
    group: "Compte",
    items: [
      { label: "Profil", icon: User, segment: "profile" },
      // Questionnaire de personnalisation (2026-09-29) : ce que chacun suit.
      { label: "Mon appli", icon: SlidersHorizontal, segment: "mon-appli" },
      { label: "Claude", icon: BrainCircuit, segment: "claude" },
      { label: "Réglages", icon: Settings, segment: "parametres" },
      { label: "Aide", icon: LifeBuoy, segment: "aide" },
    ],
  },
];

// Réservé au propriétaire de la plateforme — auparavant enterré à
// Paramètres → section Administration → bouton (3 niveaux pour une action
// consultée souvent). Un groupe de nav dédié y accède en un geste, sans
// pour autant ajouter d'onglet en bas (voir useNavState/mobileSubItems).
export const ADMIN_SIDEBAR_ITEMS: SidebarGroup["items"] = [
  { label: "Finance", icon: TrendingUp, segment: "finance" },
  { label: "Coachs", icon: Shield, segment: "admin" },
  // Leads captés sur la page publique /ressources (voir lib/lead-magnets.ts)
  // — donnée plateforme, pas des clients d'un coach en particulier, donc
  // réservée au propriétaire comme le reste de ce groupe.
  { label: "Leads", icon: Mail, segment: "admin/leads" },
  // Avis volontaires des membres sur l'appli (C78, lib/app-feedback.ts).
  { label: "Avis", icon: MessageSquareHeart, segment: "admin/retours" },
  // Organigramme, formation avant embauche, fiches techniques — demande
  // explicite du 2026-08-15 : "faut y pousser dans l'appli, je vois aucun
  // nouvel onglet". Vivait avant uniquement dans un artifact externe.
  { label: "Organisation", icon: Network, segment: "admin/organisation" },
  // Espace personnel de production video (scripts mot pour mot des 5
  // formations qu'il filme lui-meme, statut de tournage, lien YouTube) —
  // demande du 2026-09-23. Nom "Tournage" plutot que "Formations" pour ne
  // pas entrer en collision avec /formations, le catalogue "Academie EP"
  // deja existant (visible cote coach/client, produit paye).
  { label: "Vidéos", icon: Video, segment: "admin/tournage" },
];

/** Rubriques du profil qui gardent leurs pages sœurs en haut. */
export const HUB_SECTIONS = ["Communauté", "Administration"];
/** Pages qui portent déjà leur retour. */
/** Appui long sur la photo : le peu qu'on y cherche vraiment. */
const HELD = new Set(["notes", "mon-appli", "parametres", "aide"]);
const OWN_BACK = new Set(["parametres", "claude"]);

// ── Hook ────────────────────────────────────────────────────────────────────

function useNavState(isFreeTier: boolean, showCycle: boolean, isPlatformOwner: boolean, hidden: Set<string> = new Set()) {
  return computeNav(usePathname(), isFreeTier, showCycle, isPlatformOwner, hidden);
}

// Calcul pur de la navigation pour une adresse donnée : utilisé par la vraie
// barre de navigation et par l'aperçu « Voir comme mon client », qui
// reconstruit ainsi les onglets réels d'un client (personnalisation Mon
// appli, gratuit ou coaché, cycle) sans en dupliquer les règles.
export function computeNav(pathname: string, isFreeTier: boolean, showCycle: boolean, isPlatformOwner: boolean, hidden: Set<string> = new Set()) {
  const isCoach = pathname.startsWith("/dashboard/coach");
  const base = isCoach ? "/dashboard/coach" : "/dashboard/client";
  // Même jeu d'onglets pour tout le monde côté client, gratuit ou coaché :
  // rien n'est grisé ni caché dans la nav. Les quelques pages qui n'ont de
  // sens qu'avec un coach humain (checkin, tasks, live) restent listées avec
  // un badge "freeLocked" pour un membre gratuit, et affichent leur propre
  // message d'explication (CoachOnlyGate) au clic plutôt qu'un blocage muet.
  const rawSidebar = isCoach ? COACH_SIDEBAR : CLIENT_SIDEBAR;
  // L'onglet "Cycle" n'a de sens que pour une cliente dont la fiche indique
  // le genre "Femme" — retiré du rendu tant qu'on ne le sait pas, plutôt que
  // de le masquer en CSS (la page /cycle redirige de toute façon sinon).
  // Personnalisation "Mon appli" : les rubriques que la personne a coupées
  // quittent le menu (voir hiddenSegments dans lib/app-setup.ts).
  const isHidden = (segment: string) => hidden.has(segment) || (hidden.has("moi/*") && segment.startsWith("moi/"));
  const withoutCycle = rawSidebar
    .map((g) => ({ ...g, items: g.items.filter((item) => (showCycle || item.segment !== "cycle") && !isHidden(item.segment)) }))
    .filter((g) => g.items.length > 0);
  // Onglets selon Mon appli : Business ouvre le premier outil actif, un
  // onglet dont toutes les pages sont coupées disparaît (ex. Moi pour un
  // coach qui ne se suit pas, Training sans entraînement).
  const firstVisible = (group: string) => {
    const item = withoutCycle.find((g) => g.group === group)?.items[0];
    return item ? `${base}/${item.segment}` : null;
  };
  const tabs = (isCoach ? COACH_TABS : CLIENT_TABS)
    .filter((t) => !(t.label === "Suivi" && isCoach && hidden.has("moi/*")))
    .filter((t) => !(t.label === "Training" && isHidden("program") && isHidden("logbook")))
    .map((t) => (t.label === "Business" ? { ...t, href: firstVisible("Mon business") ?? t.href } : t));
  const sidebarWithAdmin =
    isCoach && isPlatformOwner
      ? [{ group: "Administration", items: ADMIN_SIDEBAR_ITEMS }, ...withoutCycle]
      : withoutCycle;
  // Résout freeLocked -> locked une bonne fois pour toutes ici, pour que le
  // rendu (desktop + bande mobile) n'ait jamais à connaître isFreeTier.
  const sidebar = isCoach
    ? sidebarWithAdmin
    : sidebarWithAdmin.map((g) => ({
        ...g,
        items: g.items.map((item) =>
          item.freeLocked ? { ...item, locked: item.locked || isFreeTier } : item
        ),
      }));

  // Le segment le plus précis gagne : « admin/ventes » est à Business, pas aussi
  // au profil qui couvre « admin ».
  const reachOf = (tab: TabItem, segment: string) => Math.max(0, ...tab.matchSegments.filter((seg) => segment === seg || segment.startsWith(`${seg}/`)).map((seg) => seg.length));
  const ownerOf = (segment: string) => tabs.reduce<TabItem | null>((best, x) => (reachOf(x, segment) > (best ? reachOf(best, segment) : 0) ? x : best), null);
  const here = pathname.startsWith(`${base}/`) ? pathname.slice(base.length + 1) : "";

  function isTabActive(tab: TabItem): boolean {
    // matchSegments s'applique même aux onglets exactMatch (ex. "Aujourd'hui")
    // pour couvrir des pages sans rapport avec le contenu de l'onglet mais
    // rattachées à lui malgré tout — voir "Compte" (profil/paramètres)
    // ci-dessous, seul point d'entrée cohérent indépendant du rôle affiché.
    if (tab.exactMatch && pathname === tab.href) return true;
    return !!here && ownerOf(here)?.href === tab.href;
  }

  // Un seul élément actif : le chemin le plus précis gagne (sur
  // /admin/leads, « Leads » est actif, pas aussi « Coachs » qui pointe sur
  // /admin, retour direct 2026-10-08).
  const allSegments = sidebar.flatMap((g) => g.items.map((i) => i.segment)).filter(Boolean);
  const matches = (seg: string) => pathname === `${base}/${seg}` || pathname.startsWith(`${base}/${seg}/`);
  const bestSegment = allSegments.filter(matches).sort((a, b) => b.length - a.length)[0] ?? null;
  function isSidebarActive(segment: string): boolean {
    if (segment === "") return pathname === base;
    return segment === bestSegment;
  }

  // La bande du haut : les pages sœurs de l'onglet ouvert, 6 au plus. L'accueil
  // n'en a pas. Le profil n'en a que pour ses 2 vraies rubriques (Communauté,
  // Administration) : ailleurs, un simple retour au profil.
  type SidebarItem = SidebarGroup["items"][number];
  const flatSidebarItems = sidebar.flatMap((g) => g.items);
  const subsOf = (tab: TabItem): SidebarItem[] =>
    tab.exactMatch ? [] : flatSidebarItems.filter((item) => item.segment && ownerOf(item.segment)?.href === tab.href);
  const activeTab = tabs.find(isTabActive);
  const mobileSubItems: SidebarItem[] = !activeTab
    ? []
    : activeTab.me
      ? sidebar.find((g) => HUB_SECTIONS.includes(g.group) && g.items.some((item) => isSidebarActive(item.segment)))?.items ?? []
      : subsOf(activeTab);
  /** Une page rangée dans le profil, sans bande ni retour à elle. */
  const backToMe = activeTab?.me && !mobileSubItems.length && flatSidebarItems.some((i) => i.segment === here) && !OWN_BACK.has(here) ? activeTab : null;

  return {
    isCoach,
    base,
    tabs,
    sidebar,
    isTabActive,
    isSidebarActive,
    mobileSubItems,
    subsOf,
    backToMe,
  };
}

// ── Component ───────────────────────────────────────────────────────────────

export default function DashboardNav({
  children,
  initialIsFreeTier = false,
  me,
}: {
  children: React.ReactNode;
  initialIsFreeTier?: boolean;
  me: { name: string | null; photo: Promise<string | null> };
}) {
  const t = useT();
  const [isFreeTier, setIsFreeTier] = useState(initialIsFreeTier);
  const [gender, setGender] = useState<string | null>(null);
  const [isPlatformOwner, setIsPlatformOwner] = useState(false);
  const [appSetup, setAppSetup] = useState<AppSetup | null>(null);
  const [positioningDone, setPositioningDone] = useState(false);
  const pathForSetup = usePathname();
  const hidden = useMemo(() => {
    const h = hiddenSegments(appSetup, pathForSetup.startsWith("/dashboard/coach") ? "coach" : "client");
    // « Ma niche » est un questionnaire à poser une fois : dès
    // qu'il est rempli il quitte le menu (il reste modifiable depuis la carte
    // « Mon positionnement » du Studio et depuis Plus).
    if (positioningDone) h.add("positionnement");
    return h;
  }, [appSetup, pathForSetup, positioningDone]);
  const { isCoach, base, tabs, sidebar, isTabActive, isSidebarActive, mobileSubItems, subsOf, backToMe } =
    useNavState(isFreeTier, showsCycle(appSetup, gender), isPlatformOwner, hidden);
  const router = useRouter();

  // Aplati tabs + sidebar en une seule liste {label, href} pour la palette
  // de commande (Cmd/Ctrl+K) — pas de nouvelle source de vérité, juste la
  // nav déjà calculée ci-dessus, réutilisée telle quelle.
  const commandPaletteNavItems = useMemo(
    // La même page peut être un onglet et une ligne du profil : une seule fois ici,
    // avec son vrai nom (« Bilan », pas « Suivi »).
    () => [...new Map([
      ...tabs.map((tab) => ({ label: t(tab.label), href: tab.href })),
      ...sidebar.flatMap((g) =>
        g.items.map(({ label, segment, href: hrefOverride }) => ({
          label: t(label),
          href: hrefOverride ?? (segment ? `${base}/${segment}` : base),
        }))
      ),
    ].map((x) => [x.href, x])).values()],
    [tabs, sidebar, base, t]
  );
  const pathname = usePathname();
  // L'onglet ouvert se place au centre de la bande : jamais coupé au bord.
  const subnavRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const nav = subnavRef.current;
    const on = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (nav && on) nav.scrollTo({ left: on.offsetLeft - (nav.clientWidth - on.offsetWidth) / 2, behavior: "smooth" });
  }, [pathname]);
  const onSessionPage = pathname.includes("/logbook/session/");

  // Ordre du glissé entre onglets : sous-onglets de la rubrique, puis
  // rubriques de la barre du bas (lib/swipe-nav.ts). Les pages verrouillées
  // sont sautées.
  const swipeCtx: SwipeContext = useMemo(() => {
    const subs = mobileSubItems
      .filter((i) => !i.locked)
      .map((i) => ({ segment: i.segment, href: i.href ?? (i.segment ? `${base}/${i.segment}` : base), label: t(i.label) }));
    return {
      tabs: tabs.map((tab) => ({ href: tab.href, label: t(tab.label) })),
      activeTab: tabs.findIndex(isTabActive),
      subs: subs.map(({ href, label }) => ({ href, label })),
      activeSub: subs.findIndex((i) => isSidebarActive(i.segment)),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, tabs, mobileSubItems, base, t]);
  const [isDesktop, setIsDesktop] = useState(false);
  // Clavier ouvert (téléphone, appli native) : la nav du bas remontait
  // au-dessus du clavier et recouvrait le champ en cours de saisie. Même
  // mécanisme que la séance, qui gère déjà le sien (voir useTypingInSession).
  // Messagerie exclue : la conversation cale déjà sa hauteur sur la nav
  // (components/messaging/ConversationView.tsx).
  useTypingInSession(!onSessionPage && !pathname.includes("/messages"));

  // Reprise automatique d'une séance active après relance à froid de l'app —
  // sur mobile, verrouiller l'écran pendant une séance peut faire évincer le
  // processus par l'OS ; à la réouverture (icône ré-appuyée), l'app repart de
  // start_url ("/") et non de la page où on était, ce qui donnait l'impression
  // que la séance avait "disparu" alors que sa progression était toujours là.
  // sessionStorage (contrairement à localStorage) est vidé quand le process
  // repart de zéro mais survit à un simple verrouillage d'écran tant que l'app
  // reste en mémoire — il sert ici à ne déclencher la redirection qu'une seule
  // fois par lancement réel, jamais lors d'une navigation normale dans l'app.
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (sessionStorage.getItem("ep-session-resume-checked")) return;
    sessionStorage.setItem("ep-session-resume-checked", "1");

    const activeId = localStorage.getItem("ep-active-session-id");
    if (!activeId) return;
    if (pathname.includes("/logbook/session/")) return;

    const sessionBase = isCoach ? "/dashboard/coach/moi/logbook" : "/dashboard/client/logbook";
    router.replace(`${sessionBase}/session/${activeId}`);
    // Volontairement exécuté une seule fois au montage (relance de l'app) —
    // pas à chaque changement de route, sinon ça interromprait une navigation
    // volontaire vers une autre page pendant que la séance tourne en fond.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [pendingCount,    setPendingCount]    = useState(0);
  const [unreadMessages,  setUnreadMessages]  = useState(0);
  const [openQuestions,   setOpenQuestions]   = useState(0);
  const [userName,        setUserName]        = useState<string | null>(null);
  const [,        setUserRole]        = useState<string | null>(null);
  const [hasPersonalCoach, setHasPersonalCoach] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    // `window` n'existe pas côté serveur : lire matchMedia pendant le rendu
    // (même via un initialiseur "lazy" de useState) produirait un mismatch
    // d'hydratation, donc ça ne peut être lu qu'ici, après montage. La valeur
    // initiale ET les changements ultérieurs passent par le même setState,
    // c'est le seul endroit qui synchronise cet état avec l'API navigateur.
    setIsDesktop(mq.matches);
    const h = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    mq.addEventListener("change", h);
    return () => {
      mq.removeEventListener("change", h);
    };
  }, []);

  // Raccourcis clavier (ordinateur) : « / » recherche, « g » puis une lettre pour aller à une page. Jamais dans un champ de saisie.
  useEffect(() => {
    if (!isDesktop) return;
    let armed = 0;
    const go: Record<string, string> = isCoach
      ? { h: base, c: `${base}/clients`, m: `${base}/messages`, b: `${base}/studio`, a: `${base}/moi/agenda`, n: `${base}/moi/nutrition`, l: `${base}/moi/logbook`, p: `${base}/programmation` }
      : { h: base, p: `${base}/program`, l: `${base}/logbook`, n: `${base}/nutrition`, b: `${base}/bilan`, a: `${base}/agenda`, m: `${base}/messages` };
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
      if (e.key === "/") { e.preventDefault(); window.dispatchEvent(new Event("ep:open-search")); return; }
      if (e.key === "g") { armed = Date.now(); return; }
      if (armed && Date.now() - armed < 1200 && go[e.key]) { armed = 0; router.push(go[e.key]); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isDesktop, isCoach, base, router]);

  useEffect(() => {
    if (isCoach) {
      fetch("/api/coach/pending-count")
        .then((r) => r.json())
        .then((d) => setPendingCount(d.count ?? 0))
        .catch(() => {});
      fetch("/api/coach/open-questions-count")
        .then((r) => r.json())
        .then((d) => setOpenQuestions(d.count ?? 0))
        .catch(() => {});
    }
  }, [isCoach]);

  useEffect(() => {
    fetch("/api/messages/unread")
      .then((r) => r.json())
      .then((d) => setUnreadMessages(d.count ?? 0))
      .catch(() => {});

    let gone = false;
    let stop: (() => void) | null = null;
    loadSupabase().then((supabase) => {
      if (gone) return;
      // getSession (lecture locale du cookie) au lieu de getUser (aller-retour
      // de ~2 s mesuré vers le serveur d'auth au démarrage) : l'identifiant
      // suffit ici, la base revérifie le jeton de toute façon (RLS).
      supabase.auth.getSession().then(({ data: { session } }) => {
        const user = session?.user;
        if (!user) return;
        supabase
          .from("profiles")
          .select("full_name, role, subscription_status, coach_id, is_platform_owner")
          .eq("id", user.id)
          .single()
          .then(({ data }) => {
            if (data) {
              const role = (data as { role: string }).role;
              setUserName((data as { full_name: string | null }).full_name);
              setUserRole(role);
              setHasPersonalCoach(role === "coach" && !!(data as { coach_id: string | null }).coach_id);
              setIsPlatformOwner(!!(data as { is_platform_owner: boolean | null }).is_platform_owner);
              if (role === "coach") {
                supabase
                  .from("coach_positioning")
                  .select("data")
                  .eq("owner_id", user.id)
                  .maybeSingle()
                  .then(({ data: pos }) => {
                    setPositioningDone(isPositioningDone(cleanPositioning((pos as { data: unknown } | null)?.data)));
                  });
              }
              supabase
                .from("user_app_setup")
                .select("answers, modules, completed_at")
                .eq("user_id", user.id)
                .maybeSingle()
                .then(({ data: setup }) => {
                  const row = setup as { answers: Record<string, unknown> | null; modules: Modules | null; completed_at: string | null } | null;
                  setAppSetup(row ? { answers: row.answers ?? {}, modules: row.modules ?? {}, completed: !!row.completed_at } : { answers: {}, modules: {}, completed: false });
                });
              setIsFreeTier(
                role === "client" &&
                  (data as { subscription_status: string }).subscription_status !== "active"
              );

              if (role === "client") {
                supabase
                  .from("client_intake")
                  .select("gender")
                  .eq("client_id", user.id)
                  .maybeSingle()
                  .then(({ data: intake }) => {
                    setGender((intake as { gender: string | null } | null)?.gender ?? null);
                  });
              }
            }
          });

      });

      const ch = supabase
        .channel(`nav-msgs-${Math.random().toString(36).slice(2)}`)
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, () =>
          fetch("/api/messages/unread").then((r) => r.json()).then((d) => setUnreadMessages(d.count ?? 0)).catch(() => {})
        )
        .on("postgres_changes", { event: "UPDATE", schema: "public", table: "messages" }, () =>
          fetch("/api/messages/unread").then((r) => r.json()).then((d) => setUnreadMessages(d.count ?? 0)).catch(() => {})
        )
        .subscribe();
      stop = () => { supabase.removeChannel(ch); };
    }).catch(() => {});
    return () => {
      gone = true;
      stop?.();
    };
  }, []);

  // Badge natif sur l'icône de l'appli (écran d'accueil, dock, barre des
  // tâches) — le seul "widget" que le web permet vraiment de poser sur
  // l'écran d'accueil : pas de contenu visuel façon widget iOS/Android (ça,
  // c'est réservé aux apps natives), mais un chiffre visible sans même
  // rouvrir l'appli. Supporté sur Android/Chrome et iOS 16.4+ en PWA
  // installée ; silencieusement ignoré ailleurs (ex. onglet de navigateur
  // classique, desktop).
  useEffect(() => {
    if (typeof navigator === "undefined" || typeof navigator.setAppBadge !== "function") return;
    const total = pendingCount + unreadMessages + openQuestions;
    if (total > 0) {
      navigator.setAppBadge(total).catch(() => {});
    } else {
      navigator.clearAppBadge?.().catch(() => {});
    }
  }, [pendingCount, unreadMessages, openQuestions]);

  function getBadgeCount(badge?: BadgeKey): number {
    if (badge === "pending")      return pendingCount;
    if (badge === "messages")     return unreadMessages;
    if (badge === "questions")    return openQuestions;
    // Onglet Clients fusionné (Clients + Modèles + Messages) : le badge doit
    // rester visible pour les deux signaux qu'il remplace, sinon un message
    // non lu devient invisible tant qu'on n'a pas ouvert l'onglet.
    if (badge === "clientsGroup") return pendingCount + unreadMessages;
    return 0;
  }

  // ── Desktop sidebar ─────────────────────────────────────────────────────────
  return (
    <MeProvider name={userName ?? me.name} photo={me.photo} base={base}>
      {/* Ordinateur : les mêmes onglets qu'au téléphone, sur le côté. Le nom
          s'affiche au survol. Le reste est dans le profil. */}
      <aside className="ep-rail">
        <Link prefetch={false} href={base} aria-label="EP Coaching" className="ep-rail-logo"><EPLogo size="sm" showCoaching={false} /></Link>
        <nav aria-label={t("Navigation principale")}>
          {tabs.map((tab) => {
            const Icon = tab.icon, on = isTabActive(tab), count = getBadgeCount(tab.badge);
            return (
              <Link key={tab.href} prefetch={false} href={tab.href} aria-current={on ? "page" : undefined} aria-label={t(tab.label)} data-tip={t(tab.label)} className="ep-rail-item">
                {tab.me ? <MyFace className="ep-tab-face" /> : <Icon size={24} strokeWidth={on ? 2.1 : 1.8} aria-hidden />}
                {count > 0 && <span className="ep-nav-badge">{count > 9 ? "9+" : count}</span>}
              </Link>
            );
          })}
        </nav>
        <button type="button" onClick={() => window.dispatchEvent(new Event("ep:open-search"))} aria-label={t("Rechercher")} data-tip={`${t("Rechercher")} (/)`} className="ep-rail-item"><Search size={22} strokeWidth={1.8} aria-hidden /></button>
        <Link prefetch={false} href={`${base}/notes?capture=1`} aria-label={t("Note rapide")} data-tip={t("Note rapide")} className="ep-rail-item"><NotebookPen size={22} strokeWidth={1.8} aria-hidden /></Link>
        {hasPersonalCoach && <Link prefetch={false} href={isCoach ? "/dashboard/client" : "/dashboard/coach"} aria-label={isCoach ? t("Mon coaching perso") : t("Mon espace coach")} data-tip={isCoach ? t("Mon coaching perso") : t("Mon espace coach")} className="ep-rail-item"><ArrowLeftRight size={22} strokeWidth={1.8} aria-hidden /></Link>}
      </aside>

      {/* ── Page content ─────────────────────────────────────────────────────── */}
      <main
        className="ep-main"
        style={{
          // La barre flottante du bas + safe area inset
          paddingBottom: isDesktop ? 0 : "calc(88px + env(safe-area-inset-bottom, 0px))",
          minHeight: "100vh",
          position: "relative",
          zIndex: 1,
        }}
      >
        {/* Mobile secondary tab strip — exposes every sibling page within
            the active bottom-tab section, since the bottom nav only has
            room for the top-level sections. Plus rien de fixed en haut
            (menu/profil/cloche sont descendus dans la barre du bas) donc
            plus besoin de marge pour les éviter — la bande colle en haut. */}
        {/* Séance en cours : la bande collait en haut au même endroit que
            l'en-tête de séance (chrono, progression) et passait dessous. */}
        {/* Ma photo puis les pages de la rubrique, qui défilent jusqu'au bord
            (24/12/2026). */}
        {!onSessionPage && backToMe && (
          <div className="ep-subnav" data-back>
            <BackButton fallbackHref={backToMe.href} label={t(backToMe.label)} expect={backToMe.href} />
          </div>
        )}
        {!onSessionPage && mobileSubItems.length > 1 && (
          <div className="ep-subnav">
          <nav ref={subnavRef} aria-label={t("Pages de la rubrique")} data-no-swipe>
            {mobileSubItems.map(({ label, icon: Icon, segment, badge, href: hrefOverride, locked }) => {
              const active = isSidebarActive(segment);
              const href = hrefOverride ?? (segment ? `${base}/${segment}` : base);
              const count = getBadgeCount(badge);
              return (
                <Link prefetch={false}
                  key={href}
                  href={href}
                  className="ep-subtab"
                  aria-label={t(label)}
                  data-tip={t(label)}
                  data-locked={locked || undefined}
                  aria-current={active ? "page" : undefined}
                >
                  <Icon size={active ? 18 : 22} strokeWidth={active ? 2.2 : 1.8} aria-hidden />
                  {active && <span aria-hidden>{t(label)}</span>}
                  {count > 0 && <span className="ep-subtab-dot" aria-hidden>{count > 9 ? "9+" : count}</span>}
                </Link>
              );
            })}
          </nav>
          </div>
        )}

        <InstantNav
          tabs={tabs.map((x) => x.href)}
          daily={(isCoach ? ["moi/nutrition", "moi/programme", "moi/agenda", "moi/bilan"] : ["nutrition", "bilan", "logbook", "agenda"]).map((x) => `${base}/${x}`)}
          siblings={mobileSubItems.map(({ href, segment }) => href ?? (segment ? `${base}/${segment}` : base))}
        />
        <SwipeNavigator enabled={!isDesktop && !onSessionPage} ctx={swipeCtx}>
          {children}
        </SwipeNavigator>
      </main>

      {/* ── Barre du bas, mobile ── flottante, le contenu passe derrière.
          components/ui/GlassTabBar.tsx, styles .ep-bottom-nav. */}
      {!isDesktop && !onSessionPage && (
        <GlassTabBar
          label={t("Navigation principale")}
          tabs={tabs.map((tab) => ({ href: tab.href, label: t(tab.label), icon: tab.icon, me: tab.me, count: getBadgeCount(tab.badge), active: isTabActive(tab), subs: subsOf(tab).filter((i) => !i.locked && !(tab.me && !HELD.has(i.segment))).map((i) => ({ label: i.label, icon: i.icon as LucideIcon, href: i.href ?? `${base}/${i.segment}` })) }))}
        />
      )}

      <ActiveSessionBanner />
      <SurprisePop />
      <CommandPalette navItems={commandPaletteNavItems} isCoach={isCoach} />
    </MeProvider>
  );
}
