import Image from "next/image";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { AnswerPage, AnswerSection } from "@/lib/answer-pages";
import { FOUNDER } from "@/lib/seo-entity";

// Le corps d'une page « Réponses » : des titres, des phrases, un tableau quand
// c'est une séance. Rien ne se déplie : tout se lit, et Google le lit aussi.

/** Une espace insécable avant « ? ! : ; », dans les guillemets, et entre un nombre et son mot. */
export const nb = (s: string) => s.replace(/ ([?!:;»])/g, "\u00a0$1").replace(/« /g, "«\u00a0").replace(/(\d) (?=\p{L})/gu, "$1\u00a0");

export function AnswerBody({ sections }: { sections: AnswerSection[] }) {
  return sections.map((s) => (
    <section key={s.h}>
      <h2>{nb(s.h)}</h2>
      {s.p?.map((x) => <p key={x}>{nb(x)}</p>)}
      {s.steps && <ol>{s.steps.map((x) => <li key={x}>{nb(x)}</li>)}</ol>}
      {s.list && <ul>{s.list.map((x) => <li key={x}>{nb(x)}</li>)}</ul>}
      {s.table && (
        <table className="gd-table">
          <thead><tr>{s.table.head.map((x) => <th key={x} scope="col">{x}</th>)}</tr></thead>
          <tbody>{s.table.rows.map((r) => <tr key={r[0]}>{r.map((x, i) => (i ? <td key={i}>{x}</td> : <th key={i} scope="row">{x}</th>))}</tr>)}</tbody>
        </table>
      )}
      {s.after?.map((x) => <p key={x}>{nb(x)}</p>)}
    </section>
  ));
}

/** Des liens vers d'autres réponses : la question, et rien d'autre. */
export function AnswerLinks({ pages }: { pages: AnswerPage[] }) {
  return (
    <div className="gd-links">
      {pages.map((x) => (
        <Link key={x.slug} href={`/reponses/${x.slug}`}><span>{nb(x.h1)}</span><ChevronRight size={18} aria-hidden /></Link>
      ))}
    </div>
  );
}

/** Qui a écrit, et quand : 1 fois, en bas. */
export function WrittenBy({ updated }: { updated: string }) {
  const day = new Date(`${updated}T12:00:00Z`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  return (
    <Link href="/a-propos" className="gd-by">
      <Image src={FOUNDER.photo} alt="" width={537} height={671} sizes="56px" />
      <span>{FOUNDER.name}<small>Coach en musculation et nutrition, le <time dateTime={updated}>{day}</time></small></span>
    </Link>
  );
}
