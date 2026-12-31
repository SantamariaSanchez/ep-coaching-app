import Link from "next/link";
import { Check, ChevronRight } from "lucide-react";
import type { MasterclassGuide } from "@/lib/masterclass-guides";
import type { MasterclassProgressMap } from "@/lib/coach-masterclass-progress";

// Une ligne par guide : son titre, le temps qu'il prend et où le coach en est.
export default function MasterclassList({ guides, progress }: { guides: MasterclassGuide[]; progress: MasterclassProgressMap }) {
  return (
    <div className="ep-group">
      {guides.map((g) => {
        const done = progress[g.slug]?.length ?? 0;
        const total = g.steps.length;
        const finished = total > 0 && done >= total;
        return (
          <Link key={g.slug} href={`/dashboard/coach/masterclass/${g.slug}`} className="ep-group-row">
            <span className="ep-group-text">
              <strong>{g.title}</strong>
              <small>{done > 0 && !finished ? `${done} sur ${total}, ` : ""}{g.estimatedMinutes} min</small>
            </span>
            {finished ? <Check size={18} aria-label="Fini" style={{ color: "var(--ep-ok)" }} /> : <ChevronRight size={18} className="ep-tile-chev" aria-hidden />}
          </Link>
        );
      })}
    </div>
  );
}
