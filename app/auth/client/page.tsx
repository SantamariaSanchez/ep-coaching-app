import ClientAuth from "./ClientAuth";

// `?mode=login` (liens de connexion du site et des emails) est lu ici, sur le
// serveur : la bonne page s'affiche tout de suite, sans changer sous les yeux.
export default async function ClientAuthPage({ searchParams }: { searchParams: Promise<{ mode?: string }> }) {
  return <ClientAuth login={(await searchParams).mode === "login"} />;
}
