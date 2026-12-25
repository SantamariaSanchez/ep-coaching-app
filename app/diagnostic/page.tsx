import type { Metadata } from "next";
import { shareCard } from "@/lib/share-card";
import DiagnosticQuiz from "./DiagnosticQuiz";
import { submitLead } from "@/app/ressources/actions";

const TITLE = "Diagnostic gratuit : pourquoi tu perds pas ton gras | EP Coaching";
const DESCRIPTION =
  "6 questions pour trouver ce qui te bloque vraiment quand tu débutes la muscu et que tu veux perdre du gras, et le guide gratuit qui va avec.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/diagnostic" },
  ...shareCard({ url: "/diagnostic", title: TITLE, description: DESCRIPTION }),
};

export default function DiagnosticPage() {
  return <DiagnosticQuiz submitLead={submitLead} />;
}
