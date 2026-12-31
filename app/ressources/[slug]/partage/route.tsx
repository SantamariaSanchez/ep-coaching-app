import { getLeadMagnet } from "@/lib/lead-magnets";
import { verifyInvite } from "@/lib/guide-access";
import { shareImage } from "@/lib/share-image";

export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  // Le titre d'un guide ne se voit qu'avec le lien envoyé en DM.
  if (!verifyInvite(slug, new URL(req.url).searchParams.get("lien"))) return new Response(null, { status: 404 });
  const magnet = await getLeadMagnet(slug);
  if (!magnet) return new Response(null, { status: 404 });
  // « Sujet : la promesse » ou « Sujet (la promesse) » : le sujet en grand, la suite en petit.
  const parts = magnet.title.match(/^(.+?)(?: : (.+)| \((.+)\))?$/);
  return shareImage(parts?.[1] ?? magnet.title, parts?.[2] ?? parts?.[3] ?? "");
}
