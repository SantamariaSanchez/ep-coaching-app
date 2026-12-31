import { redirect } from "next/navigation";
import { getT } from "@/lib/i18n-server";
import { frNumber } from "@/lib/fr-number";
import { getUser, getProfile } from "@/utils/auth";
import { createServerSupabase } from "@/lib/supabase-server";
import { summarizeFeedback, MOST_USEFUL_CHOICES, type FeedbackRow } from "@/lib/app-feedback";

// Avis des membres sur l'appli (C78), réservé au propriétaire de la
// plateforme. Lecture sous RLS (policy « Own or owner feedback read »).
// Aucune identité affichée : on lit ce qui sert et ce qui bloque, pas qui.
export default async function FeedbackPage() {
  const t = await getT();
  const user = await getUser();
  if (!user) redirect("/");
  const profile = await getProfile(user.id);
  if (!profile?.is_platform_owner) redirect("/dashboard/coach");

  const supabase = await createServerSupabase();
  const { data } = await supabase
    .from("app_feedback")
    .select("usefulness, most_useful, missing, access_type, created_at")
    .order("created_at", { ascending: false })
    .limit(300);
  const rows = (data ?? []) as FeedbackRow[];
  const summary = summarizeFeedback(rows);
  const label = new Map<string, string>(MOST_USEFUL_CHOICES.map((c) => [c.id, c.label]));
  const comments = rows.filter((r) => r.missing);
  const fmt = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" });

  return (
    <div className="page-transition ep-page-medium" style={{ padding: "16px 16px 96px" }}>
      <h1 className="ep-page-title" style={{ margin: "4px 0 16px" }}>{t("Avis")}</h1>

      {summary.count === 0 ? (
        <p className="ep-group-empty" style={{ paddingInline: 0 }}>{t("Pas encore d'avis. Il est demandé dans l'appli, au plus tous les 60 jours.")}</p>
      ) : (
        <>
          <dl className="ep-facts">
            {[
              { k: t("avis"), v: frNumber(summary.count) },
              { k: t("en moyenne"), v: summary.average != null ? `${frNumber(summary.average)} / 5` : "-" },
              { k: t("notent 1 ou 2"), v: `${frNumber(summary.lowShare)} %` },
            ].map((x) => <div key={x.k}><dt>{x.k}</dt><dd>{x.v}</dd></div>)}
          </dl>

          {comments.length > 0 && (
            <section style={{ marginTop: 26 }}>
              <div className="ep-sec-head"><h2>{t("Ce qui manque")}</h2></div>
              <div className="ep-group">
                {comments.map((r, i) => (
                  <div key={i} className="ep-group-row">
                    <span className="ep-group-text">
                      <strong className="ep-selectable" style={{ whiteSpace: "pre-wrap" }}>{r.missing}</strong>
                      <small>{[fmt.format(new Date(r.created_at)), `${r.usefulness}/5`, r.most_useful && t(label.get(r.most_useful) ?? r.most_useful)].filter(Boolean).join(", ")}</small>
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {summary.mostUseful.length > 0 && (
            <section style={{ marginTop: 26 }}>
              <div className="ep-sec-head"><h2>{t("Ce qui sert le plus")}</h2></div>
              <div className="ep-group">
                {summary.mostUseful.map((m) => (
                  <div key={m.id} className="ep-group-row"><span className="ep-group-text"><strong>{t(m.label)}</strong></span><span className="ep-group-side">{frNumber(m.count)}</span></div>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
