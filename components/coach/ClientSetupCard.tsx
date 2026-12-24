import Link from "next/link";
import { CalendarCheck, ChevronRight, ClipboardList, Dumbbell, Map, Salad } from "lucide-react";
import { getT } from "@/lib/i18n-server";

/** Ce qu'il manque avant de lancer une cliente, chaque point à un tap. Ce qui
 *  est fait ne s'affiche plus, et le bloc disparaît quand tout est prêt. */
export default async function ClientSetupCard({ clientId, hasIntake, hasProgram, hasDiet, hasRoadmap, checkinDay }: {
  clientId: string;
  hasIntake: boolean;
  hasProgram: boolean;
  hasDiet: boolean;
  hasRoadmap: boolean;
  checkinDay: number | null;
}) {
  const t = await getT();
  const base = `/dashboard/coach/clients/${clientId}`;
  const steps = [
    { done: hasIntake, icon: ClipboardList, label: t("Son questionnaire"), side: t("En attente"), href: `${base}?tab=intake` },
    { done: hasProgram, icon: Dumbbell, label: t("Son programme"), side: t("À créer"), href: `${base}/program/edit` },
    { done: hasDiet, icon: Salad, label: t("Sa diète"), side: t("À créer"), href: `${base}/nutrition` },
    { done: hasRoadmap, icon: Map, label: t("Sa road map"), side: t("À créer"), href: `${base}/roadmap` },
    { done: !!checkinDay, icon: CalendarCheck, label: t("Son jour de check-in"), side: t("À choisir"), href: `${base}?tab=checkins` },
  ].filter((s) => !s.done);
  if (steps.length === 0) return null;

  return (
    <section className="ep-sec">
      <div className="ep-sec-head"><h2>{t("À préparer")}</h2></div>
      <div className="ep-group ep-settings">
        {steps.map(({ icon: Icon, label, side, href }) => (
          <Link key={href} href={href} className="ep-group-row">
            <Icon size={21} strokeWidth={1.8} aria-hidden />
            <span className="ep-group-text"><strong>{label}</strong></span>
            <span className="ep-group-side">{side}</span>
            <ChevronRight size={18} className="ep-tile-chev" aria-hidden />
          </Link>
        ))}
      </div>
    </section>
  );
}
