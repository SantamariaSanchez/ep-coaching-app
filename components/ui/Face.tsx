/** Un visage rond : la photo, sinon les initiales. */
export default function Face({ name, src, size = 40 }: { name: string | null; src?: string | null; size?: number }) {
  const initials = (name ?? "?").split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2);
  return (
    <span className="ep-face" style={{ width: size, height: size, fontSize: size * 0.36 }} aria-hidden>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src ? <img src={src} alt="" loading="lazy" /> : initials}
    </span>
  );
}
