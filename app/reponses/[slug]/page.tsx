import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import FirstSession from "@/components/auth/FirstSession";
import PublicPage from "@/components/public/PublicPage";
import { AnswerBody, AnswerLinks, nb, WrittenBy } from "@/components/public/AnswerBlocks";
import { ANSWER_PAGES, answerPage } from "@/lib/answer-pages";
import { sampleSessions } from "@/lib/first-session";
import { breadcrumbNode, entityGraph, FOUNDER_REF, SITE_URL } from "@/lib/seo-entity";
import { answerShareImage, shareCard } from "@/lib/share-card";

// Une question de débutante, une page (lib/answer-pages.ts).
type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return ANSWER_PAGES.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = answerPage((await params).slug);
  if (!page) return {};
  const url = `/reponses/${page.slug}`;
  return {
    title: page.title,
    description: page.description,
    alternates: { canonical: url },
    ...shareCard({ url, title: page.title, description: page.description, type: "article", image: answerShareImage(page.slug, page.h1) }),
  };
}

export default async function AnswerRoute({ params }: Props) {
  const page = answerPage((await params).slug);
  if (!page) notFound();
  const url = `${SITE_URL}/reponses/${page.slug}`;
  const next = page.next.map(answerPage).filter((x) => x !== undefined);

  return (
    <PublicPage
      back="/reponses"
      title={nb(page.h1)}
      intro={nb(page.short)}
      jsonLd={entityGraph([
        {
          "@type": "Article",
          "@id": `${url}#article`,
          headline: page.h1,
          description: page.description,
          abstract: page.short,
          url,
          mainEntityOfPage: url,
          image: `${SITE_URL}${answerShareImage(page.slug, page.h1).url}`,
          inLanguage: "fr-FR",
          datePublished: page.published,
          dateModified: page.updated,
          author: FOUNDER_REF,
          publisher: { "@id": `${SITE_URL}/#entreprise` },
        },
        breadcrumbNode([
          { name: "Accueil", path: "/" },
          { name: "Réponses", path: "/reponses" },
          { name: page.h1, path: `/reponses/${page.slug}` },
        ]),
      ])}
    >
      <AnswerBody sections={page.sections} />
      {page.audit && (
        <section>
          <h2>Si tu veux qu&apos;on regarde ensemble</h2>
          <p>On prend 30 minutes en visio, sans frais. Tu me racontes où t&apos;en es, et si je ne peux pas t&apos;aider, je te le dis.</p>
          <Link href="/s/app/audit" className="ep-btn-primary gd-go">Réserver l&apos;audit</Link>
        </section>
      )}
      {page.theme === "salle" && !page.audit && (
        <section>
          <h2>Une première séance, faite par l&apos;appli</h2>
          <FirstSession sample={sampleSessions()} />
          <Link href="/auth/client" className="ep-btn-primary gd-go">Régler la mienne</Link>
        </section>
      )}
      <WrittenBy />
      <section>
        <h2>À lire ensuite</h2>
        <AnswerLinks pages={next} />
      </section>
    </PublicPage>
  );
}
