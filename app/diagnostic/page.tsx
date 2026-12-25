import type { Metadata } from "next";
import { shareCard } from "@/lib/share-card";
import DiagnosticQuiz from "./DiagnosticQuiz";
import { submitDiagnostic } from "./actions";
import { breadcrumbNode, entityGraph } from "@/lib/seo-entity";

const TITLE = "Pourquoi tu perds pas ton gras ? | EP Coaching";
const DESCRIPTION =
  "6 questions pour trouver ce qui te bloque vraiment quand tu débutes la muscu et que tu veux perdre du gras, et quoi faire dès cette semaine.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/diagnostic" },
  ...shareCard({ url: "/diagnostic", title: TITLE, description: DESCRIPTION }),
};

export default function DiagnosticPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(entityGraph([breadcrumbNode([{ name: "Accueil", path: "/" }, { name: "Diagnostic", path: "/diagnostic" }])])).replace(/</g, "\\u003c") }} />
      <DiagnosticQuiz submitDiagnostic={submitDiagnostic} />
    </>
  );
}
