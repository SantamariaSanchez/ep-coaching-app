import { picStyle, type PicName } from "@/lib/pics";

// Une illustration de l'appli. `bare` : posée directement sur la carte rose,
// sans pastille. Décorative : le texte à côté dit déjà de quoi il s'agit.
export default function Pic({ name, size = 48, round = false, bare = false, className }: {
  name: PicName;
  size?: number;
  round?: boolean;
  bare?: boolean;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={className ? `ep-pic ${className}` : "ep-pic"}
      data-bare={bare || undefined}
      style={{ ...picStyle(name), width: size, height: size, borderRadius: round ? 999 : Math.round(size * 0.28) }}
    />
  );
}
