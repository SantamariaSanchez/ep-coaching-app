import { Lock, Gift, Check } from "lucide-react";
import { RANKS, getRankForPoints, isEligibleForLegendReward } from "@/lib/gamification-types";
import ProgressBar from "@/components/ui/ProgressBar";

// Carte complète "rang + points" — utilisée sur le profil perso (avec le
// détail de la progression et de la voie de déblocage) et sur le profil
// d'un autre membre (lecture seule).
export default function PointsProgressCard({
  points,
  isSubscribed,
  showLadder = true,
}: {
  points: number;
  isSubscribed: boolean;
  showLadder?: boolean;
}) {
  const { rank, next, progressPct } = getRankForPoints(points);
  const legendEligible = isEligibleForLegendReward(points, isSubscribed);

  return (
    <div className="bg-(--ep-s1) border border-(--ep-line)/20 rounded-xl p-4">
      <div className="flex items-center justify-between mb-1">
        <div className="flex items-center gap-2">
          <div>
            <p className="text-sm font-semibold text-(--ep-strong)">{rank.label}</p>
            <p className="text-[11px] text-(--ep-muted)">{points} pts cumulés</p>
          </div>
        </div>
        {legendEligible && (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide px-2 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300">
            <Gift size={11} /> Oura Ring débloquée
          </span>
        )}
      </div>

      {next ? (
        <div className="mt-3">
          <ProgressBar
            value={progressPct}
            color="red"
            label={`Vers ${next.label}`}
            showPercent
            height={5}
          />
          <p className="text-[11px] text-(--ep-muted) mt-1.5">
            Encore {next.minPoints - points} pts avant le prochain rang.
          </p>
        </div>
      ) : (
        <p className="text-[11px] text-(--ep-muted) mt-2">Rang maximum atteint. Respect.</p>
      )}

      {showLadder && (
        <div className="mt-4 pt-3 border-t border-(--ep-line)/15 space-y-1.5">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-1.5">
            Paliers à débloquer
          </p>
          {RANKS.filter((r) => r.unlocks || r.reward).map((r) => {
            const reached = points >= r.minPoints;
            return (
              <div key={r.key} className="flex items-start gap-2">
                {reached ? (
                  <Check size={12} className="text-green-400 flex-shrink-0 mt-0.5" />
                ) : (
                  <Lock size={11} className="text-(--ep-muted) flex-shrink-0 mt-0.5" />
                )}
                <p className={`text-[11px] leading-snug ${reached ? "text-(--ep-ink)/60" : "text-(--ep-muted)"}`}>
                  <span className="font-semibold">{r.label}</span>
                  {" : "}
                  {r.unlocks?.join(", ")}
                  {r.reward ? (r.unlocks ? " + " : "") + r.reward : ""}
                </p>
              </div>
            );
          })}
          {!isSubscribed && (
            <p className="text-[11px] text-(--ep-muted) italic pt-1">
              Ou débloque tout immédiatement avec l&apos;abonnement.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
