import { ArrowRight } from "lucide-react";
import "@/app/ressources/guide.css";

/** La case du numéro dit dans un reel : elle ouvre ce guide, jamais une liste (lib/guide-number.ts). */
export default function GuideNumber({ src, missing, label = "Tu viens d'un reel\u00a0?" }: { src?: string; missing?: string; label?: string }) {
  return (
    <form action="/g" className="gd-num">
      <label htmlFor="numero">{label}</label>
      <div>
        <input id="numero" name="numero" className="ep-input" inputMode="numeric" autoComplete="off" maxLength={8} required placeholder="Le numéro du guide" aria-describedby={missing ? "numero-aide" : undefined} aria-invalid={missing ? true : undefined} />
        <button type="submit" aria-label="Ouvrir le guide"><ArrowRight size={20} aria-hidden /></button>
      </div>
      {src && <input type="hidden" name="src" value={src} />}
      {missing && <p id="numero-aide" role="alert">Pas de guide avec le numéro {missing}.</p>}
    </form>
  );
}
