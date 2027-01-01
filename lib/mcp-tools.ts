// Outils supplémentaires du connecteur Claude (2026-10-07) : ce qu'un coach,
// un client ou un membre peut faire en parlant à Claude, sans clé d'API ni
// code. Chaque outil n'agit que sur les données du propriétaire de la clé
// (et, pour un coach, sur ses propres clients).
import { takenReelTitles } from "@/lib/script-publish";
import { splitInternalNote } from "@/lib/internal-note";
import { REEL_SERIES, reelSeriesOf, reelSeriesRefusal } from "@/lib/reel-series";
import { cleanTitleOrigin, TITLE_ORIGIN_SCHEMA, titleOriginRefusal, withTitleOrigin } from "@/lib/title-origin";
import { cleanSource, hasRealSource, SCRIPT_SOURCE_RULE, SOURCE_SCHEMA, sourceReference, sourceRefusal } from "@/lib/script-source";
import { claudeFormatRefusal, currentHook, MISSING_POINTS_REFUSAL, REEL_MAX_WORDS, REEL_MIN_WORDS, WRITE_FROM_MEMORY_RULE, reelLengthRefusal, studioFullRefusal } from "@/lib/claude-writing-policy";
import { bulletsDriftRefusal, openingNote, sanitizeBullets } from "@/lib/script-bullets";
import { middleNote } from "@/lib/script-middle";
import { inventedObjectionRefusal } from "@/lib/invented-objection";
import { withSpokenEnding } from "@/lib/reel-ending";
import { aiTicsRefusal, findAiTics, findWeakHooks, weakHooksRefusal } from "@/lib/ai-tics";
import { bodyRefusal, connectorRefusal, officialToneRefusal, reportedSourceRefusal, rhythmRefusal, strangerRefusal } from "@/lib/script-repetition";
import { notesBlock } from "@/lib/script-notes";
import { creatorWordNotes } from "@/lib/creator-words";
import { copiedTextRefusal, unsaidWordsNote } from "@/lib/spoken-index-server";
import { findRepeatedForms, findSaturatedThemes, repeatedFormsRefusal, saturatedRefusal, subjectText } from "@/lib/saturated-themes";
import { createAdminClient } from "@/lib/supabase-admin";
import { startOfTodayInParis, todayInParis } from "@/lib/dates";
import { engagementProgress, reviewDate, reviewState, type RenewalStatus } from "@/lib/engagement";
import { fuzzyScore } from "@/lib/fuzzy-search";
import { syncDailyNutrition } from "@/lib/nutrition-sync";
import { MEAL_SLOTS } from "@/lib/nutrition-engine";
import { DISCIPLINE_BY_KEY, bestRecords, type PerformanceEntry } from "@/lib/disciplines";
import { cleanPositioning, positioningMarkdown, POSITIONING_KEYS, type Positioning } from "@/lib/positioning";
import { DAILY_TOOLS, dailyToolsForRole, callDailyTool } from "@/lib/mcp-tools-daily";
import { CONTENT_FORMAT_IDS, DEFAULT_CONTENT_FORMAT, getContentFormat, isContentFormatId } from "@/lib/content-formats";
import { reelVisualPromptBlock } from "@/lib/reel-visual-codes";
import { CONTENT_TARGET_DEFS, progressByTarget, targetsFromAnswers, targetsSummary } from "@/lib/content-targets";
import { isFilmableScript, shootingOrder } from "@/lib/shooting-session";
import { daysLeftToFilm } from "@/lib/reel-season";
import { checkWrittenPost, defaultFormatFor, getWrittenPlatform, isFormatAllowed, isWrittenPlatform, writtenPromptRules } from "@/lib/written-content";
import { isMissingColumnError } from "@/lib/coach-ideation";
import { getTrackingProfile } from "@/lib/tracking-profile-server";
import { describeTracking, TRACKING_LEVEL_LABEL } from "@/lib/tracking-profile";
import { getLivedNotes, hasLivedThisWeek } from "@/lib/lived-content-server";
import { STORY_RULES, LIVED_FORMAT_HINTS, WEEKLY_QUESTIONS } from "@/lib/lived-content";
import { YOUTUBE_TOOLS, youtubeToolsForRole, callYoutubeTool } from "@/lib/mcp-tools-youtube";
import { SCRIPT_CONTENT_MAX } from "@/lib/script-limits";
import { getLeadMagnetTitleByAnyKeyword } from "@/lib/lead-magnets";
import { ctaGuideRecap } from "@/lib/cta-keywords";
import { duplicateTitleRefusal, reelTitleRefusal, reelTitleSubjectRefusal } from "@/lib/reel-title";
import { digitsIn } from "@/lib/digits";
import { buildReelCaption, captionAskRefusal, captionSubjectRefusal, withCaptionSubject } from "@/lib/reel-caption";
import { reelTopicRefusal } from "@/lib/reel-topics";
import { daysSince, isStaleScript, staleScripts } from "@/lib/script-staleness";
import { rulesFromAnswers } from "@/lib/studio-rules";
import { ownComment } from "@/lib/post-to";
import { voiceMarkdown } from "@/lib/client-voice";
import { getClientVoice } from "@/lib/client-voice-server";
import { frNumber } from "./fr-number";

type Role = "coach" | "client" | "staff";
type ToolDef = { name: string; description: string; inputSchema: Record<string, unknown>; roles: Role[] };

const ALL: Role[] = ["coach", "client", "staff"];

