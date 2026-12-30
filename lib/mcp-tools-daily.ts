// Outils du quotidien pour le connecteur Claude (2026-10-14) : relances,
// check-ins, messages, agenda, scripts du Studio, guides et résumé business
// pour un coach ; séance, diète, séries et progrès pour un client. Mêmes
// règles que lib/mcp-tools.ts : chaque outil n'agit que sur les données du
// propriétaire de la clé et, pour un coach, sur SES clients (coach_id), jamais
// ceux d'un autre coach. Toutes les entrées sont bornées et validées ici.
import { sessionOfDay, weekStartOf } from "@/lib/program-week";
import { joinReply } from "@/lib/checkin-reply";
import { readFollowedFood } from "@/lib/followed-food-server";
import { duplicateTitleRefusal, reelTitleRefusal, reelTitleSubjectRefusal } from "@/lib/reel-title";
import { digitsIn } from "@/lib/digits";
import { buildReelCaption, captionAskRefusal, captionHealthLine, captionSubject, captionSubjectRefusal, withCaptionSubject } from "@/lib/reel-caption";
import { reelTopicRefusal } from "@/lib/reel-topics";
import { splitInternalNote, appendToDraft } from "@/lib/internal-note";
import { REEL_SERIES, REEL_SERIES_RULE, reelSeriesOf, reelSeriesRefusal } from "@/lib/reel-series";
import { cleanTitleOrigin, TITLE_ORIGIN_SCHEMA, titleOriginRefusal, withTitleOrigin } from "@/lib/title-origin";
import { cleanSource, isSmallEdit, SCRIPT_SOURCE_RULE, SOURCE_SCHEMA, sourceReference, sourceRefusal } from "@/lib/script-source";
import { REEL_RESULTS_RULE, claudeFormatRefusal, currentHook, REAL_SOURCE_RULE, parseTrialHooks, REEL_LENGTH_RULE, REEL_MIX_RULE, REEL_OPENING_RULE, REEL_STAKES_RULE, REEL_VALUES_RULE, REEL_VOICE_RULE, reelLengthRefusal, staleTrialHooksRefusal } from "@/lib/claude-writing-policy";
import { isSpokenAsk, withSpokenEnding } from "@/lib/reel-ending";
import { bulletsDriftRefusal, openingNote, sanitizeBullets, type ScriptBullets } from "@/lib/script-bullets";
import { middleNote } from "@/lib/script-middle";
import { aiTicsRefusal, findAiTics, findWeakHooks, weakHooksRefusal } from "@/lib/ai-tics";
import { inventedObjectionRefusal } from "@/lib/invented-objection";
import { refusedWordRefusal } from "@/lib/refused-words";
import { bodyRefusal, connectorRefusal, officialToneRefusal, reportedSourceRefusal, rhythmRefusal, strangerRefusal } from "@/lib/script-repetition";
import { notesBlock } from "@/lib/script-notes";
import { creatorWordNotes } from "@/lib/creator-words";
import { copiedTextRefusal, saidReport, unsaidWordsNote } from "@/lib/spoken-index-server";
import { createAdminClient } from "@/lib/supabase-admin";
import { todayInParis, nowInParis } from "@/lib/dates";
import { fuzzyScore } from "@/lib/fuzzy-search";
import { getPrioritizedCoachView } from "@/lib/coach-analytics";
import { TRAFFIC_LIGHT_QUESTION } from "@/lib/client-traffic-light";
import { notifyUser } from "@/lib/notify";
import { sendPushToUser } from "@/lib/push";
import { checkRateLimit, PRESETS } from "@/lib/rate-limit";
import { isBlockOnDate } from "@/lib/agenda-day";
import { SCRIPT_CONTENT_MAX } from "@/lib/script-limits";
import { isBlockTimeAlreadyPastToday } from "@/lib/schedule-time";
import { getActivePlan } from "@/lib/nutrition-sync";
import { MEAL_SLOTS, planItemsFor, slotLabel } from "@/lib/nutrition-engine";
import { searchLeadMagnets, getCoachLeadMagnets, getLeadMagnetTitleByAnyKeyword } from "@/lib/lead-magnets";
import { ctaGuideRecap } from "@/lib/cta-keywords";
import { guideDmLink } from "@/lib/guide-access";
import { isRealAccount } from "@/lib/internal-accounts";
import { CONTENT_FORMAT_IDS, getContentFormat, isContentFormatId } from "@/lib/content-formats";
import { isMissingColumnError } from "@/lib/coach-ideation";
import { markScriptPublished, reopenPublishedScript, takenReelTitles } from "@/lib/script-publish";
import { businessLoopText } from "@/lib/business-loop";
import { loadBusinessLoop } from "@/utils/business-loop";
import { frNumber } from "./fr-number";
import { realRecords } from "./real-records";
import { APP_URL } from "@/lib/app-url";

type Role = "coach" | "client" | "staff";
type ToolDef = { name: string; description: string; inputSchema: Record<string, unknown>; roles: Role[] };
type Admin = ReturnType<typeof createAdminClient>;

const ALL: Role[] = ["coach", "client", "staff"];
const SCRIPT_REF = { type: "string", description: "Identifiant court donné par mes_scripts (8 caractères) ou titre du script" };

