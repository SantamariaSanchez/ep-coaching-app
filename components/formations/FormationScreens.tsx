import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Check, ChevronRight, Lock, Play } from "lucide-react";
import NotInIOSApp from "@/components/native/NotInIOSApp";
import LessonPlayer from "@/components/formations/LessonPlayer";
import Glyph from "@/components/ui/Glyph";
import { getT } from "@/lib/i18n-server";
import { getProfile, getUser } from "@/utils/auth";
import { isSubscribed } from "@/utils/auth-client";
import {
  countLessons, formatDuration, getFormations, getFormationWithModules, getGrantedFormationOwners, getLesson, getLessonVideoId,
  getResumeLesson, getUserProgress, hasFormationAccess, isLessonWatchable, recordLessonView,
  type FormationLesson, type FormationWithModules,
} from "@/utils/formations";

// Regarder une formation : les mêmes 3 écrans pour une cliente et pour un
// coach dans son espace Moi. Seuls changent l'adresse et le droit de regarder.
export type FormationWho = "client" | "coach";
const BASE: Record<FormationWho, string> = { client: "/dashboard/client/formations", coach: "/dashboard/coach/moi/formations" };
const PAGE = { padding: "16px 16px 96px" };

/** La personne connectée, renvoyée vers son propre espace si elle est du mauvais côté. */
async function viewerOf(who: FormationWho, path = "") {
  const user = await getUser();
  if (!user) redirect("/");
  const profile = await getProfile(user.id);
  if ((profile?.role === "coach") !== (who === "coach")) redirect(`${BASE[who === "coach" ? "client" : "coach"]}${path}`);
  return {
    profile,
    // Le fondateur regarde ses brouillons ; pour les autres, un brouillon n'existe pas encore.
    owner: who === "coach" && profile?.is_platform_owner === true,
    // L'Académie est ouverte aux coachs et aux clientes suivies.
    academy: who === "coach" || isSubscribed(profile),
    asViewer: { id: user.id, coach_id: profile?.coach_id ?? null, subscription_status: profile?.subscription_status ?? null },
  };
}

const lessonsOf = (f: FormationWithModules) => f.modules.flatMap((m) => m.sections.flatMap((s) => s.lessons));

export async function FormationCatalogue({ who }: { who: FormationWho }) {
  const t = await getT();
  const { profile, owner, academy, asViewer } = await viewerOf(who);
  const granted = who === "client" ? await getGrantedFormationOwners(asViewer.id) : [];
  const ownerIds = who === "client" ? [...new Set([profile?.coach_id, ...granted].filter((id): id is string => !!id))] : [];
  const [all, completed, resume] = await Promise.all([
    getFormations({ ownerIds }),
    getUserProgress(asViewer.id),
    academy || ownerIds.length ? getResumeLesson(asViewer.id, { includeDrafts: owner }) : null,
  ]);
  // Le brouillon d'un coach ne se montre jamais ; celui de l'Académie s'annonce.
  const rows = await Promise.all(all.filter((f) => !f.owner_id || f.is_published).map(async (f) => {
    const full = f.is_published || owner ? await getFormationWithModules(f.id) : null;
    const counts = full ? countLessons(full.modules) : { published: 0, publishedMin: 0 };
    return {
      f,
      online: counts.published,
      minutes: counts.publishedMin,
      done: full ? lessonsOf(full).filter((l) => isLessonWatchable(l) && completed.has(l.id)).length : 0,
      open: f.owner_id ? await hasFormationAccess(f, asViewer) : academy,
    };
  }));
  const available = rows.some((r) => r.online > 0);

  return (
    <div className="page-transition ep-page-medium ep-stack" style={PAGE}>
      <h1 className="sr-only">{t("Formations")}</h1>
      {resume && (
        <Link href={`${BASE[who]}/${resume.formationId}/${resume.lessonId}`} className="ep-tile ep-tile-row">
          <span className="ep-round-btn" aria-hidden><Play size={18} fill="currentColor" /></span>
          <span className="ep-group-text"><small>{t("Reprendre")}, {resume.formationTitle}</small><strong>{resume.lessonTitle}</strong></span>
        </Link>
      )}
      {!available && (
        <div className="ep-empty">
          <strong>{t("Les vidéos arrivent")}</strong>
          {who === "client" && <p>{t("Tu seras prévenue dès que la première est en ligne.")}</p>}
        </div>
      )}
      {rows.length > 0 && (
        <div className="ep-group">
          {rows.map(({ f, online, minutes, done, open }) => {
            const text = (
              <>
                <span className="ep-group-icon" aria-hidden><Glyph value={f.emoji} /></span>
                <span className="ep-group-text">
                  <strong>{f.title}</strong>
                  {online > 0 ? <small>{t(online > 1 ? "{n} vidéos" : "{n} vidéo", { n: online })}, {formatDuration(minutes)}</small> : f.subtitle && <small className="ep-clamp-2">{f.subtitle}</small>}
                </span>
              </>
            );
            if (online === 0) return <div key={f.id} className="ep-group-row" style={{ opacity: 0.6 }}>{text}<span className="ep-group-side">{t("Bientôt")}</span></div>;
            return (
              <Link key={f.id} href={`${BASE[who]}/${f.id}`} className="ep-group-row">
                {text}
                {open
                  ? <span className="ep-group-side" data-tone={done === online ? "good" : undefined}>{done === online ? <Check size={20} aria-label={t("Terminée")} /> : done > 0 ? `${done}/${online}` : null}</span>
                  : <span className="ep-group-side">{f.owner_id && f.price_eur ? `${f.price_eur} €` : <Lock size={17} aria-label={t("Réservée aux clientes suivies")} />}</span>}
                <ChevronRight size={18} className="ep-tile-chev" aria-hidden />
              </Link>
            );
          })}
        </div>
      )}
      {!academy && available && <Audit label={t("Les vidéos s'ouvrent avec le coaching.")} button={t("Réserver mon audit stratégique")} />}
    </div>
  );
}

