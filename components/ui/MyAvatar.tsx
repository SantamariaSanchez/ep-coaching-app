"use client";

import { createContext, Suspense, use, useContext, useState } from "react";
import Link from "next/link";
import { useT } from "@/components/i18n/I18nProvider";

// Ma photo en tête d'écran, qui ouvre mon profil. Le lien signé vient du
// layout sans jamais bloquer la page : les initiales s'affichent d'abord.

type Me = { name: string | null; photo: Promise<string | null>; base: string };
const MeContext = createContext<Me | null>(null);

export function MeProvider({ children, ...me }: Me & { children: React.ReactNode }) {
  return <MeContext.Provider value={me}>{children}</MeContext.Provider>;
}

function Photo({ photo, initials }: { photo: Promise<string | null>; initials: string }) {
  const url = use(photo);
  const [broken, setBroken] = useState(false);
  if (!url || broken) return <>{initials}</>;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt="" onError={() => setBroken(true)} />;
}

export default function MyAvatar({ className = "" }: { className?: string }) {
  const t = useT();
  const me = useContext(MeContext);
  if (!me) return null;
  const initials = (me.name ?? "").split(/\s+/).filter(Boolean).map((w) => w[0]).slice(0, 2).join("").toUpperCase() || "EP";
  return (
    <Link prefetch={false} href={`${me.base}/profile`} aria-label={t("Mon profil")} className={`ep-avatar ep-me ${className}`}>
      <Suspense fallback={initials}><Photo photo={me.photo} initials={initials} /></Suspense>
    </Link>
  );
}
