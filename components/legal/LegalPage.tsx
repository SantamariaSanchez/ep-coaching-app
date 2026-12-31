import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import SatinPage from "@/components/public/SatinPage";

// CGU, CGV, confidentialité, conditions de collaboration (24/12/2026) : le
// même gabarit que les autres pages publiques. Le texte ne change pas ici.
export interface LegalSection {
  id: string;
  title: string;
  body: ReactNode;
}

export function P({ children }: { children: ReactNode }) {
  return <p>{children}</p>;
}

export function Ul({ children }: { children: ReactNode }) {
  return <ul>{children}</ul>;
}

export function Strong({ children }: { children: ReactNode }) {
  return <strong>{children}</strong>;
}

export function LegalPage({ title, lastUpdated, intro, sections }: {
  title: string;
  lastUpdated: string;
  intro?: ReactNode;
  sections: LegalSection[];
}) {
  return (
    <SatinPage back title={title} >
      <div className="gd-text" data-legal>
        {intro}
        <div className="gd-asks">
          <details>
            <summary>Sommaire<ChevronDown size={18} aria-hidden /></summary>
            <nav>{sections.map((s) => <a key={s.id} href={`#${s.id}`}>{s.title}</a>)}</nav>
          </details>
        </div>
        {sections.map((s) => (
          <section key={s.id} id={s.id}>
            <h2>{s.title}</h2>
            {s.body}
          </section>
        ))}
      </div>
      {/* L'éditeur est obligatoire sur les documents contractuels. La version ne sert
          qu'en cas de désaccord : tout en bas, jamais sous le titre (25/12/2026). */}
      <p className="gd-under">EP Coaching · Emmanuel Peccoux · SIRET 10483817200013<br />Version du {lastUpdated}</p>
    </SatinPage>
  );
}
