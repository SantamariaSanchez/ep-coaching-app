import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight, ArrowRight } from "lucide-react";
import { getT } from "@/lib/i18n-server";
import { LEARN_BY_SLUG, LEARN_GUIDES } from "@/lib/learn";
import { INTENT_BY_ID } from "@/lib/intents";
import BackLink from "@/components/ui/BackLink";

// Rendu commun des guides « Comprendre » (client et espace Moi du coach).

const baseOf = (space: "coach" | "client") => (space === "coach" ? "/dashboard/coach/moi/comprendre" : "/dashboard/client/comprendre");

export async function LearnIndex({ space }: { space: "coach" | "client" }) {
  const t = await getT();
  const base = baseOf(space);
  return (
    <div className="page-transition ep-page-medium" style={{ padding: "16px 16px 96px" }}>
      <BackLink fallback={space === "coach" ? "/dashboard/coach" : "/dashboard/client"} />
      <h1 className="ep-page-title" style={{ margin: "6px 0 14px" }}>{t("Comment ça marche")}</h1>
      <div className="ep-group">
        {LEARN_GUIDES.map((g) => (
          <Link key={g.slug} href={`${base}/${g.slug}`} className="ep-group-row">
            <span className="ep-group-text">
              <strong>{t(g.title)}</strong>
              <small>{t(g.intro)}</small>
            </span>
            <span className="ep-group-side">
              {g.minutes} min
              <ChevronRight size={15} aria-hidden />
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}

export async function LearnGuidePage({ slug, space }: { slug: string; space: "coach" | "client" }) {
  const guide = LEARN_BY_SLUG[slug];
  if (!guide) notFound();
  const t = await getT();
  return (
    <div className="page-transition ep-page-medium" style={{ padding: "16px 16px 96px" }}>
      <BackLink fallback={baseOf(space)} />
      <h1 className="ep-page-title" style={{ margin: "6px 0 14px" }}>{t(guide.title)}</h1>
      <p className="ep-learn-intro">{t(guide.intro)}</p>
      <ol className="ep-learn">
        {guide.steps.map((s, i) => {
          const intent = s.action ? INTENT_BY_ID[s.action.intent] : null;
          const href = intent?.href[space] ?? null;
          return (
            <li key={s.title}>
              <span aria-hidden>{i + 1}</span>
              <div>
                <h2>{t(s.title)}</h2>
                <p>{t(s.body)}</p>
                {s.action && href && (
                  <Link href={href} className="ep-pill-btn">
                    {t(s.action.label)} <ArrowRight size={13} aria-hidden />
                  </Link>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
