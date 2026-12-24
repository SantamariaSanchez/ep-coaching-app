import Link from "next/link";
import { ChevronDown } from "lucide-react";
import Satin from "@/components/landing/Satin";
import { EPLogo } from "@/components/ui/EPLogo";
import "@/app/ressources/guide.css";

// Le gabarit des pages publiques (24/12/2026), le même que celui des guides :
// un titre sur le satin, puis une feuille qui remonte par-dessus.
export default function SatinPage({ title, line, children }: { title: string; line?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="gd">
      <header className="gd-top">
        <Satin />
        <div className="gd-in">
          <Link href="/" className="gd-logo" aria-label="Accueil"><EPLogo size="sm" showCoaching={false} /></Link>
          <h1 data-long={title.length > 46 || undefined}>{title}{line && <span>{line}</span>}</h1>
        </div>
      </header>
      <main className="gd-sheet">{children}</main>
    </div>
  );
}

/** Une question par ligne, la réponse s'ouvre au toucher. */
export function Asks({ items }: { items: readonly { q: string; a: string }[] }) {
  return (
    <div className="gd-asks">
      {items.map((f) => (
        <details key={f.q}>
          <summary>{f.q.replace(/ ([?!:])/g, "\u00a0$1")}<ChevronDown size={18} aria-hidden /></summary>
          <p>{f.a}</p>
        </details>
      ))}
    </div>
  );
}
