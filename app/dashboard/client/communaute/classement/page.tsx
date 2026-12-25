import { redirect } from "next/navigation";
import Link from "next/link";
import { getT } from "@/lib/i18n-server";
import { getUser, getProfile } from "@/utils/auth";
import { getLeaderboard } from "@/lib/leaderboard";
import { getRankForPoints } from "@/lib/gamification-types";
import Face from "@/components/ui/Face";
import Pic from "@/components/ui/Pic";
import type { PicName } from "@/lib/pics";

const MEDALS: PicName[] = ["or", "argent", "bronze"];

export default async function ClassementPage() {
  const user = await getUser();
  if (!user) redirect("/");
  const profile = await getProfile(user.id);
  if (!profile) redirect("/");
  if (profile.role === "coach") redirect("/dashboard/coach/communaute/membres");

  const [t, { top, me, meHidden }] = await Promise.all([getT(), getLeaderboard(user.id)]);
  const podium = top.slice(0, 3);
  const rest = top.slice(3);
  // Au-delà des premières : sa ligne à elle, à la suite.
  const list = me && !top.some((e) => e.id === me.id) ? [...rest, me] : rest;

  return (
    <div className="page-transition ep-page-medium" style={{ padding: "16px 16px 96px" }}>
      <div className="ep-page-head"><h1 className="ep-page-title">{t("Classement")}</h1></div>
      {top.length === 0 ? (
        <div className="ep-empty"><Pic name="trophee" size={104} bare /><strong>{t("La place est libre")}</strong><p style={{ margin: 0, color: "var(--ep-muted)" }}>{t("Une séance ou un repas noté, et t'es première.")}</p></div>
      ) : (
        <ol className="ep-podium">
          {podium.map((e, i) => (
            <li key={e.id} data-place={i + 1} data-me={e.id === user.id || undefined}>
              <span><Face name={e.full_name} src={e.avatar_url} size={i === 0 ? 84 : 66} /><Pic name={MEDALS[i]} size={34} bare /></span>
              <strong>{e.id === user.id ? t("Toi") : (e.full_name ?? t("Membre")).split(" ")[0]}</strong>
              <small>{e.points}</small>
            </li>
          ))}
        </ol>
      )}
      {list.length > 0 && (
        <ol className="ep-group" style={{ marginTop: 8 }}>
          {list.map((e) => (
            <li key={e.id} className="ep-group-row" data-me={e.id === user.id || undefined}>
              <span className="ep-place">{e.position}</span>
              <Face name={e.full_name} src={e.avatar_url} size={42} />
              <span className="ep-group-text"><strong>{e.id === user.id ? t("Toi") : e.full_name ?? t("Membre")}</strong><small>{t(getRankForPoints(e.points).rank.label)}</small></span>
              <span className="ep-group-side">{e.points}</span>
            </li>
          ))}
        </ol>
      )}
      {top.length > 0 && !me && <p className="ep-foot-note">{t("Une séance, un repas noté ou ton bilan : ton premier point te met dedans.")}</p>}
      {meHidden && <p className="ep-foot-note">{t("Personne d'autre ne te voit ici.")} <Link href="/dashboard/client/parametres">{t("Changer")}</Link></p>}
    </div>
  );
}
