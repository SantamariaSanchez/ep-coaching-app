import type { Metadata } from "next";
import { shareCard } from "@/lib/share-card";
import OutilsView from "@/components/outils/OutilsView";
import { AnswerLinks } from "@/components/public/AnswerBlocks";
import { Asks } from "@/components/public/SatinPage";
import { answerPage } from "@/lib/answer-pages";
import { NUTRITION_RULES } from "@/lib/coaching-knowledge";
import { entityGraph, breadcrumbNode, faqNode, SITE_URL } from "@/lib/seo-entity";

const TITLE = "Calcul de calories par jour et de macros, femme ou homme";
const DESCRIPTION =
  "Combien de calories par jour pour garder ton poids, perdre du gras ou prendre du muscle, et tes protéines. Le calcul se fait sans compte.";

// Le calcul est fait dans le navigateur : sans ce texte, un moteur ou une IA lit
// une page presque vide (transcription « Le SEO que l'IA oublie », 25/12/2026).
const pct = (n: number) => Math.round(n * 100);
const { deficitPct, deficitPctDefault, surplusPct } = NUTRITION_RULES;
const FAQS = [
  {
    q: "Combien de calories par jour, pour une femme ou un homme ?",
    a: "Ça dépend de ton poids, de ta taille, de ton âge et de combien tu bouges. Le calcul te donne ce qu'il te faut pour garder ton poids. C'est une estimation : au bout de 2 semaines, ton poids te dit si c'est juste.",
  },
  {
    q: "Et pour perdre du gras ?",
    a: `Retire ${pct(deficitPct.min)} à ${pct(deficitPctDefault)} %, pas plus. Si tu retires trop, la faim revient et tu ne tiens pas. Si manger est déjà compliqué pour toi, laisse les chiffres de côté et parles-en à un médecin ou à un diététicien.`,
  },
  {
    q: "Et pour prendre du muscle ?",
    a: `Ajoute ${pct(surplusPct.min)} à ${pct(surplusPct.max)} %. Quand tu débutes, tu peux même en prendre sans manger plus, si tu as du gras à perdre.`,
  },
  {
    q: "Que sont les macros ?",
    a: "Les protéines, les glucides et les lipides : c'est eux qui apportent tes calories. Commence par les protéines, le reste se règle ensuite.",
  },
  {
    q: "Qu'est-ce que la charge max ?",
    a: "Le poids le plus lourd que tu pourrais soulever une seule fois. Il se calcule à partir d'une série normale, pas besoin de le tester en vrai.",
  },
];

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/outils" },
  ...shareCard({ url: "/outils", title: TITLE, description: DESCRIPTION }),
};

const JSON_LD = entityGraph([
  {
    "@type": "WebApplication",
    name: "Calcul de calories, de macros et de charge max",
    url: `${SITE_URL}/outils`,
    applicationCategory: "HealthApplication",
    operatingSystem: "Web",
    isAccessibleForFree: true,
    offers: { "@type": "Offer", price: "0", priceCurrency: "EUR" },
    publisher: { "@id": `${SITE_URL}/#entreprise` },
  },
  breadcrumbNode([
    { name: "Accueil", path: "/" },
    { name: "Calculateurs", path: "/outils" },
  ]),
  faqNode(FAQS),
]);

const NEXT = ["combien-de-proteines-femme", "perdre-du-gras-et-prendre-du-muscle", "poids-qui-ne-bouge-pas"].map((x) => answerPage(x)!);

export default function OutilsPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD).replace(/</g, "\\u003c") }} />
      <OutilsView>
        <section className="gd-sec">
          <h2>Tes questions</h2>
          <Asks items={FAQS} />
        </section>
        <section className="gd-sec">
          <h2>À lire ensuite</h2>
          <AnswerLinks pages={NEXT} />
        </section>
      </OutilsView>
    </>
  );
}
