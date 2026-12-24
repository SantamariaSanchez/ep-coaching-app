import { getT } from "@/lib/i18n-server";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { getUser, getProfile, isSubscribed, isClientCapable } from "@/utils/auth";
import { getAvailableSlotsForCoach } from "@/utils/live-events";
import { LIVE_TYPE_LABELS, LIVE_TYPE_INFO, isLiveType } from "@/lib/live-types";
import BookSlot from "@/components/client/BookSlot";
import FlashRequest from "@/components/client/FlashRequest";
import BackButton from "@/components/ui/BackButton";

export default async function LiveTypePage({ params }: { params: Promise<{ type: string }> }) {
  const t = await getT();
  const { type } = await params;
  if (!isLiveType(type)) notFound();
  const user = await getUser();
  if (!user) redirect("/");
  const profile = await getProfile(user.id);
  if (!isClientCapable(profile)) redirect("/dashboard/coach");
  if (profile?.role !== "coach" && !isSubscribed(profile)) redirect("/dashboard/client/abonnement");

  const coachId = profile?.coach_id ?? null;
  const { line, bookingMode } = LIVE_TYPE_INFO[type];
  // Le coach programme ce format : il est déjà dans sa liste.
  if (bookingMode === "coach-scheduled") redirect("/dashboard/client/live");
  const slots = bookingMode !== "flash-request" && coachId ? await getAvailableSlotsForCoach(coachId) : [];

  return (
    <div className="page-transition ep-page-medium" style={{ padding: "16px 16px 96px" }}>
      <BackButton fallbackHref="/dashboard/client/live" />
      <h1 className="ep-sheet-title" style={{ margin: "10px 0 0" }}>{t(LIVE_TYPE_LABELS[type])}</h1>
      <p className="ep-sheet-sub" style={{ marginBottom: 22 }}>{t(line)}</p>
      {bookingMode === "flash-request" ? <FlashRequest />
        : coachId && slots.length > 0 ? <BookSlot coachId={coachId} slots={slots} weekly={bookingMode === "recurring-self-service"} />
        : <div className="ep-empty"><p>{t("Aucun créneau libre en ce moment.")}</p>{coachId && <Link href="/dashboard/client/messages" className="ep-btn-primary">{t("Écrire à ton coach")}</Link>}</div>}
    </div>
  );
}