function Audit({ label, button }: { label: string; button: string }) {
  return (
    <div className="ep-tile">
      <p className="ep-form-hint" style={{ margin: "0 0 14px" }}>{label}</p>
      <Link href="/dashboard/client/abonnement" className="ep-btn-primary" style={{ textDecoration: "none" }}>{button}</Link>
    </div>
  );
}

function LessonRow({ lesson, href, done, current, soon, min }: { lesson: FormationLesson; href: string | null; done: boolean; current?: boolean; soon: string; min: string }) {
  const watchable = isLessonWatchable(lesson);
  const inside = (
    <>
      <span className="ep-group-icon" aria-hidden style={done ? { color: "var(--ep-accent)" } : undefined}>
        {done ? <Check size={19} /> : watchable && !href ? <Lock size={19} /> : <Play size={19} fill={current ? "currentColor" : "none"} />}
      </span>
      <span className="ep-group-text"><strong style={current ? { fontWeight: 600 } : undefined}>{lesson.title}</strong></span>
      <span className="ep-group-side">{watchable ? `${lesson.duration_min} ${min}` : soon}</span>
    </>
  );
  return href && watchable && !current
    ? <Link href={href} className="ep-group-row">{inside}</Link>
    : <div className="ep-group-row" aria-current={current ? "true" : undefined} style={watchable ? undefined : { opacity: 0.55 }}>{inside}</div>;
}

