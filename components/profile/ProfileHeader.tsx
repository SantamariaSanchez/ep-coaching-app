import { Crown, ShieldCheck, Heart } from "lucide-react";
import type { Profile } from "@/utils/auth";
import { roleBadge, isSubscribed } from "@/utils/auth";
import PointsProgressCard from "@/components/ui/PointsProgressCard";

function BadgePill({ badge }: { badge: ReturnType<typeof roleBadge> }) {
  const styles =
    badge === "Fondateur"
      ? { bg: "rgba(var(--ep-accent-rgb),0.18)", border: "rgba(var(--ep-accent-rgb),0.45)", color: "var(--ep-accent)", Icon: Crown }
      : badge === "Coach"
      ? { bg: "rgba(var(--ep-accent-rgb),0.14)", border: "rgba(var(--ep-accent-rgb),0.35)", color: "var(--ep-accent)", Icon: ShieldCheck }
      : badge === "Premium"
      ? { bg: "rgba(var(--ep-yellow-rgb),0.1)", border: "rgba(var(--ep-yellow-rgb),0.3)", color: "var(--ep-yellow)", Icon: Crown }
      : { bg: "rgba(var(--ep-ink-rgb),0.06)", border: "rgba(var(--ep-ink-rgb),0.15)", color: "rgba(var(--ep-ink-rgb),0.55)", Icon: Heart };
  const { bg, border, color, Icon } = styles;
  return (
    <span
      className="inline-flex items-center gap-1.5 text-[12px] font-semibold px-2.5 py-1 rounded-full"
      style={{ background: bg, border: `1px solid ${border}`, color }}
    >
      <Icon size={11} strokeWidth={2} />
      {badge}
    </span>
  );
}

export default function ProfileHeader({
  profile,
  postCount,
  points,
  avatarSrc,
  children,
}: {
  profile: Profile;
  postCount: number;
  points?: number;
  avatarSrc?: string | null;
  children?: React.ReactNode;
}) {
  const badge = roleBadge(profile);
  const initials = (profile.full_name ?? "?")
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  const joined = profile.start_date
    ? new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric" }).format(
        new Date(profile.start_date + "T12:00:00")
      )
    : null;

  const joinedShort = profile.start_date
    ? new Intl.DateTimeFormat("fr-FR", { month: "short", year: "numeric" }).format(new Date(profile.start_date + "T12:00:00"))
    : null;
  const stats: { value: string; label: string }[] = [
    { value: String(postCount), label: postCount > 1 ? "publications" : "publication" },
    ...(points != null ? [{ value: String(points), label: "points" }] : []),
    ...(joinedShort ? [{ value: joinedShort.replace(".", ""), label: "membre depuis" }] : []),
  ];

  // Façon profil Instagram : avatar centré, nom, statut, une rangée de
  // chiffres. Pas de carte autour : l'en-tête pose l'écran.
  return (
    <div className="mb-6 pt-2" title={joined ? `Membre depuis ${joined}` : undefined}>
      <div className="flex flex-col items-center text-center">
        {avatarSrc ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={avatarSrc} alt="" className="w-[88px] h-[88px] rounded-full object-cover" style={{ boxShadow: "0 0 0 3px var(--ep-page), 0 0 0 4.5px rgba(var(--ep-ink-rgb),0.14)" }} />
        ) : (
          <div className="w-[88px] h-[88px] rounded-full flex items-center justify-center text-[30px] font-bold text-(--ep-strong)" style={{ background: "var(--ep-s3)", boxShadow: "0 0 0 3px var(--ep-page), 0 0 0 4.5px rgba(var(--ep-ink-rgb),0.14)", letterSpacing: "-0.02em" }}>
            {initials}
          </div>
        )}
        <h1 className="mt-3.5 text-[22px] font-bold tracking-[-0.02em] text-(--ep-strong) max-w-full truncate">{profile.full_name ?? "Membre"}</h1>
        <div className="mt-1.5"><BadgePill badge={badge} /></div>
        {profile.bio && (
          <p className="text-[14px] text-(--ep-ink)/70 mt-3 leading-relaxed whitespace-pre-wrap max-w-sm">{profile.bio}</p>
        )}
      </div>
      <div className="mt-5 grid border-y border-(--ep-ink)/8" style={{ gridTemplateColumns: `repeat(${stats.length}, minmax(0, 1fr))` }}>
        {stats.map((st, k) => (
          <div key={st.label} className={`py-3 text-center ${k ? "border-l border-(--ep-ink)/8" : ""}`}>
            <p className="text-[17px] font-bold text-(--ep-strong) tabular-nums tracking-[-0.01em] capitalize">{st.value}</p>
            <p className="text-[12px] text-(--ep-ink)/50 mt-0.5">{st.label}</p>
          </div>
        ))}
      </div>
      {points != null && (
        <div className="mt-4">
          <PointsProgressCard points={points} isSubscribed={isSubscribed(profile)} />
        </div>
      )}
      {children}
    </div>
  );
}
