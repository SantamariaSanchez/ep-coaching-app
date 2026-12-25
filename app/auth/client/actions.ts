"use server";

import { normalizeLeadPlatform } from "@/lib/lead-origin";
import { safeNext } from "@/lib/safe-next";

import { afterClientSignup, resolveCoachId, resolveReferrer } from "@/lib/client-signup-core";
import { todayInParis } from "@/lib/dates";
import { createServerSupabase } from "@/lib/supabase-server";
import { createAdminClient } from "@/lib/supabase-admin";
import { classifyLoginError, LOGIN_MESSAGES } from "@/lib/login-error";
import { getLoginLock, registerFailedLogin, clearLoginAttempts } from "@/lib/login-throttle";
import { isPasswordPwned, PWNED_PASSWORD_MESSAGE } from "@/lib/pwned-password";
import { cleanText, LIMITS } from "@/lib/sanitize";
import { checkRateLimit, PRESETS } from "@/lib/rate-limit";
import { CGU_VERSION } from "@/lib/legal";
import { DEFAULT_BOOKING_URL, resolveBooking, type BookingCoach } from "@/lib/coach-booking";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

// Adresse IP de l'appelant, pour les quotas des actions publiques.
async function callerIp(): Promise<string> {
  try {
    const h = await headers();
    const forwarded = h.get("x-forwarded-for");
    return forwarded?.split(",")[0]?.trim() || h.get("x-real-ip")?.trim() || "inconnu";
  } catch {
    return "inconnu";
  }
}

export interface RequestState {
  success?: boolean;
  error?: string;
  message?: string;
}

export interface SelfSignupInput {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  // Code d'invitation du coach dont ce nouveau membre est le client
  // (partagé par le coach, ex. lien /auth/client?coach=CODE). Absent ou
  // invalide → rattachement au propriétaire de la plateforme (EP Coaching).
  inviteCode?: string;
  // Item 41 : code de PARRAINAGE d'un membre/client (distinct du code
  // coach ci-dessus), ex. /auth/client?ref=CODE — ne change jamais le
  // coach attribué, sert uniquement à créditer le parrain.
  refCode?: string;
  // Acceptation explicite des CGU/CGV/politique de confidentialité, cochée au
  // formulaire. Revérifiée ici : une requête forgée contourne trivialement la
  // case côté navigateur, et c'est justement cette acceptation qu'on doit
  // pouvoir prouver plus tard (profiles.cgu_accepted_at).
  acceptedTerms?: boolean;
  // Réseau du lien suivi (?src=linkedin…), pour attribuer le lead.
  origin?: string;
}

// bookingUrl : lien d'appel du coach qui a invité la cliente, s'il en a un
// (sinon le choix « coaching » mène à la préqualification EP Coaching).
export type SelfSignupResult = { error: string } | { success: true; userId: string; bookingUrl?: string | null };

// Repère un compte auth.users existant pour cet email qui n'a jamais reçu de
// ligne profiles (inscription précédente interrompue entre la création du
// compte et l'insert du profil). Un tel compte fait échouer toute nouvelle
// tentative de la même personne avec "email déjà utilisé" sans que le
// prospect n'ait jamais pu réellement rejoindre l'app — vécu en prod le
// 2026-08-05. listUsers() plutôt qu'une requête directe sur auth.users : le
// schéma auth n'est pas exposé via PostgREST, seule l'API admin GoTrue l'est.
async function findOrphanAuthUserByEmail(
  admin: ReturnType<typeof createAdminClient>,
  email: string
): Promise<{ id: string } | null> {
  try {
    const { data } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
    const match = data?.users?.find((u) => u.email?.toLowerCase() === email);
    if (!match) return null;
    const { data: profile } = await admin.from("profiles").select("id").eq("id", match.id).maybeSingle();
    return profile ? null : { id: match.id };
  } catch {
    return null;
  }
}