export const DAILY_TOOLS: ToolDef[] = [
  // ── Coach ────────────────────────────────────────────────────────────────
  {
    name: "clients_a_relancer",
    roles: ["coach"],
    description: "Clients du coach qui ont besoin d'attention maintenant : alertes (check-in manquant, séances insuffisantes, nutrition non notée, poids qui stagne, récupération faible...), clients silencieux depuis 30 jours et bilans hebdo qui attendent une réponse.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "lire_checkin",
    roles: ["coach"],
    description: "Lit le bilan hebdo (check-in) d'un client du coach : ses réponses, ses chiffres et le retour déjà envoyé. Par défaut le plus récent.",
    inputSchema: {
      type: "object",
      properties: {
        client: { type: "string", description: "Nom ou email du client (tolérant aux fautes)" },
        semaine: { type: "string", description: "Lundi de la semaine, AAAA-MM-JJ (optionnel)" },
      },
      required: ["client"],
    },
  },
  {
    name: "repondre_checkin",
    roles: ["coach"],
    description: "Envoie (ou corrige) le retour du coach sur le bilan hebdo d'un client. Le client est prévenu par notification. Par défaut le bilan le plus récent.",
    inputSchema: {
      type: "object",
      properties: {
        client: { type: "string", description: "Nom ou email du client" },
        retour: { type: "string", description: "Ce que le coach a vu cette semaine, précis, en tutoyant le client" },
        geste: { type: "string", description: "Le seul geste de la semaine, en une phrase courte (mis en avant dans l'appli)" },
        semaine: { type: "string", description: "Lundi de la semaine, AAAA-MM-JJ (optionnel)" },
      },
      required: ["client", "retour"],
    },
  },
  {
    name: "envoyer_message",
    roles: ["coach"],
    description: "Envoie un message écrit à un client du coach, dans sa conversation EP Coaching (il reçoit aussi une notification). À n'utiliser qu'après accord du coach sur le texte.",
    inputSchema: {
      type: "object",
      properties: {
        client: { type: "string", description: "Nom ou email du client" },
        texte: { type: "string", description: "Le message, 2000 caractères maximum" },
      },
      required: ["client", "texte"],
    },
  },
  {
    name: "modifier_script",
    roles: ["coach"],
    description: "Met à jour un script du Studio : titre, accroche, contenu, appel à l'action, description (légende du post), version Points clés (points_cles), format de contenu (format_contenu) ou statut (a_tourner, tourne). Claude n'écrit que du face caméra pour les reels et YouTube ; aucun carrousel. " + REEL_RESULTS_RULE + " " + REAL_SOURCE_RULE + " " + SCRIPT_SOURCE_RULE + " À redonner quand le texte change, sauf petite correction. " + REEL_STAKES_RULE + " " + REEL_LENGTH_RULE + " " + REEL_VOICE_RULE + " " + REEL_VALUES_RULE + " " + REEL_OPENING_RULE + " " + REEL_MIX_RULE + " " + REEL_SERIES_RULE + " Seuls les champs donnés changent.",
    inputSchema: {
      type: "object",
      properties: {
        script: SCRIPT_REF,
        titre: { type: "string" },
        titre_origine: TITLE_ORIGIN_SCHEMA,
        accroche: { type: "string" },
        contenu: { type: "string" },
        cta: { type: "string" },
        sujet: { type: "string", description: "Reel : de quoi parle la vidéo, en une phrase naturelle (20 à 140 caractères, sans hashtag), avec les mots que quelqu'un taperait dans la recherche Instagram. Posée dans la description, jamais dite. Obligatoire pour un nouveau reel ou un nouveau sujet, sauf si « description » est donnée." },
        description: { type: "string", description: "Légende / description du post" },
        format_contenu: { type: "string", enum: ["face_cam", "post_texte"], description: "face_cam pour un reel ou YouTube, post_texte pour LinkedIn" },
        statut: { type: "string", enum: ["a_tourner", "tourne"] },
        pilier: { type: "string", description: `Reel : le format du compte (${REEL_SERIES.map((s) => s.label).join(", ")}), à changer si le nouveau sujet n'est plus le même format.` },
        accroches_essai: { type: "array", items: { type: "string" }, description: "2 ou 3 autres accroches pour tester le même texte en reel d'essai. Obligatoire quand le titre et le contenu d'un reel changent." },
        source: SOURCE_SCHEMA,
        points_cles: {
          type: "object",
          description: "Version « Points clés » : ouverture (ce qu'on voit à l'image dans la première seconde, avant de parler), idee (idée principale, question ou cas à résoudre), points (4 à 8 points courts), ecrans (même ordre que points : ce qu'on voit à l'image pendant ce point, \"\" pour rester face caméra), cta.",
          properties: { ouverture: { type: "string" }, ecrans: { type: "array", items: { type: "string" } }, idee: { type: "string" }, points: { type: "array", items: { type: "string" } }, cta: { type: "string" } },
        },
      },
      required: ["script"],
    },
  },
  {
    name: "publier_script",
    roles: ["coach"],
    description: "Marque un script du Studio comme publié : il quitte la liste à produire et part à la corbeille du Studio, avec son texte. annuler: true le remet dans le Studio si c'était une erreur.",
    inputSchema: { type: "object", properties: { script: SCRIPT_REF, annuler: { type: "boolean", description: "Rouvre un script publié par erreur" } }, required: ["script"] },
  },
  {
    name: "verifier_tournures",
    roles: ["coach"],
    description: "Dit si une expression se dit vraiment dans les transcriptions déposées par le coach (« pas de jus » : jamais, « pas d'énergie » : souvent). À passer AVANT d'enregistrer un script, un post, un mail ou un guide, sur chaque image, chaque expression et chaque mot rare que tu ajoutes toi-même. Jamais dit ou presque : tu le supprimes ou tu prends ce que les créateurs disent à la place.",
    inputSchema: { type: "object", properties: { expressions: { type: "array", items: { type: "string" }, description: "1 à 40 expressions de 1 à 4 mots, sans la phrase autour" } }, required: ["expressions"] },
  },
  {
    name: "lister_guides",
    roles: ["coach"],
    description: "Guides EP Coaching (lead magnets) avec leur numéro à faire commenter dans les reels (ex. « commente 131 ») et leur lien à envoyer en DM. Un guide ne s'ouvre QUE par ce lien, envoyé en DM à quelqu'un qui a commenté le numéro : ne le mets jamais dans un post, une description, un mail ou une page, et ne dis jamais qu'un guide est gratuit. Recherche par mots clés, ou les guides écrits par le coach lui-même.",
    inputSchema: {
      type: "object",
      properties: {
        recherche: { type: "string", description: "Mots clés (optionnel)" },
        nombre: { type: "number", description: "1 à 50, 15 par défaut" },
        mes_guides: { type: "boolean", description: "true pour seulement les guides écrits par le coach" },
      },
    },
  },
  {
    name: "etat_du_systeme",
    roles: ["coach"],
    description: "État du circuit EP Coaching (écriture, tournage, publication, stats, DM et guides, leads, audits, clients, suivi) : le maillon qui bloque, l'action qui le débloque, et la consigne d'écriture (écrire du neuf ou retravailler le stock). À lire au début de chaque routine d'écriture.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "resume_business",
    roles: ["coach"],
    description: "Résumé business du coach sur une période : clients (payants, nouveaux), bilans à traiter, revenus et dépenses notés, appels de vente, abonnés réseaux et contenus.",
    inputSchema: { type: "object", properties: { jours: { type: "number", description: "7 à 365, 30 par défaut" } } },
  },
  // ── Tout le monde (agenda) ───────────────────────────────────────────────
  {
    name: "mon_agenda",
    roles: ALL,
    description: "Agenda d'une journée dans EP Coaching (blocs horaires, tâches, rappels). Par défaut aujourd'hui.",
    inputSchema: { type: "object", properties: { date: { type: "string", description: "AAAA-MM-JJ, aujourd'hui par défaut" } } },
  },
  {
    name: "ajouter_bloc_agenda",
    roles: ALL,
    description: "Ajoute un bloc dans l'agenda EP Coaching : ponctuel (une date) ou chaque semaine (jours 1 = lundi à 7 = dimanche). Avec rappel par notification au début du bloc si demandé.",
    inputSchema: {
      type: "object",
      properties: {
        titre: { type: "string" },
        debut: { type: "string", description: "HH:MM" },
        fin: { type: "string", description: "HH:MM" },
        date: { type: "string", description: "AAAA-MM-JJ pour un bloc ponctuel" },
        jours: { type: "array", items: { type: "number" }, description: "Pour un bloc chaque semaine : 1 = lundi ... 7 = dimanche" },
        notes: { type: "string" },
        rappel: { type: "boolean", description: "Notification au début du bloc" },
      },
      required: ["titre", "debut", "fin"],
    },
  },
  // ── Client (et coach pour son propre suivi) ──────────────────────────────
  {
    name: "ma_seance_du_jour",
    roles: ALL,
    description: "Séance prévue dans le programme EP Coaching pour un jour donné (exercices, séries, reps, RIR, repos, consignes) et ce qui a déjà été noté. Par défaut aujourd'hui.",
    inputSchema: { type: "object", properties: { date: { type: "string", description: "AAAA-MM-JJ, aujourd'hui par défaut" } } },
  },
  {
    name: "ma_diete_du_jour",
    roles: ALL,
    description: "Diète prévue par le plan nutrition EP Coaching pour un jour (repas, aliments, grammes, calories et macros) et ce qui a déjà été mangé. Par défaut aujourd'hui.",
    inputSchema: { type: "object", properties: { date: { type: "string", description: "AAAA-MM-JJ, aujourd'hui par défaut" } } },
  },
  {
    name: "enregistrer_serie",
    roles: ALL,
    description: "Enregistre une série dans la séance du jour EP Coaching (la séance est démarrée si besoin). La séance se termine ensuite dans l'appli pour compter dans le logbook et les records.",
    inputSchema: {
      type: "object",
      properties: {
        exercice: { type: "string" },
        charge_kg: { type: "number", description: "0 pour le poids du corps" },
        reps: { type: "number" },
        rir: { type: "number", description: "Répétitions en réserve, 0 à 10 (optionnel)" },
        numero_serie: { type: "number", description: "Optionnel, sinon la série suivante" },
        seance: { type: "string", description: "Nom du jour du programme (optionnel, sinon celui d'aujourd'hui)" },
      },
      required: ["exercice", "charge_kg", "reps"],
    },
  },
  {
    name: "mes_progres",
    roles: ALL,
    description: "Progrès sur plusieurs semaines dans EP Coaching : poids moyen semaine par semaine, séances terminées, records battus, jours de nutrition notés, pas et sommeil moyens.",
    inputSchema: { type: "object", properties: { semaines: { type: "number", description: "2 à 26, 8 par défaut" } } },
  },
];

