import { AtSign } from "lucide-react";
import type { Profile } from "@/utils/auth";
import { roleBadge } from "@/utils/auth-client";
import AvatarButton from "@/components/profile/AvatarButton";

/** Le haut d'un profil : la photo, le nom, une phrase, 2 ou 3 chiffres. */
export default function ProfileHeader({ profile, postCount, points, avatarSrc, editable, children }: {
  profile: Profile;
  postCount: number;
  points?: number;
  avatarSrc?: string | null;
  /** Son propre profil : toucher la photo la change. */
  editable?: boolean;
  children?: React.ReactNode;
}) {
  const badge = roleBadge(profile);
  const initials = (profile.full_name ?? "?").split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2);
  const since = profile.start_date
    ? new Intl.DateTimeFormat("fr-FR", { month: "short", year: "numeric" }).format(new Date(profile.start_date + "T12:00:00")).replace(".", "")
    : null;
  const stats = [
    ...(points != null ? [{ value: String(points), label: points > 1 ? "points" : "point" }] : []),
    ...(postCount > 0 ? [{ value: String(postCount), label: postCount > 1 ? "publications" : "publication" }] : []),
    ...(since ? [{ value: since, label: "depuis" }] : []),
  ];
  const face = avatarSrc
    // eslint-disable-next-line @next/next/no-img-element
    ? <img src={avatarSrc} alt="" />
    : <span>{initials}</span>;

  return (
    <header className="ep-who">
      {editable ? <AvatarButton>{face}</AvatarButton> : <span className="ep-who-face">{face}</span>}
      <h1>{profile.full_name ?? "Membre"}</h1>
      {(badge === "Fondateur" || badge === "Coach" || profile.instagram_handle) && (
        <p className="ep-who-sub">
          {(badge === "Fondateur" || badge === "Coach") && <span>Coach</span>}
          {profile.instagram_handle && <a href={`https://www.instagram.com/${encodeURIComponent(profile.instagram_handle)}`} target="_blank" rel="noopener noreferrer"><AtSign size={15} aria-hidden />{profile.instagram_handle}</a>}
        </p>
      )}
      {profile.bio && <p className="ep-who-bio">{profile.bio}</p>}
      {stats.length > 1 && (
        <dl className="ep-who-stats">
          {stats.map((s) => <div key={s.label}><dt>{s.label}</dt><dd>{s.value}</dd></div>)}
        </dl>
      )}
      {children}
    </header>
  );
}