export async function FormationDetail({ who, params }: { who: FormationWho; params: Promise<{ formationId: string }> }) {
  const t = await getT();
  const { formationId } = await params;
  const { profile, owner, academy, asViewer } = await viewerOf(who, `/${formationId}`);
  const [formation, completed] = await Promise.all([getFormationWithModules(formationId), getUserProgress(asViewer.id)]);
  if (!formation || (!formation.is_published && !owner)) notFound();
  const coachOwned = !!formation.owner_id;
  const open = coachOwned ? await hasFormationAccess(formation, asViewer) : academy;
  // Formation d'un coach : elle ne se montre qu'à ses clientes et aux personnes qui l'ont achetée.
  if (coachOwned && !open && profile?.coach_id !== formation.owner_id) notFound();

  const watchable = lessonsOf(formation).filter(isLessonWatchable);
  const { published, publishedMin } = countLessons(formation.modules);
  const done = watchable.filter((l) => completed.has(l.id)).length;
  const next = watchable.find((l) => !completed.has(l.id));

  return (
    <div className="page-transition ep-page-medium ep-stack" style={PAGE}>
      <h1 className="ep-page-title">{formation.title}</h1>
      {formation.description && <p className="ep-form-hint">{formation.description}</p>}
      {published > 0 && (
        <p className="ep-form-hint">
          {t(published > 1 ? "{n} vidéos" : "{n} vidéo", { n: published })}, {formatDuration(publishedMin)}{done > 0 && <>, {t(done > 1 ? "{n} terminées" : "{n} terminée", { n: done })}</>}
        </p>
      )}
      {done > 0 && <span className="ep-meter" aria-hidden><i style={{ width: `${Math.round((done / published) * 100)}%` }} /></span>}
      {!formation.is_published && (
        <Link href={`/dashboard/coach/formations/${formation.id}`} className="ep-tile ep-tile-row">
          <span className="ep-group-text"><strong>{t("Brouillon")}</strong><small>{t("Toi seul la vois. Touche pour la mettre en ligne.")}</small></span>
          <ChevronRight size={18} className="ep-tile-chev" aria-hidden />
        </Link>
      )}
      {open && next && <Link href={`${BASE[who]}/${formation.id}/${next.id}`} className="ep-btn-primary" style={{ marginTop: 8, textDecoration: "none" }}>{t(done > 0 ? "Continuer" : "Commencer")}</Link>}
      {!open && coachOwned && (
        <div className="ep-tile">
          <p className="ep-form-hint" style={{ margin: 0 }}>{t("Les vidéos s'ouvrent dès que ton coach t'a donné l'accès.")}</p>
          {formation.payment_url && (
            <NotInIOSApp>
              <a href={formation.payment_url} target="_blank" rel="noopener noreferrer" className="ep-btn-primary" style={{ textDecoration: "none", marginTop: 14 }}>
                {t("Acheter la formation")}{formation.price_eur ? `, ${formation.price_eur} €` : ""}
              </a>
            </NotInIOSApp>
          )}
        </div>
      )}
      {!open && !coachOwned && <Audit label={t("Les vidéos s'ouvrent avec le coaching.")} button={t("Réserver mon audit stratégique")} />}
      {formation.modules.length === 0 && <p className="ep-form-hint">{t("Les vidéos arrivent")}</p>}
      {formation.modules.map((mod) => {
        const parts = mod.sections.filter((s) => s.lessons.length > 0);
        return (
          <section key={mod.id} className="ep-sec">
            <div className="ep-sec-head"><h2>{mod.title}</h2></div>
            <div className="ep-group">
              {parts.length === 0 && <div className="ep-group-row" style={{ opacity: 0.55 }}><span className="ep-group-text"><strong>{t("Bientôt")}</strong></span></div>}
              {parts.flatMap((sec) => [
                parts.length > 1 && <p key={sec.id} className="ep-group-label">{sec.title}</p>,
                ...sec.lessons.map((l) => (
                  <LessonRow key={l.id} lesson={l} href={open ? `${BASE[who]}/${formation.id}/${l.id}` : null} done={completed.has(l.id)} soon={t("Bientôt")} min={t("min")} />
                )),
              ])}
            </div>
          </section>
        );
      })}
    </div>
  );
}

export async function LessonScreen({ who, params }: { who: FormationWho; params: Promise<{ formationId: string; lessonId: string }> }) {
  const t = await getT();
  const { formationId, lessonId } = await params;
  const { owner, academy, asViewer } = await viewerOf(who, `/${formationId}/${lessonId}`);
  const [lesson, formation, completed] = await Promise.all([getLesson(lessonId), getFormationWithModules(formationId), getUserProgress(asViewer.id)]);
  if (!lesson || !formation || (!formation.is_published && !owner)) notFound();
  // La vidéo doit appartenir à la formation de l'adresse, sinon on ouvrirait
  // par ce chemin celle d'une autre formation, brouillon compris.
  const part = formation.modules.flatMap((m) => m.sections).find((s) => s.lessons.some((l) => l.id === lessonId));
  if (!part) notFound();
  const open = formation.owner_id ? await hasFormationAccess(formation, asViewer) : academy;
  if (!open) {
    if (who === "coach") notFound();
    redirect(formation.owner_id ? `${BASE.client}/${formationId}` : "/dashboard/client/abonnement");
  }

  // Attendu : sur Vercel, une fonction peut s'arrêter avant une promesse oubliée.
  if (isLessonWatchable(lesson)) await recordLessonView(asViewer.id, lessonId);
  // L'adresse de la vidéo n'est lue qu'une fois le droit de regarder vérifié.
  const videoId = isLessonWatchable(lesson) ? await getLessonVideoId(lessonId) : null;

  const watchable = lessonsOf(formation).filter(isLessonWatchable);
  const next = watchable[watchable.findIndex((l) => l.id === lessonId) + 1];
  const href = (l: FormationLesson) => `${BASE[who]}/${formationId}/${l.id}`;

  return (
    <div className="page-transition ep-page-medium ep-stack" style={PAGE}>
      <LessonPlayer key={lessonId} youtubeId={videoId} lessonId={lessonId} title={lesson.title} minutes={lesson.duration_min} description={lesson.description}
        initialDone={completed.has(lessonId)} next={next && next.id !== lessonId ? href(next) : null} />
      <section className="ep-sec">
        <div className="ep-sec-head"><h2>{part.title}</h2><Link href={`${BASE[who]}/${formationId}`}>{t("Tout voir")}</Link></div>
        <div className="ep-group">
          {part.lessons.map((l) => <LessonRow key={l.id} lesson={l} href={href(l)} done={completed.has(l.id)} current={l.id === lessonId} soon={t("Bientôt")} min={t("min")} />)}
        </div>
      </section>
    </div>
  );
}
