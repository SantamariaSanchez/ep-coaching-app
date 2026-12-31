import type { Metadata } from "next";
import { shareCard } from "@/lib/share-card";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import SatinPage, { Asks } from "@/components/public/SatinPage";
import { BRAND_SOCIALS } from "@/lib/brand-links";

const TITLE = "Assistance EP Coaching : nous écrire, facturation, tes données";
const DESCRIPTION = "Une question sur l'appli EP Coaching, ton abonnement ou tes données ? Comment nous écrire et ce qu'on peut faire pour toi.";
const MAIL = "peccoux.manu@gmail.com";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/support" },
  ...shareCard({ url: "/support", title: TITLE, description: DESCRIPTION }),
};

// Pas un document contractuel : on tutoie, et on n'affiche pas les mentions
// légales de l'éditeur.
const QUESTIONS = [
  { q: "Un prélèvement, une facture, une résiliation", a: "Les paiements passent par Stripe. Écris-moi avec l'email de ton compte, je retrouve ton abonnement tout de suite." },
  { q: "Supprimer mon compte", a: "Dans l'appli, ouvre ton profil puis Paramètres. Tu peux le faire toi-même, à tout moment." },
  { q: "Récupérer ou corriger mes données", a: "Écris-moi ce que tu veux voir, corriger ou récupérer. La politique de confidentialité dit exactement ce que je garde et pourquoi." },
];

export default function SupportPage() {
  return (
    <SatinPage back title="Écris-moi" line="C'est moi qui lis et qui réponds, sous 48 heures ouvrées.">
      <a href={`mailto:${MAIL}`} className="ep-btn-primary">Envoyer un email</a>
      <p className="gd-under">{MAIL}</p>
      <nav className="gd-links" aria-label="Autres façons de m'écrire">
        <a href={BRAND_SOCIALS.whatsapp.url} target="_blank" rel="noopener noreferrer"><span>WhatsApp</span><ChevronRight size={18} aria-hidden /></a>
        <Link href="/legal/confidentialite"><span>Politique de confidentialité</span><ChevronRight size={18} aria-hidden /></Link>
      </nav>
      <section className="gd-sec">
        <h2>Le plus souvent</h2>
        <Asks items={QUESTIONS} />
      </section>
    </SatinPage>
  );
}
