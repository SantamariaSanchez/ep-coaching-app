import { ANSWER_PAGES, answerPage } from "@/lib/answer-pages";
import { shareImage } from "@/lib/share-image";

export const dynamicParams = false;

export function generateStaticParams() {
  return ANSWER_PAGES.map(({ slug }) => ({ slug }));
}

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const page = answerPage((await params).slug);
  if (!page) return new Response(null, { status: 404 });
  return shareImage(page.h1.replace(/ ([?!:])/g, " $1"));
}
