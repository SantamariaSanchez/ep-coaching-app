import type { Metadata } from "next";
import { shareCard } from "@/lib/share-card";
import { sampleSessions } from "@/lib/first-session";
import ClientAuth from "./ClientAuth";

const TITLE = "Crée ton compte EP Coaching";
const DESCRIPTION = "Ton programme, tes repas et tes progrès dans une seule appli, faits pour ton objectif et ta semaine. 60 jours gratuits, sans carte bancaire.";

export const metadata: Metadata = { title: TITLE, description: DESCRIPTION, ...shareCard({ url: "/auth/client", title: TITLE, description: DESCRIPTION }) };

// `?mode=login` (liens de connexion du site et des emails) est lu ici, sur le
// serveur : la bonne page s'affiche tout de suite, sans changer sous les yeux.
export default async function ClientAuthPage({ searchParams }: { searchParams: Promise<{ mode?: string }> }) {
  return <ClientAuth login={(await searchParams).mode === "login"} sample={sampleSessions()} />;
}
