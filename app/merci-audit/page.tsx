import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase-admin";
import { matchBooking } from "@/lib/audit-prep";
import { syncCalendly } from "@/lib/staff-automation";
import { INSTAGRAM_URL, YOUTUBE_URL } from "@/lib/brand-links";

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
    <main className="min-h-screen px-4 py-10" style={{ background: "var(--ep-bg, #0D0000)", color: "var(--ep-ink)" }}>
      <div className="max-w-xl mx-auto flex flex-col gap-6">
        <header className="flex flex-col gap-2">
          <p className="text-[11px] font-black uppercase tracking-widest opacity-50">EP Coaching</p>
          <h1 className="text-2xl font-black">{first ? `C'est réservé, ${first}` : "C'est réservé"}</h1>
          <p className="text-[14px] opacity-85">Ton Audit Stratégique est calé. Tu reçois la confirmation par mail.</p>
        </header>
        <section className="ep-card flex flex-col gap-2" style={{ padding: 16 }}>
          <h2 className="text-[13px] font-black uppercase tracking-wide">Maintenant, deux choses</h2>
          <ol className="flex flex-col gap-2 text-[14px] list-decimal pl-5">
            <li>Dans quelques minutes, tu reçois le lien de ta page « Ton audit ». Remplis-la en 2 minutes : on ira direct à ce qui compte pour toi.</li>
            <li>Si tu as moins de 18 ans, préviens un de tes parents : il est le bienvenu pendant l&apos;appel.</li>
          </ol>
        </section>
        <section className="ep-card flex flex-col gap-2" style={{ padding: 16 }}>
          <h2 className="text-[13px] font-black uppercase tracking-wide">Pendant l&apos;appel</h2>
          <p className="text-[14px] opacity-85">On regarde où tu en es, ce qui te bloque et ce qui marcherait pour toi. Si je peux t&apos;aider, je t&apos;explique comment. Sinon, je te le dis aussi, et tu repars avec des pistes.</p>
        </section>
        <section className="ep-card flex flex-col gap-2" style={{ padding: 16 }}>
          <h2 className="text-[13px] font-black uppercase tracking-wide">En attendant l&apos;appel</h2>
          <p className="text-[14px] opacity-85">Regarde comment j&apos;explique les choses : tu sauras à qui tu parles avant même qu&apos;on commence.</p>
          <div className="flex flex-wrap gap-3 text-[14px] font-bold">
            <a href={YOUTUBE_URL} target="_blank" rel="noopener noreferrer" className="underline" style={{ color: "var(--ep-accent)" }}>Mes vidéos YouTube</a>
            <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className="underline" style={{ color: "var(--ep-accent)" }}>Mon Instagram</a>
          </div>
        </section>
      </div>
    </main>
  );
}
