import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_BOOKING_URL, cleanBookingUrl, resolveBooking } from "../coach-booking";

test("lien d'appel : https seulement", () => {
  assert.equal(cleanBookingUrl(" https://calendly.com/lea/appel "), "https://calendly.com/lea/appel");
  assert.equal(cleanBookingUrl("http://calendly.com/lea"), null);
  assert.equal(cleanBookingUrl("javascript:alert(1)"), null);
  assert.equal(cleanBookingUrl("https://"), null);
  assert.equal(cleanBookingUrl(42), null);
});

test("cliente d'un coach avec son lien : le lien du coach", () => {
  const r = resolveBooking({ booking_url: "https://calendly.com/lea/appel", full_name: "Léa Martin" });
  assert.deepEqual(r, { url: "https://calendly.com/lea/appel", withWho: "Léa" });
});

test("coach sans lien, coach IA ou pas de coach : préqualification EP Coaching", () => {
  assert.equal(resolveBooking({ full_name: "Léa Martin" }).url, DEFAULT_BOOKING_URL);
  assert.equal(resolveBooking({ booking_url: "https://x.io/a", is_ai_coach: true }).url, DEFAULT_BOOKING_URL);
  assert.equal(resolveBooking(null).withWho, "l'équipe EP Coaching");
});

test("coach fondateur sans lien : son prénom avec le lien par défaut", () => {
  assert.deepEqual(resolveBooking({ full_name: "Emmanuel S", is_platform_owner: true }), { url: DEFAULT_BOOKING_URL, withWho: "Emmanuel" });
});