// Self-serve signup — anyone can join the free community on their own.
// Coaching access is unlocked separately via Stripe (see /dashboard/client/abonnement).
export async function selfSignup(input: SelfSignupInput): Promise<SelfSignupResult> {
  // Bornes appliquées côté serveur : le maxLength du formulaire ne protège de
  // rien contre une requête forgée directement vers cette server action.
  const fullName = cleanText(input.fullName, LIMITS.name);
  const email = cleanText(input.email, LIMITS.shortText)?.toLowerCase();
  const phone = cleanText(input.phone, LIMITS.phone);
  const password = input.password;

  // Masterclass Axe P : 6 caractères minimum est un seuil trop faible
  // (référence courante NIST SP 800-63B : 8 minimum). Le vrai rempart reste
  // le contrôle isPasswordPwned ci-dessous, mais un plancher de longueur
  // trop bas laisse passer des mots de passe triviaux jamais présents dans
  // une fuite connue ("azerty1", 7 caractères) sans que rien ne les bloque.
  // Téléphone facultatif depuis le 15/12/2026 : 17 visites de la page en une
  // semaine, aucune inscription. Un champ obligatoire de moins pour une cible
  // de 16-25 ans ; la suite (mail au coach, fiche) gère déjà son absence.
  if (!fullName || !email || typeof password !== "string" || password.length < 8) {
    return { error: "Nom, email et mot de passe (8 caractères min.) requis." };
  }
  if (password.length > 200) {
    return { error: "Mot de passe trop long (200 caractères max)." };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: "Adresse email invalide." };
  }
  if (input.acceptedTerms !== true) {
    return { error: "Tu dois accepter les conditions d'utilisation pour créer ton compte." };
  }

  // Quota par adresse IP. Attention : cette inscription passe par
  // admin.auth.admin.createUser, qui est une API d'administration et ne
  // consomme donc PAS le rate limit natif de Supabase Auth. Sans le quota
  // ci dessous, on peut créer des comptes en boucle, et chaque création
  // déclenche deux emails (coach + fondateur).
  const ip = await callerIp();
  const signupLimit = await checkRateLimit(
    `signup-client:${ip}`,
    PRESETS.signup.limit,
    PRESETS.signup.windowSeconds
  );
  if (!signupLimit.allowed) {
    return { error: "Trop de tentatives d'inscription. Réessaie dans un moment." };
  }

  // Refuse les mots de passe déjà présents dans une fuite publique connue.
  if (await isPasswordPwned(password)) {
    return { error: PWNED_PASSWORD_MESSAGE };
  }

  const admin = createAdminClient();

  const coach = await resolveCoachId(admin, input.inviteCode);
  const referrer = await resolveReferrer(admin, input.refCode);

  // email_confirm reste à true : le compte est utilisable immédiatement, la
  // personne n'attend pas un email pour entrer. La vérification réelle est
  // suivie à part dans profiles.email_verified_at (null ici), avec un email de
  // confirmation envoyé en tâche de fond juste après. Voir
  // lib/email-verification.ts.
  let { data: authData, error: authError } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });

  if (authError || !authData.user) {
    const msg = authError?.message ?? "";
    const alreadyExists = msg.toLowerCase().includes("already") || msg.toLowerCase().includes("exists");
    if (alreadyExists) {
      // Un compte auth peut exister sans profil (inscription précédente
      // interrompue avant l'insert, ou rollback qui a échoué en silence) :
      // dans ce cas précis, la personne ne peut jamais rejoindre, on l'a
      // vécu en prod. On répare au lieu de bloquer indéfiniment un vrai
      // prospect derrière un compte fantôme.
      const orphan = await findOrphanAuthUserByEmail(admin, email);
      if (orphan) {
        await admin.auth.admin.deleteUser(orphan.id);
        const retry = await admin.auth.admin.createUser({ email, password, email_confirm: true });
        authData = retry.data;
        authError = retry.error;
      }
    }
    if (authError || !authData?.user) {
      if (alreadyExists) {
        return { error: "Cet email est déjà utilisé. Utilise l'onglet Me connecter." };
      }
      return { error: "Erreur création du compte. Réessaie." };
    }
  }

  const { error: profileError } = await admin.from("profiles").insert({
    id: authData.user.id,
    role: "client",
    full_name: fullName,
    email,
    phone,
    status: "active",
    start_date: todayInParis(),
    coach_id: coach?.id ?? null,
    referred_by: referrer?.id ?? null,
    email_verified_at: null,
    // Point de départ des 60 jours gratuits (voir lib/free-tier.ts) et trace de
    // l'acceptation des conditions, horodatée avec la version acceptée pour
    // rester opposable si les CGU évoluent ensuite.
    free_tier_started_at: new Date().toISOString(),
    cgu_accepted_at: new Date().toISOString(),
    // Lue par les mails de bienvenue et les compteurs d'inscriptions : sans
    // elle, une inscrite par e-mail ne recevait rien et ne comptait pas.
    terms_accepted_at: new Date().toISOString(),
    cgu_version: CGU_VERSION,
  });

  if (profileError) {
    await admin.auth.admin.deleteUser(authData.user.id);
    return { error: "Erreur création profil : " + profileError.message };
  }

  // Sign in on the request-bound client so the session cookie is set.
  const supabase = await createServerSupabase();
  const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
  if (signInError) {
    return { error: "Compte créé mais connexion automatique impossible, connecte-toi manuellement." };
  }

  await afterClientSignup({
    admin,
    userId: authData.user.id,
    fullName,
    email,
    phone,
    coach,
    referrer,
    // Newsletter incluse dans l'acceptation des CGU/CGV (texte affiché au
    // formulaire, désinscription en un clic dans chaque e-mail) : moins de
    // friction à l'inscription (décision produit 2026-11-04).
    wantsNewsletter: input.acceptedTerms === true,
    originPlatform: normalizeLeadPlatform(input.origin),
  });

  let bookingUrl: string | null = null;
  if (coach?.id) {
    const { data: c } = await admin.from("profiles").select("booking_url, full_name, is_platform_owner, is_ai_coach").eq("id", coach.id).maybeSingle();
    const r = resolveBooking((c as BookingCoach | null) ?? null);
    bookingUrl = r.url === DEFAULT_BOOKING_URL ? null : r.url;
  }

  return { success: true, userId: authData.user.id, bookingUrl };
}

export async function loginClient(
  _prev: { error?: string } | null,
  formData: FormData
): Promise<{ error: string }> {
  const email    = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const next     = formData.get("next");

  // Verrouillage temporaire après plusieurs échecs sur le même email : évite
  // qu'un robot teste des mots de passe à l'infini.
  const locked = await getLoginLock(email);
  if (locked) return { error: locked };

  const supabase = await createServerSupabase();
  const { data: authData, error } = await supabase.auth.signInWithPassword({ email, password });

  if (error || !authData.user) {
    const kind = classifyLoginError(error);
    if (kind !== "credentials") return { error: LOGIN_MESSAGES[kind] };
    const nowLocked = await registerFailedLogin(email);
    return { error: nowLocked ?? "Email ou mot de passe incorrect." };
  }

  const admin = createAdminClient();
  const { data: profile } = await admin
    .from("profiles").select("role").eq("id", authData.user.id).single();

  if (!profile) {
    await supabase.auth.signOut();
    return { error: "Ton accès n'est pas encore créé. Crée ton compte avec cet email." };
  }

  await clearLoginAttempts(email);

  const wanted = safeNext(next, profile.role);
  if (wanted) redirect(wanted);
  if (profile.role === "coach") redirect("/dashboard/coach");
  redirect("/dashboard/client");
}
