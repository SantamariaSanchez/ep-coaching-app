import { ChevronRight } from "lucide-react";
import { INSTAGRAM_URL, YOUTUBE_URL } from "@/lib/brand-links";

/** Avant l'appel : ses vidéos, pour savoir à qui elle va parler. */
export default function WatchFirst() {
  return (
    <section className="gd-sec">
      <h2>Regarde comment j&apos;explique</h2>
      <p className="gd-note">Tu sauras à qui tu parles avant même qu&apos;on commence. Et si tu as moins de 18 ans, viens avec un de tes parents.</p>
      <div className="gd-links">
        <a href={YOUTUBE_URL} target="_blank" rel="noopener noreferrer"><span>Mes vidéos YouTube</span><ChevronRight size={18} aria-hidden /></a>
        <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer"><span>Mon Instagram</span><ChevronRight size={18} aria-hidden /></a>
      </div>
    </section>
  );
}