export const EXTRA_TOOLS: ToolDef[] = [
  {
    name: "ma_journee",
    roles: ALL,
    description: "Résumé d'une journée dans EP Coaching : bilan (poids, sommeil, pas, énergie), repas notés avec calories et macros, séance faite. Par défaut aujourd'hui.",
    inputSchema: { type: "object", properties: { date: { type: "string", description: "AAAA-MM-JJ, aujourd'hui par défaut" } } },
  },
  {
    name: "noter_ma_journee",
    roles: ALL,
    description: "Enregistre des valeurs du bilan du jour dans EP Coaching (seulement celles données) : poids du matin en kg, heures de sommeil, pas, énergie, moral et courbatures de 1 à 5, litres d'eau.",
    inputSchema: {
      type: "object",
      properties: {
        date: { type: "string", description: "AAAA-MM-JJ, aujourd'hui par défaut (7 jours en arrière maximum)" },
        poids_kg: { type: "number" },
        sommeil_heures: { type: "number" },
        pas: { type: "number" },
        energie: { type: "number", description: "1 à 5" },
        moral: { type: "number", description: "1 à 5" },
        courbatures: { type: "number", description: "1 à 5" },
        eau_litres: { type: "number" },
      },
    },
  },
  {
    name: "ajouter_repas",
    roles: ALL,
    description: "Ajoute des aliments au journal nutrition EP Coaching. Chaque aliment est cherché dans la base EP Coaching par son nom (tolérant aux fautes) ; les calories et macros sont calculées par l'appli. Utile après avoir analysé une photo d'assiette.",
    inputSchema: {
      type: "object",
      properties: {
        aliments: {
          type: "array",
          items: { type: "object", properties: { nom: { type: "string" }, grammes: { type: "number" } }, required: ["nom", "grammes"] },
        },
        repas: { type: "string", enum: MEAL_SLOTS.map((s) => s.key), description: "breakfast, morning, lunch, afternoon, preworkout, intraworkout, postworkout ou dinner" },
        date: { type: "string", description: "AAAA-MM-JJ, aujourd'hui par défaut" },
      },
      required: ["aliments", "repas"],
    },
  },
  {
    name: "mes_records",
    roles: ALL,
    description: "Records et dernières performances dans EP Coaching (course, Hyrox, CrossFit, force, rééducation, suivi santé) et les meilleures charges en musculation.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "mon_tracking",
    roles: ALL,
    description: "Niveau de suivi de la personne dans EP Coaching (Simple, Standard ou Avancé), pourquoi, et ce qui est suivi (poids, bilan du jour, alimentation, séances, photos, rappels). Déduit automatiquement du profil ; la personne le change en un tap dans l'appli.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "mes_clients",
    roles: ["coach"],
    description: "Liste des clients du coach avec leur dernier bilan hebdo, s'il attend une réponse, leur dernier bilan du jour et leur poids récent. Sert à savoir qui a besoin d'attention.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "fiche_client",
    roles: ["coach"],
    description: "Fiche d'un client du coach (recherche par nom, tolérante aux fautes) : programme, 4 derniers bilans hebdo avec ses réponses, tendance de poids, séances récentes.",
    inputSchema: { type: "object", properties: { nom: { type: "string" } }, required: ["nom"] },
  },
  {
    name: "mes_scripts",
    roles: ["coach"],
    description: "Scripts du Studio du coach (identifiant court, statut, titre, plateforme, format de contenu, accroche). L'identifiant sert à modifier_script et publier_script. Un script « à tourner » que personne n'a touché depuis le nombre de jours réglé dans le Studio (4 par défaut) est marqué « À CORRIGER » : s'il n'a pas été tourné, c'est qu'il n'est pas assez bon, on le réécrit en priorité. a_corriger: true ne liste que ceux-là, du plus ancien au plus récent.",
    inputSchema: { type: "object", properties: { statut: { type: "string", enum: ["a_tourner", "tourne", "publie"] }, nombre: { type: "number" }, sans_source: { type: "boolean", description: "Seulement les reels et vidéos à tourner dont la transcription d'origine n'est pas connue" }, a_corriger: { type: "boolean", description: "Seulement les scripts à tourner inchangés depuis 4 jours (14 pour YouTube), les plus anciens d'abord" } } },
  },
  {
    name: "plan_de_tournage",
    roles: ["coach"],
    description: "Ce que le coach a à tourner, dans l'ordre de la session de tournage du Studio : scripts vidéo prêts (statut à tourner, avec contenu), regroupés par format pour ne régler le téléphone qu'une fois par type de plan. Les reels liés à une date passent devant, puis le plus récent d'abord, sans enchaîner 2 fois le même créateur d'origine, le même sujet ou le même guide. Donne le format, le titre et l'accroche.",
    inputSchema: { type: "object", properties: { nombre: { type: "number", description: "Nombre maximum de scripts (défaut 30)" } } },
  },
  {
    name: "mes_objectifs_contenu",
    roles: ["coach"],
    description: "Objectifs de contenu du jour fixés par le coach dans son Studio (reels, YouTube, stories et posts Insta, LinkedIn, Threads), ce qui est déjà publié aujourd'hui et ce qui est prêt en stock. À lire AVANT de produire du contenu : produis ce qui manque, jamais au-delà, et rien pour un type sans objectif sauf demande explicite.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "ajouter_script",
    roles: ["coach"],
    description: "Ajoute un script dans le Studio du coach, statut « à tourner ». Claude n'écrit que du face caméra (face_cam) pour les reels et YouTube ; LinkedIn en post_texte ; plus aucun carrousel ni post ou story Instagram. " + WRITE_FROM_MEMORY_RULE + " " + SCRIPT_SOURCE_RULE + ` Un reel fait ${REEL_MIN_WORDS} à ${REEL_MAX_WORDS} mots.` + " Un reel a aussi sa version Points clés (points_cles). Le contenu est le texte lu mot pour mot, en paragraphes courts. Un post écrit arrive dans l'onglet « Posts à publier », jamais dans la file du tournage. Règles des posts écrits : " + (writtenPromptRules("linkedin") ?? "") + " Cas client et storytelling : jamais de client ni d'histoire inventés, un vrai cas (avec accord) ou le parcours du coach ; pour une histoire du quotidien, lis d'abord notes_vecues et n'utilise que ce qu'il y a dedans. Ni chapitre ni timecode dans le texte, ni tiret cadratin.",
    inputSchema: {
      type: "object",
      properties: {
        titre: { type: "string", description: "Reel : le titre hook à l'écran, une ligne, 3 à 7 mots, aucune ponctuation, repris d'un vrai titre (titre_origine). Le sujet est un vrai problème (culpabilité, perte de gras, peur de la salle, regard des autres), jamais un exercice ni une machine : c'est refusé. YouTube : un vrai titre YouTube de Notion, transposé, 85 signes au plus." },
        titre_origine: TITLE_ORIGIN_SCHEMA,
        accroche: { type: "string", description: "La première phrase dite (ou le premier texte à l'écran)" },
        contenu: { type: "string", description: "Le script complet, dans la forme du format choisi" },
        format_contenu: { type: "string", enum: ["face_cam", "post_texte"], description: "face_cam par défaut, post_texte pour LinkedIn" },
        cta: { type: "string", description: "L'appel à l'action de fin" },
        plateforme: { type: "string", enum: ["reel", "youtube", "linkedin"], description: "reel = format court (Instagram, TikTok, Facebook), par défaut. linkedin = post écrit." },
        sujet: { type: "string", description: "Reel : de quoi parle la vidéo, en une phrase naturelle (20 à 140 caractères, sans hashtag), avec les mots que quelqu'un taperait dans la recherche Instagram. Posée dans la description, jamais dite. Obligatoire pour un nouveau reel ou un nouveau sujet, sauf si « description » est donnée." },
        commentaire: { type: "string", description: "LinkedIn, posts sans lien (« Un métier », « Ce que je construis », « Avis tranché ») : le commentaire que le coach colle lui-même sous son post juste après l'avoir publié. 1 ou 2 phrases, un morceau qu'on a gardé hors du post (un exemple, le cas où c'est l'inverse, pourquoi il pose la question). Aucun vécu inventé, jamais un lien, jamais un résumé du post." },
        description: { type: "string", description: "Légende publiée sous un post Instagram (post_insta) ou sous un reel" },
        pilier: { type: "string", description: `Reel : le format du compte, obligatoire (${REEL_SERIES.map((s) => s.label).join(", ")}). YouTube et LinkedIn : libre.` },
        source: SOURCE_SCHEMA,
        points_cles: {
          type: "object",
          description: "Version « Points clés » du script, obligatoire pour un reel : ouverture (ce qu'on voit à l'image dans la première seconde, avant de parler : un geste, un objet, un mouvement), idee (idée principale, question ou cas à résoudre), points (4 à 8 points courts à développer à l'oral), ecrans (même ordre que points : ce qu'on voit à l'image pendant ce point, un objet ou un geste réel de la salle ou du quotidien, \"\" pour rester face caméra ; l'image montre ce qui est dit et change souvent), cta. " + reelVisualPromptBlock(),
          properties: {
            ouverture: { type: "string" },
            ecrans: { type: "array", items: { type: "string" } },
            idee: { type: "string" },
            points: { type: "array", items: { type: "string" } },
            cta: { type: "string" },
          },
        },
      },
      required: ["titre", "contenu"],
    },
  },
  {
    name: "notes_vecues",
    roles: ["coach"],
    description: "Les notes « vécu » du coach (journal, anecdotes, sa semaine, tagguées #vécu) avec les règles du storytelling. À lire AVANT d'écrire un script story, un reel « je raconte ma journée », un post LinkedIn ou un mail personnel. Si rien n'a été noté cette semaine, l'outil le dit : demande-lui alors ce qui s'est passé, ne comble jamais le vide.",
    inputSchema: { type: "object", properties: { jours: { type: "number", description: "Fenêtre en jours, 30 par défaut (max 180)" } } },
  },
  {
    name: "questions_clientes",
    roles: ["coach"],
    description: "Ce que les clients et prospects écrivent vraiment (questions au coach, obstacles, ressentis des check-ins, messages, candidatures, communauté), regroupé par thème avec un angle de contenu et des exemples anonymes. À lire AVANT de chercher des idées de contenu : le coaching est le meilleur marketing. Ne jamais nommer ni reconnaître une personne ; une question qui revient se reprend telle quelle, jamais le cas. Si l'outil ne renvoie rien, ne pas inventer de question de cliente.",
    inputSchema: { type: "object", properties: { jours: { type: "number", description: "Fenêtre en jours, 30 par défaut (max 180)" } } },
  },
  {
    name: "mon_positionnement",
    roles: ["coach"],
    description: "Positionnement du coach rempli dans EP Coaching : niche, résultat promis, avatar client (douleurs, désirs, objections, ses mots), offre, différence, piliers de contenu. À lire avant d'écrire un script, une bio ou une page de vente.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "enregistrer_positionnement",
    roles: ["coach"],
    description: "Met à jour le positionnement du coach dans EP Coaching. Seuls les champs donnés sont modifiés. Champs : " + POSITIONING_KEYS.join(", ") + ".",
    inputSchema: { type: "object", properties: Object.fromEntries(POSITIONING_KEYS.map((k) => [k, { type: "string" }])) },
  },
];

