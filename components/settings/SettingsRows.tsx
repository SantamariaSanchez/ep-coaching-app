import Link from "next/link";
import { ChevronRight, type LucideIcon } from "lucide-react";

// Les lignes sans état : utilisables aussi depuis une page rendue sur le
// serveur (une icône ne se passe pas du serveur à un composant navigateur).

export type Row = { icon: LucideIcon; title: string; hint?: string };

export function Group({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <>
      {title && <div className="ep-sec-head"><h2>{title}</h2></div>}
      <div className="ep-group ep-settings">{children}</div>
    </>
  );
}

export const Note = ({ children }: { children: React.ReactNode }) => <p className="ep-set-note">{children}</p>;

export function Body({ icon: Icon, title, hint }: Row) {
  return (
    <>
      <Icon size={21} strokeWidth={1.8} aria-hidden />
      <span className="ep-group-text"><strong>{title}</strong>{hint && <small>{hint}</small>}</span>
    </>
  );
}

export function LinkRow({ href, side, download, ...row }: Row & { href: string; side?: string; download?: boolean }) {
  const inner = <><Body {...row} />{side && <span className="ep-group-side">{side}</span>}<ChevronRight size={18} className="ep-tile-chev" aria-hidden /></>;
  return download ? <a href={href} className="ep-group-row">{inner}</a> : <Link href={href} className="ep-group-row">{inner}</Link>;
}
