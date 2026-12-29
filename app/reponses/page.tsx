import type { Metadata } from "next";
import PublicPage, { FaqList, Section } from "@/components/public/PublicPage";
import { AnswerLinks } from "@/components/public/AnswerBlocks";
import { ANSWER_PAGES, ANSWER_THEMES, QUESTIONS_WITH_PAGE } from "@/lib/answer-pages";
import { MEMBER_QUESTIONS, QUESTION_THEMES } from "@/lib/member-questions";
import { breadcrumbNode, entityGraph, faqNode, SITE_URL } from "@/lib/seo-entity";
import { shareCard } from "@/lib/share-card";

// Toutes les questions au même endroit : les grandes ont leur page, les petites
// s'ouvrent ici. Les petites sont celles de l'appli (lib/member-questions.ts).

const TITLE = "Musculation : tes questions, une réponse claire";
const DESCRIPTION = "Programme, première séance, poids, protéines, ventre : la réponse courte à chaque question, et quoi faire à la salle ou à table.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/reponses" },
  ...shareCard({ url: "/reponses", title: TITLE, description: DESCRIPTION }),
};

const SMALL = MEMBER_QUESTIONS.filter((x) => !QUESTIONS_WITH_PAGE.has(x.id)).map((x) => ({ theme: x.theme, q: x.q, a: `${x.short} ${x.a}` }));

export default function AnswersPage() {
  return (
    <PublicPage
      title="Musculation : tes questions, une réponse claire"
      intro="Programme, première séance, poids, protéines : la réponse courte, puis quoi faire."
      jsonLd={entityGraph([
        {
          "@type": "CollectionPage",
          name: TITLE,
          url: `${SITE_URL}/reponses`,
          inLanguage: "fr-FR",
          hasPart: ANSWER_PAGES.map((x) => ({ "@type": "Article", headline: x.h1, url: `${SITE_URL}/reponses/${x.slug}` })),
        },
        breadcrumbNode([{ name: "Accueil", path: "/" }, { name: "Réponses", path: "/reponses" }]),
        faqNode(SMALL),
      ])}
    >
      {ANSWER_THEMES.map((th) => (
        <Section key={th.id} title={th.label}>
          <AnswerLinks pages={ANSWER_PAGES.filter((x) => x.theme === th.id)} />
        </Section>
      ))}
      {QUESTION_THEMES.map((th) => {
        const items = SMALL.filter((x) => (x.theme === "poids" ? "manger" : x.theme) === th.id);
        return items.length > 0 && <Section key={th.id} title={th.id === "manger" ? "À table" : th.label}><FaqList faqs={items} /></Section>;
      })}
    </PublicPage>
  );
}