const text = (t: string) => ({ content: [{ type: "text", text: t }] });
const fr = (n: number, d = 0) => frNumber(n, { maximumFractionDigits: d });
const isDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T12:00:00Z`));
const isTime = (v: unknown): v is string => typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v.trim());
const shift = (date: string, days: number) => {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};
const isoDowOf = (date: string) => {
  const js = new Date(`${date}T12:00:00Z`).getUTCDay();
  return js === 0 ? 7 : js;
};
const numArg = (v: unknown, min: number, max: number): number | null => {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v.replace(",", ".")) : NaN;
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
};
const str = (v: unknown, max: number): string => (typeof v === "string" ? v.trim().slice(0, max) : "");
const DAYS = ["", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];

async function limited(key: string, limit: number, windowSeconds: number): Promise<boolean> {
  const r = await checkRateLimit(key, limit, windowSeconds);
  return !r.allowed;
}

/** Un client DU coach, retrouvé par nom ou email (jamais celui d'un autre coach). */
async function findOwnClient(admin: Admin, coachId: string, query: string): Promise<{ id: string; name: string } | null> {
  const q = query.trim().slice(0, 100);
  if (!q) return null;
  const { data } = await admin.from("profiles").select("id, full_name, email").eq("coach_id", coachId).eq("role", "client").neq("id", coachId).limit(300);
  const list = (data ?? []) as { id: string; full_name: string | null; email: string | null }[];
  const best = list
    .map((c) => ({ c, s: Math.max(fuzzyScore(c.full_name ?? "", q), fuzzyScore(c.email ?? "", q)) }))
    .filter((x) => x.s >= 0)
    .sort((a, b) => b.s - a.s)[0]?.c;
  return best ? { id: best.id, name: best.full_name ?? best.email ?? "Client" } : null;
}

/** Un script du coach, par identifiant court (mes_scripts) ou par titre. */
async function findOwnScript(admin: Admin, coachId: string, ref: string) {
  const r = ref.trim().slice(0, 200);
  if (!r) return null;
  const { data } = await admin.from("coach_scripts").select("id, title, hook, pillar, platform, source_reference").eq("coach_id", coachId).order("updated_at", { ascending: false }).limit(1000);
  const list = (data ?? []) as { id: string; title: string; hook: string | null; pillar: string | null; platform: string | null; source_reference: string | null }[];
  if (/^[0-9a-f-]{8,36}$/i.test(r)) {
    const byId = list.find((s) => s.id.toLowerCase().startsWith(r.toLowerCase()));
    if (byId) return byId;
  }
  return list.map((s) => ({ s, sc: fuzzyScore(s.title, r) })).filter((x) => x.sc >= 0).sort((a, b) => b.sc - a.sc)[0]?.s ?? null;
}

async function findCheckin(admin: Admin, clientId: string, week: unknown) {
  let q = admin
    .from("check_ins")
    .select("id, week_start, weight_avg, nutrition_adherence, sleep_hours, general_feeling, biggest_win, upcoming_obstacles, coach_questions, client_notes, coach_notes, coach_replied_at")
    .eq("client_id", clientId)
    .order("week_start", { ascending: false })
    .limit(1);
  if (isDate(week)) q = q.eq("week_start", week);
  const { data } = await q.maybeSingle();
  return data as Record<string, string | number | null> | null;
}

type ProgramDayRow = { id: string; day_label: string; weekday: number | null; position: number; notes?: string | null };
type ExerciseRow = { day_id: string; name: string; sets: number | null; reps: string | null; rir: number | null; rest_seconds: number | null; notes: string | null; position: number; tempo?: string | null };

async function activeProgram(admin: Admin, userId: string) {
  const { data: prog } = await admin.from("programs").select("id, name").eq("client_id", userId).eq("is_active", true).order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (!prog) return null;
  const { data: days } = await admin.from("program_days").select("*").eq("program_id", prog.id).order("position");
  return { id: prog.id as string, name: prog.name as string, days: (days ?? []) as ProgramDayRow[] };
}

export function dailyToolsForRole(role: Role) {
  return DAILY_TOOLS.filter((t) => t.roles.includes(role)).map((t) => ({ name: t.name, description: t.description, inputSchema: t.inputSchema }));
}

export async function callDailyTool(ownerId: string, role: Role, name: string, args: Record<string, unknown>) {
  const tool = DAILY_TOOLS.find((t) => t.name === name);
  if (!tool) return null;
  if (!tool.roles.includes(role)) return text("Cet outil est réservé aux coachs.");
  const admin = createAdminClient();
  const today = todayInParis();

  switch (name) {
    case "clients_a_relancer": {
      const { flagged, quiet, onTrack } = await getPrioritizedCoachView(ownerId);
      const { data: clients } = await admin.from("profiles").select("id, full_name").eq("coach_id", ownerId).eq("role", "client").neq("id", ownerId).limit(300);
      const names = new Map(((clients ?? []) as { id: string; full_name: string | null }[]).map((c) => [c.id, c.full_name ?? "Sans nom"]));
      const { data: pending } = names.size
        ? await admin.from("check_ins").select("client_id, week_start").is("coach_replied_at", null).gte("week_start", shift(today, -21)).in("client_id", [...names.keys()]).order("week_start", { ascending: false })
        : { data: [] };
      const lines: string[] = [];
      if (flagged.length) {
        lines.push(`${flagged.length} client(s) avec une alerte :`);
        for (const f of flagged.slice(0, 30)) lines.push(`- [${f.light}] ${f.clientName ?? "Sans nom"} : ${f.alerts.map((a) => `${a.label} (${a.severity === "high" ? "urgent" : a.severity === "medium" ? "à surveiller" : "léger"})`).join(" ; ")}. Piste : ${f.alerts[0].suggestion} ${TRAFFIC_LIGHT_QUESTION[f.light]}`);
      }
      const pend = (pending ?? []) as { client_id: string; week_start: string }[];
      if (pend.length) {
        lines.push(`${pend.length} bilan(s) hebdo en attente de ta réponse :`);
        for (const p of pend.slice(0, 30)) lines.push(`- ${names.get(p.client_id) ?? "Client"}, semaine du ${p.week_start}`);
      }
      if (quiet.length) {
        lines.push(`${quiet.length} client(s) sans appel depuis 30 jours ou plus :`);
        for (const q of quiet.slice(0, 30)) lines.push(`- ${q.clientName ?? "Sans nom"} : ${q.lastContactDays == null ? "jamais eu d'appel" : `dernier appel il y a ${q.lastContactDays} jours`}`);
      }
      if (onTrack.length) {
        lines.push(`${onTrack.length} client(s) au vert, à féliciter : ${onTrack.slice(0, 30).map((o) => o.clientName ?? "Sans nom").join(", ")}`);
      }
      return text(lines.length ? lines.join("\n") : "Personne à relancer : aucun signal sur tes clients actifs.");
    }

    case "lire_checkin": {
      const client = await findOwnClient(admin, ownerId, str(args.client, 100));
      if (!client) return text("Aucun de tes clients ne correspond à ce nom.");
      const c = await findCheckin(admin, client.id, args.semaine);
      if (!c) return text(`Aucun bilan hebdo trouvé pour ${client.name}${isDate(args.semaine) ? ` la semaine du ${args.semaine}` : ""}.`);
      const lines = [
        `Bilan hebdo de ${client.name}, semaine du ${c.week_start}`,
        c.weight_avg != null ? `Poids moyen : ${fr(Number(c.weight_avg), 1)} kg` : null,
        c.nutrition_adherence != null ? `Adhésion nutrition : ${c.nutrition_adherence}` : null,
        c.sleep_hours != null ? `Sommeil : ${c.sleep_hours} h` : null,
        c.general_feeling != null ? `Ressenti général : ${c.general_feeling}` : null,
        c.biggest_win ? `Sa plus grande victoire : ${c.biggest_win}` : null,
        c.upcoming_obstacles ? `Obstacles à venir : ${c.upcoming_obstacles}` : null,
        c.coach_questions ? `Ses questions : ${c.coach_questions}` : null,
        c.client_notes ? `Ses notes : ${c.client_notes}` : null,
        c.coach_replied_at ? `Ton retour (envoyé) : ${c.coach_notes ?? ""}` : "Pas encore de retour de ta part.",
      ].filter(Boolean);
      return text(lines.join("\n"));
    }

    case "repondre_checkin": {
      const retour = joinReply(str(args.retour, 5000), str(args.geste, 140));
      if (!retour) return text("Le retour est vide, rien n'a été envoyé.");
      if (await limited(`mcp-checkin-reply:${ownerId}`, PRESETS.write.limit, PRESETS.write.windowSeconds)) return text("Trop d'envois d'un coup, réessaie dans un instant.");
      const client = await findOwnClient(admin, ownerId, str(args.client, 100));
      if (!client) return text("Aucun de tes clients ne correspond à ce nom.");
      const c = await findCheckin(admin, client.id, args.semaine);
      if (!c) return text(`Aucun bilan hebdo trouvé pour ${client.name}.`);
      const isUpdate = c.coach_replied_at != null;
      const { error } = await admin
        .from("check_ins")
        .update({ coach_notes: retour, coach_replied_at: new Date().toISOString() })
        .eq("id", String(c.id))
        .eq("client_id", client.id);
      if (error) return text("Envoi impossible, réessaie.");
      const flat = retour.replace(/\s+/g, " ");
      await notifyUser(client.id, {
        type: isUpdate ? "client_checkin_reply_updated" : "client_checkin_reply",
        title: isUpdate ? "Ton coach a mis à jour son retour" : "Ton coach a répondu à ton check-in",
        body: flat.length > 90 ? `${flat.slice(0, 90)}…` : flat,
        url: "/dashboard/client/checkin",
        senderId: ownerId,
      }).catch(() => undefined);
      return text(`Retour ${isUpdate ? "mis à jour" : "envoyé"} à ${client.name} (semaine du ${c.week_start}). Notification envoyée.`);
    }

    case "envoyer_message": {
      const texte = str(args.texte, 2000);
      if (!texte) return text("Message vide, rien n'a été envoyé.");
      if (await limited(`mcp-message:${ownerId}`, 60, 3600)) return text("Trop de messages envoyés cette heure-ci, réessaie plus tard.");
      const client = await findOwnClient(admin, ownerId, str(args.client, 100));
      if (!client) return text("Aucun de tes clients ne correspond à ce nom.");
      const { error } = await admin.from("messages").insert({ conversation_id: client.id, sender_id: ownerId, receiver_id: client.id, type: "text", content: texte, is_read: false });
      if (error) return text("Envoi impossible, réessaie.");
      await sendPushToUser(client.id, "Message de ton coach", texte.slice(0, 140), "/dashboard/client/messages").catch(() => undefined);
      return text(`Message envoyé à ${client.name}.`);
    }

    case "modifier_script": {
      const script = await findOwnScript(admin, ownerId, str(args.script, 200));
      if (!script) return text("Script introuvable dans ton Studio. Utilise mes_scripts pour voir les identifiants.");
      const source = cleanSource(args.source);
      args = digitsIn(args);
      const patch: Record<string, string | null | string[] | ScriptBullets> = { updated_at: new Date().toISOString() };
      // Remarques de style : elles informent, elles ne bloquent plus (lib/script-notes.ts).
      const notes: (string | null)[] = [middleNote(script.platform ?? "reel", typeof args.contenu === "string" ? args.contenu : "")];
      if (args.points_cles && typeof args.points_cles === "object") {
        const pc = args.points_cles as Record<string, unknown>;
        const bullets = sanitizeBullets({ main: pc.idee, points: pc.points, cta: pc.cta, opening: pc.ouverture, screens: pc.ecrans });
        // Un champ vide effaçait les points clés (29/12/2026) : on garde ceux d'avant.
        if (!bullets) return text("points_cles est vide : rien n'a été enregistré. Donne les points, ou enlève ce champ pour garder ceux d'avant.");
        patch.bullets = bullets;
        notes.push(openingNote(script.platform ?? "reel", bullets));
      }
      if (typeof args.titre === "string") {
        const t = str(args.titre, 200);
        if (!t) return text("Le titre ne peut pas être vide.");
        if (script.platform === "reel") {
          notes.push(reelTitleRefusal(t) ?? reelTitleSubjectRefusal(t), reelTopicRefusal(script.platform, t));
          const twin = duplicateTitleRefusal(t, await takenReelTitles(admin, ownerId, script.id));
          if (twin) return text(twin);
        }
        // Un nouveau titre dit de quel vrai titre il part (25/12) : on le note, on ne bloque pas.
        if (t !== script.title) {
          const origin = cleanTitleOrigin(args.titre_origine);
          notes.push(titleOriginRefusal(script.platform, t, origin));
          if (origin) patch.source_reference = withTitleOrigin(script.source_reference, origin);
        }
        patch.title = t;
      }
      if (typeof args.accroche === "string") patch.hook = str(args.accroche, 500) || null;
      if (typeof args.contenu === "string") {
        patch.content = str(args.contenu, SCRIPT_CONTENT_MAX) || null;
        const tooLong = reelLengthRefusal(script.platform, patch.content);
        if (tooLong) return text(tooLong);
        // Contenu réécrit sans nouvelle accroche : l'accroche suit la première ligne dite.
        if (typeof args.accroche !== "string") {
          const derived = currentHook(patch.content, script.hook);
          if (derived) patch.hook = derived;
        }
      }
      if (typeof args.cta === "string") {
        // Notes de production collées au CTA : elles vont dans le brouillon (01/12).
        const split = splitInternalNote(args.cta);
        patch.cta = str(split.clean ?? "", 500) || null;
        if (split.note) {
          const { data: cur } = await admin.from("coach_scripts").select("draft").eq("id", script.id).eq("coach_id", ownerId).maybeSingle();
          patch.draft = appendToDraft((cur as { draft?: string | null } | null)?.draft ?? null, split.note);
        }
      }
      if (typeof args.description === "string") patch.instagram_caption = str(args.description, 5000) || null;
      if (typeof args.statut === "string") {
        if (!["a_tourner", "tourne"].includes(args.statut)) return text("Statut invalide : a_tourner ou tourne (pour publier, utilise publier_script).");
        patch.status = args.statut;
      }
      if (args.format_contenu !== undefined && args.format_contenu !== null && args.format_contenu !== "") {
        if (!isContentFormatId(args.format_contenu)) return text(`Format de contenu inconnu. Valeurs possibles : ${CONTENT_FORMAT_IDS.join(", ")}.`);
        const policy = claudeFormatRefusal(script.platform ?? "reel", args.format_contenu);
        if (policy) return text(policy);
        patch.content_format = args.format_contenu;
      }
      if (typeof args.pilier === "string" && args.pilier.trim()) {
        const noSeries = reelSeriesRefusal(script.platform, args.pilier);
        if (noSeries) return text(noSeries);
        patch.pillar = (script.platform === "reel" ? reelSeriesOf(args.pilier)?.label : null) ?? str(args.pilier, 100);
      }
      const trialHooks = parseTrialHooks(args.accroches_essai);
      if (trialHooks.length) patch.hook_variants = trialHooks;
      const newSubject = typeof patch.title === "string" && patch.title !== script.title && patch.content !== undefined;
      // Nouveau texte : il dit de quelle transcription il part. Une petite correction ne redemande rien.
      if (typeof patch.content === "string" && !source) {
        const { data: cur } = await admin.from("coach_scripts").select("content").eq("id", script.id).eq("coach_id", ownerId).maybeSingle();
        const small = !newSubject && isSmallEdit((cur as { content?: string | null } | null)?.content, patch.content);
        if (!small) {
          const noSource = sourceRefusal(script.platform, null, patch.content);
          if (noSource) return text(noSource);
        }
      }
      if (source) {
        if (typeof patch.content !== "string") return text("Donne aussi le contenu : la source se vérifie avec le texte. Rien n'a été enregistré.");
        const badSource = sourceRefusal(script.platform, source, patch.content) ?? await copiedTextRefusal(patch.content);
        if (badSource) return text(badSource);
        const titleLine = typeof patch.source_reference === "string" ? patch.source_reference : script.source_reference;
        patch.source_reference = withTitleOrigin(sourceReference(source, script.source_reference), null, titleLine);
      }
      const staleHooks = staleTrialHooksRefusal(script.platform, newSubject, trialHooks);
      if (staleHooks) return text(staleHooks);
      if (Object.keys(patch).length === 1 && !(script.platform === "reel" && typeof args.sujet === "string")) return text("Aucun champ à modifier.");
      // Points clés et texte doivent raconter le même reel (16/12) : le coach
      // tourne depuis les points. On compare l'état final des deux.
      if (script.platform === "reel" && (patch.content !== undefined || patch.bullets !== undefined)) {
        const { data: cur } = await admin.from("coach_scripts").select("content, bullets").eq("id", script.id).eq("coach_id", ownerId).maybeSingle();
        const row = cur as { content?: string | null; bullets?: unknown } | null;
        const finalContent = patch.content !== undefined ? (patch.content as string | null) : (row?.content ?? null);
        const finalBullets = patch.bullets !== undefined ? (patch.bullets as ScriptBullets | null) : sanitizeBullets(row?.bullets);
        const drift = bulletsDriftRefusal(finalBullets, finalContent);
        if (drift) return text(drift);
      }
      // La description demande la même chose que la vidéo, jamais un autre guide.
      // CTA changé sans description : elle est réécrite depuis le nouveau CTA.
      if (script.platform === "reel" && (patch.cta !== undefined || patch.content !== undefined || patch.instagram_caption !== undefined || typeof args.sujet === "string")) {
        const { data: cur } = await admin.from("coach_scripts").select("title, content, cta, instagram_caption, pillar").eq("id", script.id).eq("coach_id", ownerId).maybeSingle();
        const given = typeof args.sujet === "string" ? args.sujet : null;
        if (patch.instagram_caption === undefined) {
          // Nouveau reel dans une ancienne fiche : l'ancienne ligne de sujet ne vaut plus rien.
          const noSubject = newSubject || given !== null ? captionSubjectRefusal(given) : null;
          if (noSubject) return text(noSubject);
          const before = (cur as Record<string, string | null> | null)?.instagram_caption;
          if (patch.cta || given) {
            const base = patch.cta ? buildReelCaption(patch.cta as string, { ...(cur as Record<string, string | null> | null), ...patch }) : before;
            patch.instagram_caption = withCaptionSubject(base, given ?? captionSubject(before), newSubject ? null : captionHealthLine(before));
          }
        }
        const merged = { ...(cur as Record<string, string | null> | null), ...patch } as Record<string, string | null>;
        const mismatch = captionAskRefusal(merged.instagram_caption, [merged.cta, merged.content]);
        if (mismatch) return text(mismatch);
      }
      const said = [patch.title, patch.hook, patch.content, patch.cta, ...trialHooks].map((x) => (typeof x === "string" ? x : null));
      const objection = inventedObjectionRefusal(...said) ?? refusedWordRefusal(...said, typeof args.description === "string" ? args.description : null);
      if (objection) return text(objection);
      // Tournures, accroches, rythme : des remarques. Une phrase qui revient d'un
      // reel à l'autre n'est plus signalée : une marque se reconnaît à ce qu'elle répète.
      const tics = findAiTics([patch.title, patch.hook, patch.content, patch.cta, patch.instagram_caption, ...trialHooks].filter((x): x is string => typeof x === "string").join("\n"));
      if (tics.length) notes.push(aiTicsRefusal(tics));
      const weak = findWeakHooks(typeof patch.hook === "string" ? patch.hook : null, typeof patch.content === "string" ? patch.content : null);
      if (weak.length) notes.push(weakHooksRefusal(weak));
      if (typeof patch.content === "string") {
        const stranger = strangerRefusal(script.platform, patch.content);
        if (stranger) return text(stranger);
        notes.push(bodyRefusal(script.platform, patch.content), reportedSourceRefusal(script.platform, patch.content), rhythmRefusal(script.platform, patch.content), connectorRefusal(script.platform, patch.content));
      }
      notes.push(officialToneRefusal(script.platform, [patch.content, patch.cta].filter((x) => typeof x === "string").join("\n")));
      // Les mots que disent les créateurs (mesurés) : celui qu'on a écrit, et le leur.
      if (typeof patch.content === "string") notes.push(...creatorWordNotes(patch.content), await unsaidWordsNote(patch.content));
      // La fin d'un reel est dite : elle reste dans le texte lu (lib/reel-ending.ts).
      if (script.platform === "reel" && (typeof patch.content === "string" || typeof patch.cta === "string")) {
        const { data: cur } = await admin.from("coach_scripts").select("content, cta, bullets").eq("id", script.id).eq("coach_id", ownerId).maybeSingle();
        const row = cur as { content?: string | null; cta?: string | null; bullets?: unknown } | null;
        const body = typeof patch.content === "string" ? patch.content : row?.content;
        const ending = patch.cta !== undefined ? (patch.cta as string | null) : row?.cta;
        const full = withSpokenEnding(body, ending, row?.cta);
        if (full) patch.content = full;
        // Nouvelle fin sans nouveaux points clés : leur dernière ligne suit. Elle ne
        // garde que ce qui se dit : une question reste dans la légende.
        const kept = patch.bullets === undefined && patch.cta !== undefined ? sanitizeBullets(row?.bullets) : null;
        if (kept) patch.bullets = { ...kept, cta: isSpokenAsk(patch.cta as string | null) ? (patch.cta as string) : "" };
      }
      // Sauvegarde l'ancien texte avant de le remplacer (colonne previous_version),
      // pour pouvoir revenir en arrière. Le plus ancien état reste dans `earlier_version`.
      if (patch.bullets !== undefined || patch.title !== undefined || patch.hook !== undefined || patch.content !== undefined || patch.cta !== undefined || patch.instagram_caption !== undefined) {
        const { data: before } = await admin.from("coach_scripts").select("title, hook, content, cta, pillar, bullets, source_reference, instagram_caption, previous_version").eq("id", script.id).eq("coach_id", ownerId).maybeSingle();
        if (before) {
          const { previous_version: older, ...current } = before as Record<string, unknown>;
          await admin.from("coach_scripts").update({ previous_version: { ...current, raison: "Modification via Claude", saved_at: new Date().toISOString(), ...(older ? { earlier_version: older } : {}) } }).eq("id", script.id).eq("coach_id", ownerId);
        }
      }
      const { error } = await admin.from("coach_scripts").update(patch).eq("id", script.id).eq("coach_id", ownerId);
      if (error && patch.content_format && isMissingColumnError(error)) return text("Les formats de contenu ne sont pas encore activés dans la base EP Coaching. Réessaie sans format_contenu.");
      if (error && "bullets" in patch && isMissingColumnError(error)) return text("La version Points clés n'est pas encore activée dans la base. Réessaie sans points_cles.");
      if (error) return text("Modification impossible, réessaie.");
      // Un « commente XXX » sans guide derrière fait commenter des gens à qui on ne peut rien envoyer.
      const ctaWarning = patch.cta !== undefined || patch.content !== undefined
        ? await ctaGuideRecap([patch.cta, patch.content].filter(Boolean).join("\n"), getLeadMagnetTitleByAnyKeyword).catch(() => "")
        : "";
      if (patch.content_format) return text(`Script « ${patch.title ?? script.title} » mis à jour (${Object.keys(patch).length - 1} champ(s)), format ${getContentFormat(String(patch.content_format)).label}.${ctaWarning}${notesBlock(notes)}`);
      return text(`Script « ${patch.title ?? script.title} » mis à jour (${Object.keys(patch).length - 1} champ(s)).${ctaWarning}${notesBlock(notes)}`);
    }

    case "publier_script": {
      const script = await findOwnScript(admin, ownerId, str(args.script, 200));
      if (!script) return text("Script introuvable dans ton Studio. Utilise mes_scripts pour voir les identifiants.");
      // Même geste que « Publié » dans le Studio (lib/script-publish.ts).
      if (args.annuler === true) {
        const back = await reopenPublishedScript(admin, ownerId, script.id);
        if (back.error) return text(`« ${script.title} » n'est pas dans les publiés, rien à annuler.`);
        return text(`« ${script.title} » n'est plus compté comme publié : il est de retour dans le Studio.`);
      }
      const res = await markScriptPublished(admin, ownerId, script.id);
      if (res.error) return text(res.error);
      if (res.already) return text(`« ${script.title} » était déjà publié.`);
      return text(`« ${script.title} » marqué publié : il part à la corbeille du Studio, récupérable pendant 30 jours.`);
    }

    case "verifier_tournures": {
      const asked = Array.isArray(args.expressions) ? args.expressions : [args.expressions];
      const list = asked.map((e) => str(e, 80)).filter(Boolean).slice(0, 40);
      if (!list.length) return text("Donne au moins une expression.");
      return text(await saidReport(list));
    }

    case "lister_guides": {
      const limit = Math.round(numArg(args.nombre, 1, 50) ?? 15);
      const base = APP_URL;
      if (args.mes_guides === true) {
        const mine = (await getCoachLeadMagnets(ownerId)).slice(0, limit);
        return text(mine.length ? mine.map((g) => `- ${g.keyword} · ${g.title}${g.published ? "" : " (brouillon)"} · ${guideDmLink(base, g.slug, g.keyword)}`).join("\n") : "Tu n'as pas encore écrit de guide.");
      }
      const query = str(args.recherche, 100);
      const { items, total } = await searchLeadMagnets({ query: query || undefined, limit });
      if (!items.length) return text(query ? `Aucun guide ne correspond à « ${query} ».` : "Aucun guide publié.");
      return text([`${total} guide(s)${query ? ` pour « ${query} »` : ""}, les ${items.length} premiers :`, ...items.map((g) => `- ${g.keyword} · ${g.title} · ${guideDmLink(base, g.slug, g.keyword)}`)].join("\n"));
    }

    case "etat_du_systeme": {
      return text(businessLoopText(await loadBusinessLoop(ownerId)));
    }

    case "resume_business": {
      const days = Math.round(numArg(args.jours, 7, 365) ?? 30);
      const since = shift(today, -days);
      const { data: clients } = await admin.from("profiles").select("id, email, subscription_status, start_date").eq("coach_id", ownerId).eq("role", "client").neq("id", ownerId).limit(1000);
      // Comptes démo et de test exclus des chiffres (lib/internal-accounts.ts).
      const list = ((clients ?? []) as { id: string; email: string | null; subscription_status: string | null; start_date: string | null }[]).filter(isRealAccount);
      const [checks, finance, calls, scripts, published] = await Promise.all([
        list.length ? admin.from("check_ins").select("id", { count: "exact", head: true }).is("coach_replied_at", null).gte("week_start", shift(today, -21)).in("client_id", list.map((c) => c.id)) : Promise.resolve({ count: 0 }),
        admin.from("coach_finance_entries").select("kind, amount").eq("coach_id", ownerId).gte("entry_date", since),
        admin.from("sales_calls").select("show_up, closed, revenue_amount").eq("coach_id", ownerId).gte("call_date", since),
        admin.from("coach_scripts").select("status").eq("coach_id", ownerId).neq("status", "publie").limit(1000),
        admin.from("content_published_log").select("id", { count: "exact", head: true }).eq("coach_id", ownerId).gte("published_at", `${since}T00:00:00Z`),
      ]);
      const lines = [`Résumé business des ${days} derniers jours`];
      const paying = list.filter((c) => c.subscription_status === "active").length;
      const fresh = list.filter((c) => c.start_date && c.start_date.slice(0, 10) >= since).length;
      lines.push(`Clients : ${paying} payant(s) sur ${list.length} suivi(s), ${fresh} nouveau(x) sur la période. Bilans hebdo à traiter : ${checks.count ?? 0}.`);
      const fin = (finance.data ?? []) as { kind: string; amount: number }[];
      if (fin.length) {
        const rev = fin.filter((f) => f.kind === "revenu").reduce((s, f) => s + Number(f.amount || 0), 0);
        const dep = fin.filter((f) => f.kind === "depense").reduce((s, f) => s + Number(f.amount || 0), 0);
        lines.push(`Revenus notés : ${fr(rev, 2)} €, dépenses : ${fr(dep, 2)} €, solde : ${fr(rev - dep, 2)} €.`);
      } else lines.push("Revenus et dépenses : rien de noté sur la période (Business > Compta).");
      const cl = (calls.data ?? []) as { show_up: boolean | null; closed: boolean | null; revenue_amount: number | null }[];
      if (cl.length) {
        const shown = cl.filter((c) => c.show_up === true).length;
        const closed = cl.filter((c) => c.closed === true).length;
        const ca = cl.reduce((s, c) => s + Number(c.revenue_amount ?? 0), 0);
        lines.push(`Appels de vente : ${cl.length} prévu(s), ${shown} présent(s), ${closed} closé(s), ${fr(ca, 2)} € signés.`);
      }
      const sc = (scripts.data ?? []) as { status: string }[];
      lines.push(`Contenus : ${sc.filter((s) => s.status === "a_tourner").length} script(s) à tourner, ${sc.filter((s) => s.status === "tourne").length} tourné(s) à publier, ${published.count ?? 0} publié(s) sur la période.`);
      return text(lines.join("\n"));
    }

    case "mon_agenda": {
      const date = isDate(args.date) ? args.date : today;
      const { data } = await admin.from("schedule_blocks").select("day_of_week, specific_date, skipped_dates, start_time, end_time, label, notes, tasks, notify").eq("owner_id", ownerId).order("start_time");
      const blocks = ((data ?? []) as { day_of_week: number; specific_date: string | null; skipped_dates?: string[] | null; start_time: string; end_time: string; label: string; notes: string | null; tasks: string[] | null; notify: boolean }[])
        .filter((b) => isBlockOnDate(b, date, isoDowOf(date)));
      if (!blocks.length) return text(`Rien dans ton agenda le ${DAYS[isoDowOf(date)]} ${date}.`);
      return text([`Agenda du ${DAYS[isoDowOf(date)]} ${date}`, ...blocks.map((b) => `- ${b.start_time.slice(0, 5)} à ${b.end_time.slice(0, 5)} : ${b.label}${b.notify ? " (rappel)" : ""}${b.tasks?.length ? `, à faire : ${b.tasks.join(", ")}` : ""}${b.notes ? `. ${b.notes.replace(/\s+/g, " ").slice(0, 160)}` : ""}`)].join("\n"));
    }

    case "ajouter_bloc_agenda": {
      const label = str(args.titre, 200);
      if (!label) return text("Titre obligatoire.");
      if (!isTime(args.debut) || !isTime(args.fin)) return text("Heures au format HH:MM (ex. 07:30).");
      const start = `${(args.debut as string).trim()}:00`;
      const end = `${(args.fin as string).trim()}:00`;
      if (end <= start) return text("L'heure de fin doit être après l'heure de début.");
      if (await limited(`mcp-agenda:${ownerId}`, PRESETS.write.limit, PRESETS.write.windowSeconds)) return text("Trop d'ajouts d'un coup, réessaie dans un instant.");
      const notes = str(args.notes, 2000) || null;
      const notify = args.rappel === true;
      let rows: Record<string, unknown>[];
      if (isDate(args.date)) {
        if (args.date < today || args.date > shift(today, 366)) return text("Date hors limites : d'aujourd'hui à un an maximum.");
        const dow = isoDowOf(args.date);
        rows = [{ owner_id: ownerId, day_of_week: dow, specific_date: args.date, start_time: start, end_time: end, label, notes, tasks: [], notify, last_notified_at: args.date === today && isBlockTimeAlreadyPastToday(dow, start) ? new Date().toISOString() : null }];
      } else {
        const days = [...new Set((Array.isArray(args.jours) ? args.jours : []).map((d) => Math.round(Number(d))).filter((d) => d >= 1 && d <= 7))];
        if (!days.length) return text("Donne une date (bloc ponctuel) ou des jours de 1 à 7 (bloc chaque semaine).");
        rows = days.map((dow) => ({ owner_id: ownerId, day_of_week: dow, start_time: start, end_time: end, label, notes, tasks: [], notify, last_notified_at: isBlockTimeAlreadyPastToday(dow, start) ? new Date().toISOString() : null }));
      }
      const { error } = await admin.from("schedule_blocks").insert(rows);
      if (error) return text("Ajout impossible, réessaie.");
      return text(isDate(args.date)
        ? `Bloc « ${label} » ajouté le ${args.date} de ${start.slice(0, 5)} à ${end.slice(0, 5)}${notify ? ", avec rappel" : ""}.`
        : `Bloc « ${label} » ajouté chaque ${rows.map((r) => DAYS[r.day_of_week as number]).join(", ")} de ${start.slice(0, 5)} à ${end.slice(0, 5)}${notify ? ", avec rappel" : ""}.`);
    }

    case "ma_seance_du_jour": {
      const date = isDate(args.date) ? args.date : today;
      const prog = await activeProgram(admin, ownerId);
      if (!prog || !prog.days.length) return text("Pas de programme actif dans EP Coaching pour l'instant.");
      const dow = isoDowOf(date);
      const { data: sessions } = await admin.from("sessions").select("id, day_label, is_completed, session_date").eq("client_id", ownerId).gte("session_date", weekStartOf(date)).lte("session_date", date);
      const week = (sessions ?? []) as { id: string; day_label: string | null; is_completed: boolean; session_date: string }[];
      const ss = week.filter((s) => s.session_date === date);
      // Même règle que l'appli : déjà faite plus tôt dans la semaine, on propose celle qui reste.
      const day = sessionOfDay(prog.days, week.filter((s) => s.is_completed).map((s) => ({ day_label: s.day_label ?? "", session_date: s.session_date })), date);
      if (!day) {
        return text([
          `Programme « ${prog.name} » : aucune séance placée le ${DAYS[dow]}${ss.length ? `, mais une séance notée ce jour-là : ${ss.map((s) => s.day_label).join(", ")}` : " (jour de repos ou jour libre)"}.`,
          `Séances du programme : ${prog.days.map((d) => `${d.day_label}${d.weekday ? ` (${DAYS[d.weekday]})` : ""}`).join(", ")}.`,
        ].join("\n"));
      }
      const { data: ex } = await admin.from("exercises").select("*").eq("day_id", day.id).order("position");
      const lines = [`${DAYS[dow]} ${date} : ${day.day_label} (programme « ${prog.name} »)`];
      if (day.notes) lines.push(`Consigne : ${day.notes}`);
      for (const e of (ex ?? []) as ExerciseRow[]) {
        lines.push(`- ${e.name} : ${e.sets ?? "?"} × ${e.reps ?? "?"}${e.rir != null ? `, RIR ${e.rir}` : ""}${e.rest_seconds ? `, repos ${Math.round(e.rest_seconds / 60 * 10) / 10} min` : ""}${e.tempo ? `, tempo ${e.tempo}` : ""}${e.notes ? ` (${e.notes.replace(/\s+/g, " ").slice(0, 120)})` : ""}`);
      }
      const done = ss.find((s) => s.day_label === day.day_label) ?? ss[0];
      if (done) {
        const { data: sets } = await admin.from("session_sets").select("exercise_name, set_number, weight_kg, reps_actual").eq("session_id", done.id).order("created_at");
        const rows = (sets ?? []) as { exercise_name: string; set_number: number; weight_kg: number | null; reps_actual: number | null }[];
        lines.push(`Séance ${done.is_completed ? "terminée" : "en cours"} : ${rows.length ? rows.map((r) => `${r.exercise_name} série ${r.set_number} ${fr(Number(r.weight_kg ?? 0), 1)} kg × ${r.reps_actual ?? "?"}`).join(", ") : "aucune série notée"}.`);
      } else lines.push("Pas encore commencée.");
      return text(lines.join("\n"));
    }

    case "ma_diete_du_jour": {
      const date = isDate(args.date) ? args.date : today;
      const plan = await getActivePlan(admin, ownerId);
      const items = planItemsFor(plan, date);
      const { data: logs } = await admin.from("food_logs").select("meal_slot, calories, proteins, carbs, fats").eq("client_id", ownerId).eq("logged_at", date);
      const eaten = ((logs ?? []) as { calories: number | null; proteins: number | null; carbs: number | null; fats: number | null }[]).reduce((a, r) => ({ k: a.k + Number(r.calories ?? 0), p: a.p + Number(r.proteins ?? 0), g: a.g + Number(r.carbs ?? 0), l: a.l + Number(r.fats ?? 0) }), { k: 0, p: 0, g: 0, l: 0 });
      if (!items.length) return text(`Pas de plan nutrition actif pour le ${date}.${eaten.k ? ` Déjà noté : ${fr(eaten.k)} kcal, ${fr(eaten.p)} g de protéines.` : ""}`);
      const macro = (i: (typeof items)[number]) => ({ k: (i.food.calories_per_100 * i.grams) / 100, p: (i.food.proteins_per_100 * i.grams) / 100, g: (i.food.carbs_per_100 * i.grams) / 100, l: (i.food.fats_per_100 * i.grams) / 100 });
      const tot = items.reduce((a, i) => { const m = macro(i); return { k: a.k + m.k, p: a.p + m.p, g: a.g + m.g, l: a.l + m.l }; }, { k: 0, p: 0, g: 0, l: 0 });
      const lines = [`Diète du ${DAYS[isoDowOf(date)]} ${date}${plan?.name ? ` (plan « ${plan.name} »)` : ""} : ${fr(tot.k)} kcal, ${fr(tot.p)} g protéines, ${fr(tot.g)} g glucides, ${fr(tot.l)} g lipides`];
      for (const s of MEAL_SLOTS) {
        const its = items.filter((i) => i.slot === s.key);
        if (its.length) lines.push(`- ${slotLabel(s.key)} : ${its.map((i) => `${i.food.name} ${fr(i.grams)} g`).join(", ")} (${fr(its.reduce((a, i) => a + macro(i).k, 0))} kcal)`);
      }
      lines.push(eaten.k ? `Déjà mangé : ${fr(eaten.k)} kcal, ${fr(eaten.p)} g protéines, ${fr(eaten.g)} g glucides, ${fr(eaten.l)} g lipides.` : "Rien de noté pour l'instant.");
      return text(lines.join("\n"));
    }

    case "enregistrer_serie": {
      const exercise = str(args.exercice, 200);
      const weight = numArg(args.charge_kg, 0, 1000);
      const reps = numArg(args.reps, 0, 1000);
      const rir = args.rir === undefined ? null : numArg(args.rir, 0, 10);
      if (!exercise || weight === null || reps === null) return text("Exercice, charge (kg) et répétitions obligatoires.");
      if (args.rir !== undefined && rir === null) return text("Le RIR doit être entre 0 et 10.");
      if (await limited(`session-sets:${ownerId}`, 600, 600)) return text("Trop de séries enregistrées d'un coup, réessaie dans un instant.");
      const prog = await activeProgram(admin, ownerId);
      const { isoDow } = nowInParis();
      const wanted = str(args.seance, 100);
      const byName = wanted && prog ? prog.days.map((d) => ({ d, s: fuzzyScore(d.day_label, wanted) })).filter((x) => x.s >= 0).sort((a, b) => b.s - a.s)[0]?.d : undefined;
      const { data: doneRows } = byName || !prog ? { data: [] } : await admin.from("sessions").select("day_label, session_date").eq("client_id", ownerId).eq("is_completed", true).gte("session_date", weekStartOf(today)).lte("session_date", today);
      const plannedDay = byName ?? (prog ? sessionOfDay(prog.days, (doneRows ?? []) as { day_label: string; session_date: string }[], today) ?? undefined : undefined);
      // Séance du jour déjà ouverte (même règle que l'appli : on reprend au
      // lieu d'en créer une deuxième), sinon on la démarre.
      let q = admin.from("sessions").select("id, day_label").eq("client_id", ownerId).eq("session_date", today).eq("is_completed", false).order("created_at", { ascending: false }).limit(1);
      if (plannedDay) q = q.eq("day_label", plannedDay.day_label);
      const { data: open } = await q.maybeSingle();
      let sessionId = (open as { id: string } | null)?.id ?? null;
      let dayLabel = (open as { day_label: string } | null)?.day_label ?? plannedDay?.day_label ?? "Séance libre";
      if (!sessionId) {
        const { data: created, error } = await admin.from("sessions").insert({ client_id: ownerId, program_id: prog?.id ?? null, day_label: dayLabel, session_date: today, is_completed: false, warmup_validated: false }).select("id").single();
        if (error || !created) return text("Impossible de démarrer la séance, réessaie.");
        sessionId = (created as { id: string }).id;
        dayLabel = plannedDay?.day_label ?? dayLabel;
      }
      let setNumber = args.numero_serie === undefined ? null : numArg(args.numero_serie, 1, 50);
      if (setNumber === null) {
        const { count } = await admin.from("session_sets").select("id", { count: "exact", head: true }).eq("session_id", sessionId).eq("exercise_name", exercise);
        setNumber = (count ?? 0) + 1;
      }
      const row = { session_id: sessionId, exercise_name: exercise, set_number: Math.round(setNumber), weight_kg: Math.round(weight * 100) / 100, reps_actual: Math.round(reps), rir_actual: rir === null ? null : Math.round(rir) };
      const { data: existing } = await admin.from("session_sets").select("id").eq("session_id", sessionId).eq("exercise_name", exercise).eq("set_number", row.set_number).order("created_at", { ascending: false }).limit(1).maybeSingle();
      const { error } = existing
        ? await admin.from("session_sets").update(row).eq("id", (existing as { id: string }).id).eq("session_id", sessionId)
        : await admin.from("session_sets").insert(row);
      if (error) return text("Enregistrement impossible, réessaie.");
      return text(`${exercise}, série ${row.set_number} : ${fr(row.weight_kg, 1)} kg × ${row.reps_actual}${row.rir_actual != null ? ` (RIR ${row.rir_actual})` : ""}, notée dans « ${dayLabel} ». Termine la séance dans l'appli pour qu'elle compte dans ton logbook et tes records.`);
    }

    case "mes_progres": {
      const weeks = Math.round(numArg(args.semaines, 2, 26) ?? 8);
      const since = shift(today, -weeks * 7);
      const [{ data: logs }, { data: sessions }, { data: prs }, { data: foods }] = await Promise.all([
        admin.from("daily_logs").select("log_date, weight_morning, steps, sleep_hours").eq("client_id", ownerId).gte("log_date", since).order("log_date"),
        admin.from("sessions").select("session_date").eq("client_id", ownerId).eq("is_completed", true).gte("session_date", since),
        admin.from("personal_records").select("exercise_name, weight_kg, reps, achieved_at").eq("client_id", ownerId),
        readFollowedFood([ownerId], since),
      ]);
      const L = (logs ?? []) as { log_date: string; weight_morning: number | null; steps: number | null; sleep_hours: number | null }[];
      const lines = [`Tes progrès sur ${weeks} semaines`];
      const weekKey = (d: string) => shift(d, -(isoDowOf(d) - 1));
      const byWeek = new Map<string, number[]>();
      for (const l of L) if (l.weight_morning != null) byWeek.set(weekKey(l.log_date), [...(byWeek.get(weekKey(l.log_date)) ?? []), Number(l.weight_morning)]);
      if (byWeek.size) {
        const avgs = [...byWeek.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([w, v]) => ({ w, a: v.reduce((s, x) => s + x, 0) / v.length }));
        lines.push(`Poids moyen par semaine : ${avgs.map((x) => `${x.w} ${fr(x.a, 1)} kg`).join(", ")}.`);
        if (avgs.length >= 2) {
          const diff = avgs[avgs.length - 1].a - avgs[0].a;
          lines.push(`Évolution : ${diff >= 0 ? "+" : ""}${fr(diff, 1)} kg.`);
        }
      } else lines.push("Poids : pas de pesée notée sur la période.");
      const sess = (sessions ?? []) as { session_date: string }[];
      lines.push(`Séances terminées : ${sess.length} (${fr(sess.length / weeks, 1)} par semaine).`);
      const steps = L.filter((l) => l.steps != null).map((l) => Number(l.steps));
      const sleep = L.filter((l) => l.sleep_hours != null).map((l) => Number(l.sleep_hours));
      if (steps.length) lines.push(`Pas moyens : ${fr(steps.reduce((s, x) => s + x, 0) / steps.length)} par jour.`);
      if (sleep.length) lines.push(`Sommeil moyen : ${fr(sleep.reduce((s, x) => s + x, 0) / sleep.length, 1)} h.`);
      const foodDays = new Set(((foods ?? []) as { logged_at: string }[]).map((f) => f.logged_at)).size;
      lines.push(`Nutrition notée ${foodDays} jour(s) sur ${weeks * 7}.`);
      const P = realRecords((prs ?? []) as { exercise_name: string; weight_kg: number; reps: number | null; achieved_at: string }[]).filter((p) => p.achieved_at >= since).reverse().slice(0, 20);
      lines.push(P.length ? `Records battus : ${P.map((p) => `${p.exercise_name} ${fr(Number(p.weight_kg), 1)} kg${p.reps ? ` × ${p.reps}` : ""} (${p.achieved_at})`).join(", ")}.` : "Pas de nouveau record sur la période.");
      return text(lines.join("\n"));
    }
  }
  return null;
}