const text = (t: string) => ({ content: [{ type: "text", text: t }] });
const fr = (n: number, d = 0) => frNumber(n, { maximumFractionDigits: d });
const isDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
const shift = (date: string, days: number) => {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};
const numArg = (v: unknown, min: number, max: number): number | null => {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v.replace(",", ".")) : NaN;
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
};

export function toolsForRole(role: Role) {
  return [
    ...EXTRA_TOOLS.filter((t) => t.roles.includes(role)).map((t) => ({ name: t.name, description: t.description, inputSchema: t.inputSchema })),
    ...dailyToolsForRole(role),
    ...youtubeToolsForRole(role),
  ];
}

export async function callExtraTool(ownerId: string, role: Role, name: string, args: Record<string, unknown>) {
  const tool = EXTRA_TOOLS.find((t) => t.name === name);
  if (!tool) {
    if (YOUTUBE_TOOLS.some((t) => t.name === name)) return callYoutubeTool(ownerId, role, name, args);
    return DAILY_TOOLS.some((t) => t.name === name) ? callDailyTool(ownerId, role, name, args) : null;
  }
  if (!tool.roles.includes(role)) return text("Cet outil est réservé aux coachs.");
  const admin = createAdminClient();
  const today = todayInParis();

  switch (name) {
    case "ma_journee": {
      const date = isDate(args.date) ? args.date : today;
      const [{ data: log }, { data: foods }, { data: sessions }] = await Promise.all([
        admin.from("daily_logs").select("weight_morning, sleep_hours, steps, energy, mood, soreness, water_l, training_name").eq("client_id", ownerId).eq("log_date", date).maybeSingle(),
        admin.from("food_logs").select("meal_slot, quantity_g, calories, proteins, carbs, fats, foods(name)").eq("client_id", ownerId).eq("logged_at", date),
        admin.from("sessions").select("day_label, is_completed, duration_minutes").eq("client_id", ownerId).eq("session_date", date),
      ]);
      const lines: string[] = [`Journée du ${date}`];
      if (log) {
        const l = log as Record<string, number | string | null>;
        const parts = [
          l.weight_morning != null && `poids ${fr(Number(l.weight_morning), 1)} kg`,
          l.sleep_hours != null && `sommeil ${fr(Number(l.sleep_hours), 1)} h`,
          l.steps != null && `${fr(Number(l.steps))} pas`,
          l.energy != null && `énergie ${l.energy}/5`,
          l.mood != null && `moral ${l.mood}/5`,
          l.soreness != null && `courbatures ${l.soreness}/5`,
          l.water_l != null && `${fr(Number(l.water_l), 1)} L d'eau`,
        ].filter(Boolean);
        lines.push(`Bilan : ${parts.length ? parts.join(", ") : "rien de noté"}`);
      } else lines.push("Bilan : rien de noté");
      const rows = (foods ?? []) as unknown as { meal_slot: string; quantity_g: number; calories: number; proteins: number; carbs: number; fats: number; foods: { name: string } | null }[];
      if (rows.length) {
        const tot = rows.reduce((a, r) => ({ k: a.k + Number(r.calories || 0), p: a.p + Number(r.proteins || 0), g: a.g + Number(r.carbs || 0), l: a.l + Number(r.fats || 0) }), { k: 0, p: 0, g: 0, l: 0 });
        lines.push(`Nutrition : ${fr(tot.k)} kcal, ${fr(tot.p)} g protéines, ${fr(tot.g)} g glucides, ${fr(tot.l)} g lipides`);
        for (const s of MEAL_SLOTS) {
          const items = rows.filter((r) => r.meal_slot === s.key);
          if (items.length) lines.push(`- ${s.label} : ${items.map((i) => `${i.foods?.name ?? "aliment"} ${fr(Number(i.quantity_g))} g`).join(", ")}`);
        }
      } else lines.push("Nutrition : aucun repas noté");
      const ss = (sessions ?? []) as { day_label: string | null; is_completed: boolean; duration_minutes: number | null }[];
      lines.push(ss.length ? `Séance : ${ss.map((s) => `${s.day_label ?? "séance"}${s.is_completed ? " (terminée)" : " (en cours)"}`).join(", ")}` : "Séance : aucune");
      return text(lines.join("\n"));
    }

    case "noter_ma_journee": {
      const date = isDate(args.date) ? args.date : today;
      if (date > today || date < shift(today, -7)) return text("Date hors limites : aujourd'hui ou les 7 derniers jours seulement.");
      const patch: Record<string, number> = {};
      const w = numArg(args.poids_kg, 25, 400); if (w !== null) patch.weight_morning = Math.round(w * 10) / 10;
      const s = numArg(args.sommeil_heures, 0, 24); if (s !== null) patch.sleep_hours = Math.round(s * 4) / 4;
      const st = numArg(args.pas, 0, 200000); if (st !== null) patch.steps = Math.round(st);
      const e = numArg(args.energie, 1, 5); if (e !== null) patch.energy = Math.round(e);
      const m = numArg(args.moral, 1, 5); if (m !== null) patch.mood = Math.round(m);
      const c = numArg(args.courbatures, 1, 5); if (c !== null) patch.soreness = Math.round(c);
      const wa = numArg(args.eau_litres, 0, 15); if (wa !== null) patch.water_l = Math.round(wa * 10) / 10;
      if (!Object.keys(patch).length) return text("Aucune valeur valide à enregistrer.");
      const { error } = await admin.from("daily_logs").upsert({ client_id: ownerId, log_date: date, ...patch, updated_at: new Date().toISOString() }, { onConflict: "client_id,log_date" });
      if (error) return text("Enregistrement impossible, réessaie.");
      return text(`Bilan du ${date} mis à jour dans EP Coaching : ${Object.keys(patch).length} valeur(s).`);
    }

    case "ajouter_repas": {
      const date = isDate(args.date) ? args.date : today;
      if (date > today || date < shift(today, -30)) return text("Date hors limites : aujourd'hui ou les 30 derniers jours seulement.");
      const slot = MEAL_SLOTS.some((s) => s.key === args.repas) ? String(args.repas) : null;
      if (!slot) return text("Repas inconnu : breakfast, morning, lunch, afternoon, preworkout, intraworkout, postworkout ou dinner.");
      const items = (Array.isArray(args.aliments) ? args.aliments : []).slice(0, 15) as { nom?: unknown; grammes?: unknown }[];
      const done: string[] = [];
      const missing: string[] = [];
      const rows: Record<string, unknown>[] = [];
      for (const it of items) {
        const nom = typeof it.nom === "string" ? it.nom.trim().slice(0, 80) : "";
        const g = numArg(it.grammes, 1, 3000);
        if (!nom || g === null) continue;
        // Préfiltre large (3 premières lettres du mot principal) puis
        // classement tolérant aux fautes : « bannane » retrouve « Banane ».
        const first = nom.normalize("NFD").replace(/[̀-ͯ]/g, "").split(/\s+/).sort((a, b) => b.length - a.length)[0].slice(0, 3);
        const { data: cands } = await admin
          .from("foods")
          .select("id, name, calories_per_100, proteins_per_100, carbs_per_100, fats_per_100, is_custom, created_by")
          .ilike("name", `%${first}%`)
          .limit(400);
        const pool = ((cands ?? []) as { id: string; name: string; calories_per_100: number; proteins_per_100: number; carbs_per_100: number; fats_per_100: number; is_custom: boolean | null; created_by: string | null }[])
          .filter((f) => !f.is_custom || f.created_by === ownerId);
        const best = pool.map((f) => ({ f, s: fuzzyScore(f.name, nom) })).filter((x) => x.s >= 0).sort((a, b) => b.s - a.s || a.f.name.length - b.f.name.length)[0]?.f;
        if (!best) {
          missing.push(nom);
          continue;
        }
        const r = g / 100;
        rows.push({
          client_id: ownerId, food_id: best.id, meal_slot: slot, quantity_g: g, logged_at: date,
          calories: Math.round(best.calories_per_100 * r),
          proteins: Math.round(best.proteins_per_100 * r * 10) / 10,
          carbs: Math.round(best.carbs_per_100 * r * 10) / 10,
          fats: Math.round(best.fats_per_100 * r * 10) / 10,
        });
        done.push(`${best.name} ${fr(g)} g`);
      }
      if (rows.length) {
        const { error } = await admin.from("food_logs").insert(rows);
        if (error) return text("Ajout impossible, réessaie.");
        await syncDailyNutrition(admin, ownerId, date).catch(() => undefined);
      }
      const out = [rows.length ? `Ajouté au journal du ${date} : ${done.join(", ")}.` : "Rien d'ajouté."];
      if (missing.length) out.push(`Introuvable dans la base EP Coaching : ${missing.join(", ")}. Essaie un nom plus simple (ex. « riz basmati cuit »).`);
      return text(out.join("\n"));
    }

    case "mes_records": {
      const [{ data: perf }, { data: lifts }] = await Promise.all([
        admin.from("performance_entries").select("id, discipline, kind, performed_on, data").eq("owner_id", ownerId).order("performed_on", { ascending: false }).limit(500),
        admin.from("workout_logs").select("exercise_name, weight_kg, reps, logged_at").eq("client_id", ownerId).gt("weight_kg", 0).order("weight_kg", { ascending: false }).limit(400),
      ]);
      const lines: string[] = [];
      const entries = (perf ?? []) as PerformanceEntry[];
      for (const key of [...new Set(entries.map((e) => e.discipline))]) {
        const d = DISCIPLINE_BY_KEY[key as keyof typeof DISCIPLINE_BY_KEY];
        if (!d) continue;
        const mine = entries.filter((e) => e.discipline === key);
        const recs = bestRecords(d, mine);
        lines.push(`${d.label} : ${mine.length} saisie(s)${recs.length ? `, records : ${recs.map((r) => `${r.label} ${r.display} (${r.date})`).join(", ")}` : ""}`);
      }
      const best = new Map<string, { w: number; reps: string; date: string }>();
      for (const l of (lifts ?? []) as { exercise_name: string; weight_kg: number; reps: string; logged_at: string }[]) {
        if (!best.has(l.exercise_name)) best.set(l.exercise_name, { w: Number(l.weight_kg), reps: l.reps, date: l.logged_at });
      }
      if (best.size) lines.push(`Musculation, meilleures charges : ${[...best.entries()].slice(0, 15).map(([n, b]) => `${n} ${fr(b.w, 1)} kg × ${b.reps} (${b.date})`).join(", ")}`);
      return text(lines.length ? lines.join("\n") : "Aucune performance enregistrée pour l'instant.");
    }

    case "mes_clients": {
      const { data: clients } = await admin.from("profiles").select("id, full_name, subscription_status").eq("coach_id", ownerId).eq("role", "client").neq("id", ownerId).limit(200);
      const list = (clients ?? []) as { id: string; full_name: string | null; subscription_status: string | null }[];
      if (!list.length) return text("Aucun client rattaché pour l'instant.");
      const ids = list.map((c) => c.id);
      const [{ data: checks }, { data: logs }] = await Promise.all([
        admin.from("check_ins").select("client_id, week_start, coach_replied_at, weight_avg, general_feeling").in("client_id", ids).gte("week_start", shift(today, -35)).order("week_start", { ascending: false }),
        admin.from("daily_logs").select("client_id, log_date, weight_morning").in("client_id", ids).gte("log_date", shift(today, -14)).order("log_date", { ascending: false }),
      ]);
      const lastCheck = new Map<string, { week_start: string; coach_replied_at: string | null; weight_avg: number | null }>();
      for (const c of (checks ?? []) as { client_id: string; week_start: string; coach_replied_at: string | null; weight_avg: number | null }[]) if (!lastCheck.has(c.client_id)) lastCheck.set(c.client_id, c);
      const lastLog = new Map<string, { log_date: string; weight_morning: number | null }>();
      for (const l of (logs ?? []) as { client_id: string; log_date: string; weight_morning: number | null }[]) if (!lastLog.has(l.client_id)) lastLog.set(l.client_id, l);
      const lines = list.map((c) => {
        const ck = lastCheck.get(c.id);
        const lg = lastLog.get(c.id);
        const parts = [
          c.subscription_status === "active" ? "payant" : "non payant",
          ck ? `bilan hebdo du ${ck.week_start}${ck.coach_replied_at ? "" : " EN ATTENTE DE TA RÉPONSE"}` : "aucun bilan hebdo depuis 5 semaines",
          lg ? `dernier bilan du jour ${lg.log_date}${lg.weight_morning ? ` (${fr(Number(lg.weight_morning), 1)} kg)` : ""}` : "aucun bilan du jour depuis 14 jours",
        ];
        return `- ${c.full_name ?? "Sans nom"} : ${parts.join(", ")}`;
      });
      return text(`${list.length} client(s)\n${lines.join("\n")}`);
    }

    case "mon_tracking": {
      const tp = await getTrackingProfile(ownerId);
      const lines = [`Niveau de suivi : ${TRACKING_LEVEL_LABEL[tp.level]}${tp.source === "auto" ? " (déduit automatiquement)" : tp.source === "coach" ? " (fixé par le coach)" : " (choisi par la personne)"}`];
      lines.push(...tp.reasons.map((r) => `- ${r}`), ...tp.safeguards.map((r) => `- Garde-fou : ${r}`), ...describeTracking(tp));
      if (tp.suggestion) lines.push(`Suggestion : passer en ${TRACKING_LEVEL_LABEL[tp.suggestion.level]}. ${tp.suggestion.reason}`);
      return text(lines.join("\n"));
    }

    case "fiche_client": {
      const nom = String(args.nom ?? "").trim();
      const { data: clients } = await admin.from("profiles").select("id, full_name, email").eq("coach_id", ownerId).eq("role", "client").neq("id", ownerId).limit(300);
      const list = (clients ?? []) as { id: string; full_name: string | null; email: string | null }[];
      const found = list.map((c) => ({ c, s: Math.max(fuzzyScore(c.full_name ?? "", nom), fuzzyScore(c.email ?? "", nom)) })).filter((x) => x.s >= 0).sort((a, b) => b.s - a.s)[0]?.c;
      if (!found) return text(`Aucun de tes clients ne correspond à « ${nom} ».`);
      const [{ data: prog }, { data: checks }, { data: logs }, { data: sess }] = await Promise.all([
        admin.from("programs").select("name, objective, frequency").eq("client_id", found.id).eq("is_active", true).maybeSingle(),
        admin.from("check_ins").select("week_start, weight_avg, nutrition_adherence, sleep_hours, general_feeling, biggest_win, upcoming_obstacles, coach_questions, client_notes, coach_replied_at").eq("client_id", found.id).order("week_start", { ascending: false }).limit(4),
        admin.from("daily_logs").select("log_date, weight_morning").eq("client_id", found.id).gte("log_date", shift(today, -28)).not("weight_morning", "is", null).order("log_date"),
        admin.from("sessions").select("session_date, day_label").eq("client_id", found.id).eq("is_completed", true).gte("session_date", shift(today, -14)).order("session_date", { ascending: false }),
      ]);
      const lines = [`Client : ${found.full_name ?? found.email}`];
      if (prog) lines.push(`Programme actif : ${prog.name}${prog.objective ? `, objectif ${prog.objective}` : ""}${prog.frequency ? `, ${prog.frequency} séances/sem` : ""}`);
      const w = (logs ?? []) as { log_date: string; weight_morning: number }[];
      if (w.length >= 2) lines.push(`Poids sur 4 semaines : ${fr(Number(w[0].weight_morning), 1)} kg (${w[0].log_date}) puis ${fr(Number(w[w.length - 1].weight_morning), 1)} kg (${w[w.length - 1].log_date})`);
      lines.push(`Séances terminées sur 14 jours : ${(sess ?? []).length}`);
      // Niveau de suivi configuré automatiquement (suggestion, le coach ajuste dans la fiche).
      const tp = await getTrackingProfile(found.id);
      lines.push(`Tracking configuré automatiquement : ${TRACKING_LEVEL_LABEL[tp.level]}${tp.source === "coach" ? " (fixé par toi)" : tp.source === "client" ? " (choisi par le client)" : ""}. ${tp.reasons.slice(0, 3).join(" ; ")}${tp.suggestion ? `. Suggestion : ${tp.suggestion.reason}` : ""}`);
      // Engagement (6 mois par défaut) : mois en cours et appel bilan.
      const { data: eng } = await admin.from("client_engagements").select("start_date, end_date, duration_months, renewal_status").eq("client_id", found.id).maybeSingle();
      if (eng) {
        const pr = engagementProgress(eng.start_date as string, eng.end_date as string, today);
        const rs = reviewState(eng.end_date as string, today, (eng.renewal_status as RenewalStatus | null) ?? null);
        lines.push(`Engagement : ${pr.status === "ended" ? "terminé" : `mois ${pr.monthIndex} sur ${pr.months}`}, du ${eng.start_date} au ${eng.end_date}${rs === "due" || rs === "late" ? `. Appel bilan à proposer maintenant (dès le ${reviewDate(eng.end_date as string)})` : rs === "upcoming" ? `. Appel bilan à prévoir le ${reviewDate(eng.end_date as string)}` : ""}`);
      }
      for (const c of (checks ?? []) as Record<string, string | number | null>[]) {
        const bits = [
          c.weight_avg != null && `poids moyen ${fr(Number(c.weight_avg), 1)} kg`,
          c.nutrition_adherence != null && `adhésion nutrition ${c.nutrition_adherence}`,
          c.sleep_hours != null && `sommeil ${c.sleep_hours} h`,
          c.general_feeling != null && `ressenti ${c.general_feeling}`,
          c.biggest_win && `victoire : ${c.biggest_win}`,
          c.upcoming_obstacles && `obstacles : ${c.upcoming_obstacles}`,
          c.coach_questions && `questions : ${c.coach_questions}`,
          c.client_notes && `notes : ${c.client_notes}`,
        ].filter(Boolean);
        lines.push(`Bilan semaine du ${c.week_start}${c.coach_replied_at ? "" : " (pas encore répondu)"} : ${bits.join(" ; ") || "vide"}`);
      }
      return text(lines.join("\n"));
    }

    case "mes_scripts": {
      const limit = numArg(args.nombre, 1, 200) ?? 50;
      const base = "id, title, hook, content, status, platform, pillar, source_reference, updated_at";
      const query = (cols: string) => {
        const fix = args.a_corriger === true || args.sans_source === true;
        // En mode « à corriger », on lit large puis on filtre et on coupe.
        let q = admin.from("coach_scripts").select(cols).eq("coach_id", ownerId).order("updated_at", { ascending: fix }).limit(fix ? 500 : limit);
        if (fix) q = q.eq("status", "a_tourner");
        else if (typeof args.statut === "string" && ["a_tourner", "tourne", "publie"].includes(args.statut)) q = q.eq("status", args.statut);
        else q = q.neq("status", "publie");
        return q;
      };
      // content_format arrive avec la migration 20261021 : sans elle, on relit sans.
      let { data, error } = await query(`${base}, content_format`);
      if (isMissingColumnError(error)) ({ data, error } = await query(base));
      const now = new Date();
      const { data: setup } = await admin.from("user_app_setup").select("answers").eq("user_id", ownerId).maybeSingle();
      const rules = rulesFromAnswers(setup?.answers);
      let rows = (data ?? []) as unknown as { id: string; title: string; hook: string | null; content: string | null; status: string; platform: string | null; pillar: string | null; source_reference: string | null; content_format?: string | null; updated_at?: string | null }[];
      // L'accroche affichée est toujours la première phrase du texte d'aujourd'hui.
      rows = rows.map((r) => ({ ...r, hook: currentHook(r.content, r.hook) }));
      // Reel ou vidéo dont on ne retrouve pas la transcription : à reprendre depuis un vrai passage.
      const orphan = (r: (typeof rows)[number]) => (r.platform === "reel" || r.platform === "youtube") && r.status === "a_tourner" && !hasRealSource(r.source_reference);
      const orphans = rows.filter(orphan).length;
      if (args.sans_source === true) rows = rows.filter(orphan).slice(0, limit);
      if (args.a_corriger === true) rows = staleScripts(rows, now, rules.fix).slice(0, limit);
      const stale = (r: (typeof rows)[number]) => (isStaleScript(r, now, rules.fix) ? ` · À CORRIGER (${daysSince(r.updated_at, now)} j sans tournage)` : "");
      const staleCount = rows.filter((r) => isStaleScript(r, now, rules.fix)).length;
      const head = staleCount ? `${staleCount} script(s) à corriger en priorité (à tourner, inchangés depuis ${rules.fix} jours${rules.bin ? ` ; à ${rules.bin} jours ils partent à la corbeille` : ""}).\n` : "";
      const orphanHead = orphans ? `${orphans} script(s) à tourner sans fiche lue notée.\n` : "";
      return text(rows.length ? orphanHead + head + rows.map((r) => `- ${r.id.slice(0, 8)} [${r.status}]${stale(r)}${orphan(r) ? " · SANS SOURCE" : ""} ${r.title}${r.platform ? ` (${r.platform}, ${getContentFormat(r.content_format).label})` : ` (${getContentFormat(r.content_format).label})`}${r.hook ? ` : « ${r.hook} »` : ""}`).join("\n") : "Aucun script.");
    }

    case "plan_de_tournage": {
      const limit = numArg(args.nombre, 1, 200) ?? 30;
      const { data } = await admin
        .from("coach_scripts")
        .select("id, title, hook, status, platform, content_format, content, cta, pillar, source_reference, created_at, updated_at")
        .eq("coach_id", ownerId)
        .eq("status", "a_tourner");
      const rows = ((data ?? []) as { id: string; title: string; hook: string | null; status: string; platform: string | null; content_format: string | null; content: string | null; cta: string | null; pillar: string | null; source_reference: string | null; created_at: string; updated_at: string | null }[])
        .filter(isFilmableScript);
      if (rows.length === 0) return text("Rien à tourner : aucun script vidéo prêt (statut à tourner avec un contenu).");
      const ordered = shootingOrder(rows).slice(0, limit);
      const lines: string[] = [`${rows.length} script(s) vidéo à tourner. Ordre de la session :`];
      let current: string | null = null;
      const today = new Date();
      ordered.forEach((r, i) => {
        const left = r.platform === "reel" ? daysLeftToFilm(r.title, today, r.content) : null;
        const urgency = left === null ? "" : left < 0 ? " · hors saison, à garder pour l'an prochain" : left === 0 ? " · À TOURNER AUJOURD'HUI" : ` · à tourner sous ${left} j`;
        const label = getContentFormat(r.content_format).label;
        if (label !== current) {
          lines.push(`\n${label} :`);
          current = label;
        }
        const hook = currentHook(r.content, r.hook);
        lines.push(`${i + 1}. ${r.title}${hook ? ` : « ${hook} »` : ""} (${r.id.slice(0, 8)})${urgency}`);
      });
      if (rows.length > ordered.length) lines.push(`\n… et ${rows.length - ordered.length} de plus.`);
      return text(lines.join("\n"));
    }

    case "mes_objectifs_contenu": {
      const [setupRes, logRes, scriptsRes, todayRes] = await Promise.all([
        admin.from("user_app_setup").select("answers").eq("user_id", ownerId).maybeSingle(),
        admin.from("content_published_log").select("platform").eq("coach_id", ownerId).gte("published_at", startOfTodayInParis().toISOString()),
        admin.from("coach_scripts").select("platform, status").eq("coach_id", ownerId).neq("status", "publie"),
        // Écrits aujourd'hui (tous statuts) : le quota d'écriture des routines.
        admin.from("coach_scripts").select("platform").eq("coach_id", ownerId).gte("created_at", startOfTodayInParis().toISOString()).limit(2000),
      ]);
      const targets = targetsFromAnswers((setupRes.data?.answers as Record<string, unknown> | null) ?? null);
      const counts: Record<string, number> = {};
      for (const r of (logRes.data ?? []) as { platform: string | null }[]) if (r.platform) counts[r.platform] = (counts[r.platform] ?? 0) + 1;
      const stock: Record<string, number> = {};
      for (const d of CONTENT_TARGET_DEFS) stock[d.key] = ((scriptsRes.data ?? []) as { platform: string }[]).filter((r) => d.platforms.includes(r.platform)).length;
      const written: Record<string, number> = {};
      for (const d of CONTENT_TARGET_DEFS) written[d.key] = ((todayRes.data ?? []) as { platform: string | null }[]).filter((r) => !!r.platform && d.platforms.includes(r.platform)).length;
      const head = Object.keys(targets).length
        ? "Objectifs du jour fixés par le coach (Studio) :"
        : "Aucun objectif fixé dans le Studio. Ne produis pas en volume : demande au coach ses objectifs (Studio, « … », Réglages) ou produis seulement ce qu'il demande.";
      const rules = rulesFromAnswers(setupRes.data?.answers);
      const inStudio = (scriptsRes.data ?? []).length;
      const full = inStudio >= rules.max;
      const life = `Studio : ${inStudio} scripts sur ${rules.max} au plus. Un script que personne ne touche est à corriger après ${rules.fix} jours${rules.bin ? ` et part à la corbeille après ${rules.bin} jours` : ""}.`;
      const rule = full
        ? "Studio plein : aucune écriture nouvelle, améliore les scripts existants avec modifier_script, les plus anciens d'abord."
        : "Règle des routines d'écriture : écris tant que « encore à écrire aujourd'hui » n'est pas à 0, même si le stock est suffisant.";
      return text(`${head}\n${targetsSummary(targets, progressByTarget(counts), stock, written, full)}\n${life}\n${rule}`)
    }

    case "ajouter_script": {
      // Lue avant le passage en chiffres : une citation se garde telle quelle.
      const source = cleanSource(args.source);
      args = digitsIn(args);
      const title = String(args.titre ?? "").trim().slice(0, 200);
      const content = String(args.contenu ?? "").trim().slice(0, SCRIPT_CONTENT_MAX);
      if (!title || !content) return text("Titre et contenu obligatoires.");
      // Remarques de style : elles informent, elles ne bloquent plus (lib/script-notes.ts).
      const notes: (string | null)[] = [];
      const tics = findAiTics([title, content, args.accroche, args.cta, args.description, args.commentaire].filter((x) => typeof x === "string").join("\n"));
      if (tics.length) notes.push(aiTicsRefusal(tics));
      const weak = findWeakHooks(typeof args.accroche === "string" ? args.accroche : null, content);
      if (weak.length) notes.push(weakHooksRefusal(weak));
      // Mêmes plateformes que le Studio (IdeationScripts) : un seul « reel »
      // pour tout le format court, quel que soit le réseau.
      const asked = String(args.plateforme ?? "");
      const platform = asked === "youtube" || isWrittenPlatform(asked) ? asked : "reel";
      if (args.format_contenu !== undefined && args.format_contenu !== null && args.format_contenu !== "" && !isContentFormatId(args.format_contenu)) {
        return text(`Format de contenu inconnu. Valeurs possibles : ${CONTENT_FORMAT_IDS.join(", ")}.`);
      }
      // Ce que Claude peut écrire (25/11) : face caméra, LinkedIn texte, aucun carrousel.
      const policy = claudeFormatRefusal(asked && asked !== platform ? asked : platform, isContentFormatId(args.format_contenu) ? args.format_contenu : null);
      if (policy) return text(policy);
      const noSource = sourceRefusal(platform, source, content) ?? await copiedTextRefusal(content);
      if (noSource) return text(noSource);
      const origin = cleanTitleOrigin(args.titre_origine);
      notes.push(titleOriginRefusal(platform, title, origin));
      // Les mots que disent les créateurs (mesurés) : celui qu'on a écrit, et le leur.
      notes.push(...creatorWordNotes(content), await unsaidWordsNote(content));
      const stranger = strangerRefusal(platform, content);
      if (stranger) return text(stranger);
      const objection = inventedObjectionRefusal(title, content, args.accroche as string, args.cta as string);
      if (objection) return text(objection);
      const tooLong = reelLengthRefusal(platform, content);
      if (tooLong) return text(tooLong);
      notes.push(bodyRefusal(platform, content), reportedSourceRefusal(platform, content), rhythmRefusal(platform, content), connectorRefusal(platform, content), officialToneRefusal(platform, [content, args.cta].filter((x) => typeof x === "string").join("\n")));
      const noSeries = reelSeriesRefusal(platform, args.pilier);
      if (noSeries) return text(noSeries);
      if (platform === "reel") {
        notes.push(reelTitleRefusal(title) ?? reelTitleSubjectRefusal(title), reelTopicRefusal(platform, title));
        const twin = duplicateTitleRefusal(title, await takenReelTitles(admin, ownerId));
        if (twin) return text(twin);
      }
      const [{ count: inStudio }, { data: setup }] = await Promise.all([
        admin.from("coach_scripts").select("id", { count: "exact", head: true }).eq("coach_id", ownerId).neq("status", "publie"),
        admin.from("user_app_setup").select("answers").eq("user_id", ownerId).maybeSingle(),
      ]);
      const stockFull = studioFullRefusal(inStudio ?? 0, rulesFromAnswers(setup?.answers).max);
      if (stockFull) return text(stockFull);
      const bullets = sanitizeBullets(
        args.points_cles && typeof args.points_cles === "object"
          ? { main: (args.points_cles as Record<string, unknown>).idee, points: (args.points_cles as Record<string, unknown>).points, cta: (args.points_cles as Record<string, unknown>).cta, opening: (args.points_cles as Record<string, unknown>).ouverture, screens: (args.points_cles as Record<string, unknown>).ecrans }
          : null
      );
      if (platform === "reel" && (!bullets || bullets.points.length < 3)) return text(MISSING_POINTS_REFUSAL);
      notes.push(openingNote(platform, bullets), middleNote(platform, typeof args.contenu === "string" ? args.contenu : ""));
      if (platform === "reel") {
        const drift = bulletsDriftRefusal(bullets, typeof args.contenu === "string" ? args.contenu : null);
        if (drift) return text(drift);
      }
      const written = getWrittenPlatform(platform);
      // Plateforme écrite : seulement ses formats (un reel « face caméra » sur
      // une story n'a pas de sens) ; sans format donné, celui de la plateforme.
      if (written && isContentFormatId(args.format_contenu) && !isFormatAllowed(platform, args.format_contenu)) {
        return text(`Le format ${args.format_contenu} n'est pas prévu pour ${written.label}. Formats possibles : ${written.formats.join(", ")}.`);
      }
      if (!written && isContentFormatId(args.format_contenu) && getContentFormat(args.format_contenu).onlyFor) {
        return text(`Le format ${args.format_contenu} est réservé aux plateformes ${getContentFormat(args.format_contenu).onlyFor!.join(", ")}.`);
      }
      // Thèmes saturés (balance, changer de programme, logbook, squat ou développé
      // couché) : un reel sur un thème déjà dans 2 des 20 derniers est refusé.
      if (platform === "reel") {
        const { data: recentRows } = await admin.from("coach_scripts").select("title, hook, content").eq("coach_id", ownerId).eq("platform", "reel").order("created_at", { ascending: false }).limit(20);
        const recent = ((recentRows ?? []) as { title: string | null; hook: string | null; content: string | null }[]).map((r) => subjectText(r.title, r.hook, r.content));
        const saturated = findSaturatedThemes(subjectText(title, typeof args.accroche === "string" ? args.accroche : null, content), recent);
        if (saturated.length) notes.push(saturatedRefusal(saturated));
        const forms = findRepeatedForms({ title, content }, ((recentRows ?? []) as { title: string | null; content: string | null }[]));
        if (forms.length) notes.push(repeatedFormsRefusal(forms));
      }
      const contentFormat = written
        ? defaultFormatFor(platform, isContentFormatId(args.format_contenu) ? args.format_contenu : null)
        : isContentFormatId(args.format_contenu) ? args.format_contenu : DEFAULT_CONTENT_FORMAT;
      const spokenCta = typeof args.cta === "string" ? splitInternalNote(args.cta).clean?.slice(0, 500) ?? null : null;
      const givenCaption = typeof args.description === "string" && args.description.trim() ? args.description.trim().slice(0, SCRIPT_CONTENT_MAX) : null;
      if (platform === "reel" && !givenCaption) {
        const noSubject = captionSubjectRefusal(args.sujet as string | undefined);
        if (noSubject) return text(noSubject);
      }
      const comment = platform === "linkedin" && typeof args.commentaire === "string" ? args.commentaire.trim().slice(0, 1200) : "";
      if (comment && !ownComment({ platform, instagram_caption: comment })) return text("Refusé : un commentaire sous son propre post n'a jamais de lien. Garde la phrase, enlève le lien. Rien n'a été enregistré.");
      if (platform === "linkedin" && !comment && /question|avis|métier|construis/i.test(String(args.pilier ?? "")) && !/google/i.test(String(args.pilier ?? ""))) notes.push("Ce post fait parler les gens : au prochain, donne aussi « commentaire », la phrase que le coach colle sous son post (pourquoi il pose la question, ou le cas où c'est l'inverse).");
      const caption = comment ? comment : givenCaption ?? (platform === "reel" ? withCaptionSubject(buildReelCaption(spokenCta, { title, content, pillar: typeof args.pilier === "string" ? args.pilier : null }), args.sujet as string) : null);
      if (platform === "reel") {
        const mismatch = captionAskRefusal(caption, [spokenCta, content]);
        if (mismatch) return text(mismatch);
      }
      // Écrit : « à publier » (statut a_tourner), il sort du Studio quand le
      // coach touche « Publié » (journal content_published_log).
      const row = {
        // Un reel se lit en entier : sa fin est dans le texte, pas seulement dans cta.
        coach_id: ownerId, title, content: platform === "reel" ? withSpokenEnding(content, spokenCta) : content, status: "a_tourner", platform, format: platform === "youtube" ? "long" : "court",
        hook: typeof args.accroche === "string" ? args.accroche.slice(0, 500) : null,
        cta: spokenCta,
        pillar: (platform === "reel" ? reelSeriesOf(args.pilier as string)?.label : null) ?? (typeof args.pilier === "string" ? args.pilier.slice(0, 100) : null),
        source_reference: source && source.url ? withTitleOrigin(sourceReference(source), origin) : null,
      };
      const ctaNote = typeof args.cta === "string" ? splitInternalNote(args.cta).note : null;
      let { error } = await admin.from("coach_scripts").insert({ ...row, ...(ctaNote ? { draft: ctaNote } : {}), content_format: contentFormat, ...(caption ? { instagram_caption: caption } : {}), ...(bullets ? { bullets } : {}) });
      // Colonne bullets absente (migration 20261125 non passée) : sans les points.
      if (bullets && isMissingColumnError(error)) ({ error } = await admin.from("coach_scripts").insert({ ...row, content_format: contentFormat, ...(caption ? { instagram_caption: caption } : {}) }));
      // Migration 20261021 pas encore passée : le script s'ajoute sans son format.
      if (isMissingColumnError(error)) ({ error } = await admin.from("coach_scripts").insert(row));
      if (error) return text("Ajout impossible, réessaie.");
      const ctaWarning = await ctaGuideRecap(
        [row.cta, content].filter(Boolean).join("\n"),
        getLeadMagnetTitleByAnyKeyword
      ).catch(() => "");
      if (written) {
        const checks = checkWrittenPost({ platform, content_format: contentFormat, content, instagram_caption: caption });
        const warn = checks.length ? `\nÀ revoir avant de publier :\n${checks.map((c) => `- ${c.message}`).join("\n")}` : "";
        return text(`${written.label} « ${title} » (${getContentFormat(contentFormat).label}) ajouté dans Posts à publier.${warn}${ctaWarning}${notesBlock(notes)}`);
      }
      return text(`Script « ${title} » (${getContentFormat(contentFormat).label}) ajouté dans ton Studio, à tourner.${ctaWarning}${notesBlock(notes)}`);
    }

    case "notes_vecues": {
      const days = Math.min(180, Math.max(1, Number(args.jours ?? 30) || 30));
      const [notes, done] = await Promise.all([getLivedNotes(ownerId, days, 25), hasLivedThisWeek(ownerId)]);
      const head = ["Règles du storytelling :", ...STORY_RULES.map((r) => `- ${r}`), "", `Supports possibles : ${LIVED_FORMAT_HINTS.map((h) => h.label).join(", ")}.`, ""];
      if (!done) head.push("Aucune note vécu cette semaine. Demande au coach, une question à la fois : " + WEEKLY_QUESTIONS.map((q) => q.label).join(" / ") + " Puis range sa réponse avec ajouter_note (tag vécu).", "");
      if (!notes.length) return text(head.join("\n") + "\nAucune note vécu sur la période : ne propose aucun script story, demande-lui d'abord.");
      return text(head.join("\n") + notes.map((n) => `### ${n.title || "Sans titre"} (${n.created_at.slice(0, 10)})\n${n.body.replace(/#[\p{L}\p{N}_-]+/gu, "").trim().slice(0, 1500)}`).join("\n\n"));
    }

    case "questions_clientes": {
      const days = Math.min(180, Math.max(1, Number(args.jours ?? 30) || 30));
      const { data: me } = await admin.from("profiles").select("is_platform_owner").eq("id", ownerId).maybeSingle();
      const voice = await getClientVoice(ownerId, !!me?.is_platform_owner, days);
      return text(voiceMarkdown(voice.themes, voice.days, voice.total, voice.reasons));
    }

    case "mon_positionnement": {
      const { data } = await admin.from("coach_positioning").select("data").eq("owner_id", ownerId).maybeSingle();
      if (!data) return text("Positionnement pas encore rempli. Le coach peut le faire dans EP Coaching, Business > Ma niche, ou te demander de l'aider puis l'enregistrer avec enregistrer_positionnement.");
      return text(positioningMarkdown(cleanPositioning(data.data)));
    }

    case "enregistrer_positionnement": {
      const { data } = await admin.from("coach_positioning").select("data").eq("owner_id", ownerId).maybeSingle();
      const current = cleanPositioning(data?.data);
      const next: Positioning = { ...current };
      let changed = 0;
      for (const k of POSITIONING_KEYS) {
        if (typeof args[k] === "string") {
          next[k] = (args[k] as string).slice(0, 2000);
          changed++;
        }
      }
      if (!changed) return text("Aucun champ à mettre à jour.");
      const { error } = await admin.from("coach_positioning").upsert({ owner_id: ownerId, data: next, updated_at: new Date().toISOString() }, { onConflict: "owner_id" });
      if (error) return text("Enregistrement impossible, réessaie.");
      return text(`Positionnement mis à jour (${changed} champ(s)). Visible dans EP Coaching, Business > Ma niche.`);
    }
  }
  return null;
}
