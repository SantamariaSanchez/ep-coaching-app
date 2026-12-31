import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase-admin";
import { AUDIT_STEPS_TEXT, matchBooking } from "@/lib/audit-prep";
import { syncCalendly } from "@/lib/staff-automation";
import SatinPage from "@/components/public/SatinPage";
import WatchFirst from "@/components/public/WatchFirst";

export const metadata: Metadata = { title: "C'est réservé", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

type Row = { email: string | null; starts_at: string; status: string; prep_token: string };

async function findBooking(email: string, start: string): Promise<Row | null> {
  const { data } = await createAdminClient()
    .from("prospect_bookings")
    .select("email, starts_at, status, prep_token")
    .eq("email", email.trim().toLowerCase())
    .eq("status", "active");
  return matchBooking((data ?? []) as Row[], email, start);
}

// Page de remerciement après la réservation de l'Audit Stratégique
// (transcripts « $100M Sales Team », Audit Live 100k→300k : entre la
// réservation et l'appel, la prospecte doit savoir quoi faire tout de suite).
// Calendly redirige ici avec ?invitee_email=…&event_start_time=… : on
// l'envoie directement sur SA page de préparation. Les réservations arrivent
// par une synchro toutes les 5 minutes : si la sienne n'est pas encore là, on
// relance la synchro une fois.
export default async function MerciAuditPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const one = (k: string) => (Array.isArray(sp[k]) ? sp[k]?.[0] : sp[k]) as string | undefined;
  const email = one("invitee_email");
  const start = one("event_start_time");
  const first = (one("invitee_first_name") ?? one("invitee_full_name") ?? "").trim().split(/\s+/)[0];

  if (email && start) {
    let b = await findBooking(email, start).catch(() => null);
    if (!b) {
      await syncCalendly().catch(() => null);
      b = await findBooking(email, start).catch(() => null);
    }
    if (b) redirect(`/audit/${b.prep_token}?nouveau=1`);
  }

  return (
    <SatinPage title={first ? `C'est réservé, ${first}` : "C'est réservé"} line="Tu reçois la confirmation par mail.">
      <section className="gd-text">
        <h2>Maintenant</h2>
        <p>Dans quelques minutes, tu reçois le lien de ta page « Ton audit ». Réponds aux questions que tu veux, on ira direct à ce qui compte pour toi.</p>
        <h2>Pendant l&apos;appel</h2>
        <ol>{AUDIT_STEPS_TEXT.map((s) => <li key={s}>{s}</li>)}</ol>
      </section>
      <WatchFirst />
    </SatinPage>
  );
}
