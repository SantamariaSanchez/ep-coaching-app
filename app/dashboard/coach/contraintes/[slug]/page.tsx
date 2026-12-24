import { getT } from "@/lib/i18n-server";
import BackButton from "@/components/ui/BackButton";
import { redirect, notFound } from "next/navigation";
import { getUser, getProfile } from "@/utils/auth";
import { getMedicalConstraintBySlug, MEDICAL_CONSTRAINTS } from "@/lib/medical-constraints";
import { ChevronDown } from "lucide-react";

export function generateStaticParams() {
  return MEDICAL_CONSTRAINTS.map((c) => ({ slug: c.slug }));
}

export default async function CoachContraintePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const t = await getT();
  const { slug } = await params;

  const user = await getUser();
  if (!user) redirect("/");

  const profile = await getProfile(user.id);
  if (profile?.role === "client") redirect("/dashboard/client");

  const constraint = getMedicalConstraintBySlug(slug);
  if (!constraint) notFound();

  return (
    <div className="page-transition ep-page-medium ep-stack" style={{ padding: "16px 16px 96px" }}>
      <BackButton fallbackHref="/dashboard/coach/contraintes" expect="/dashboard/coach/contraintes" label={t("Blessure, maladie, grossesse")} />
      <h1 className="ep-page-title">{constraint.title}</h1>
      <p className="ep-read">{constraint.overview}</p>

      <section className="ep-sec">
        <div className="ep-sec-head"><h2>{t("Quoi faire")}</h2></div>
        <ul className="ep-bullets">{constraint.adaptationPrinciples.map((p, i) => <li key={i}>{p}</li>)}</ul>
      </section>

      <section className="ep-sec">
        <div className="ep-sec-head"><h2>{t("Oriente vers un professionnel si")}</h2></div>
        <ul className="ep-bullets" data-warn>{constraint.redFlags.map((f, i) => <li key={i}>{f}</li>)}</ul>
      </section>

      <details className="ep-qa">
        <summary>{t("Sources")}<ChevronDown size={18} aria-hidden /></summary>
        {constraint.sources.map((x, i) => <p key={i}>{x}</p>)}
      </details>
    </div>
  );
}
