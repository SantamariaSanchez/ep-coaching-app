import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase-admin";
import { AUDIT_FAQ, AUDIT_STEPS_TEXT, COACHING_INCLUDES, COACHING_STAGES, isPrepToken } from "@/lib/audit-prep";
import { parisWhen } from "@/lib/sequences";
import { DEFAULT_BOOKING_URL } from "@/lib/coach-booking";
import SatinPage, { Asks } from "@/components/public/SatinPage";
import WatchFirst from "@/components/public/WatchFirst";
import PrepForm from "./PrepForm";

export const metadata: Metadata = { title: "Ton audit", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Page « Ton audit » : envoyée dans les rappels dès la réservation. Lien privé
// par rendez-vous, aucune connexion demandée.
export default async function AuditPrepPage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ nouveau?: string }> }) {
  const { token } = await params;
  const justBooked = (await searchParams).nouveau === "1";
  if (!isPrepToken(token)) notFound();
  const { data } = await createAdminClient()
    .from("prospect_bookings")
    .select("starts_at, name, status, join_url, prep_answers")
    .eq("prep_token", token)
    .maybeSingle();
  if (!data) notFound();
  const b = data as { starts_at: string; name: string | null; status: string; join_url: string | null; prep_answers: Record<string, string> | null };
  const first = (b.name ?? "").trim().split(/\s+/)[0];

  const title = first ? `${first}, ton audit` : "Ton audit";

  if (b.status !== "active") {
    return (
      <SatinPage title={title} line="Ce rendez-vous a été annulé.">
        <p className="gd-note">Tu peux en reprendre un quand tu veux, 30 minutes et sans frais.</p>
        <a href={DEFAULT_BOOKING_URL} className="ep-btn-primary">Choisir un autre jour</a>
      </SatinPage>
    );
  }

  return (
    <SatinPage title={title} line={<>{justBooked && "C'est réservé. "}On se parle {parisWhen(b.starts_at)}, 30 minutes en visio.</>}>
      <PrepForm token={token} initial={b.prep_answers ?? {}} />

      <section className="gd-text gd-sec">
        <h2>Pendant l&apos;appel</h2>
        <ol>{AUDIT_STEPS_TEXT.map((s) => <li key={s}>{s}</li>)}</ol>
        {b.join_url && <a href={b.join_url} className="ep-btn-primary">Ouvrir l&apos;appel</a>}
      </section>

      <section className="gd-sec">
        <h2>Tu te demandes sûrement</h2>
        <Asks items={AUDIT_FAQ} />
      </section>

      <section className="gd-text gd-sec">
        <h2>Si on continue ensemble</h2>
        <ul>{COACHING_INCLUDES.map((x) => <li key={x}>{x}</li>)}</ul>
      </section>

      <section className="gd-text gd-sec">
        <h2>Pendant 6 mois</h2>
        <ol>{COACHING_STAGES.map((s) => <li key={s.when}><strong>{s.when}.</strong> {s.what}</li>)}</ol>
        <p>On en parle à la fin de l&apos;appel, si tu en as envie.</p>
      </section>

      <WatchFirst />
    </SatinPage>
  );
}
