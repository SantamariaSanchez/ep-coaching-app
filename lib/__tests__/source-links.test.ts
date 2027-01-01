import test from "node:test";
import assert from "node:assert/strict";
import { auditPrefilled, auditRedirect, groupTrackedClicks, isAuditLink, sourceRedirect, trackedAuditUrl, trackedClickPath, withoutPublishingClicks } from "../source-links";
import { shouldTrack } from "../visit-tracking";

test("lien de bio : page publique + source", () => {
  assert.equal(sourceRedirect("instagram"), "/?src=instagram");
  assert.equal(sourceRedirect("IG", ["ressources"]), "/ressources?src=instagram");
  assert.equal(sourceRedirect("mail", ["auth", "client"]), "/auth/client?src=brevo");
  assert.equal(sourceRedirect("yt", ["ressources", "guide-macros"]), "/ressources/guide-macros?src=youtube");
});

test("celle qui découvre voit l'appli avant le formulaire, le clic reste compté au même endroit", () => {
  for (const net of ["linkedin", "youtube", "instagram", "tiktok", "threads"]) assert.equal(sourceRedirect(net, ["auth", "client"]), `/?src=${net}`);
  assert.equal(sourceRedirect("mail", ["auth", "client"]), "/auth/client?src=brevo");
  assert.equal(sourceRedirect("ami", ["auth", "client"]), "/auth/client?src=ami");
  assert.equal(trackedClickPath(["auth", "client"]), "/s/auth/client");
});

test("jamais vers un autre site ni l'espace connecté", () => {
  assert.equal(sourceRedirect("instagram", ["%2F%2Fevil.com"]), "/?src=instagram");
  assert.equal(sourceRedirect("instagram", ["dashboard", "coach"]), "/?src=instagram");
  assert.equal(sourceRedirect("inconnu"), null);
});

test("lien de bio vers l'audit : Calendly avec la source", () => {
  assert.equal(isAuditLink(["audit"]), true);
  assert.equal(isAuditLink(["Audit"]), true);
  assert.equal(isAuditLink(["audit", "x"]), false);
  assert.equal(isAuditLink([]), false);
  assert.equal(auditRedirect("ig"), "https://calendly.com/peccoux-manu/audit-strategique?utm_source=instagram&utm_medium=bio");
  assert.equal(auditRedirect("inconnu"), null);
});

test("site vitrine : clic d'audit compté, origine « site » gardée dans Calendly", () => {
  assert.equal(auditRedirect("site"), "https://calendly.com/peccoux-manu/audit-strategique?utm_source=site&utm_medium=site");
});

test("accueil de l'appli : clic d'audit compté, origine « app » gardée dans Calendly", () => {
  assert.equal(auditRedirect("app"), "https://calendly.com/peccoux-manu/audit-strategique?utm_source=app&utm_medium=app");
  assert.equal(auditRedirect("instagram"), "https://calendly.com/peccoux-manu/audit-strategique?utm_source=instagram&utm_medium=bio");
});

test("lien d'audit absolu suivi, source inconnue ramenée à « site »", () => {
  assert.equal(trackedAuditUrl("mail"), "https://ep-coaching.vercel.app/s/mail/audit");
  assert.equal(trackedAuditUrl("youtube"), "https://ep-coaching.vercel.app/s/youtube/audit");
  assert.equal(trackedAuditUrl("inconnu"), "https://ep-coaching.vercel.app/s/site/audit");
});

test("un mail garde le canal « email » dans Calendly", () => {
  assert.equal(auditRedirect("mail"), "https://calendly.com/peccoux-manu/audit-strategique?utm_source=brevo&utm_medium=email");
});

test("clic d'un lien suivi : chemin rangé sous /s, jamais compté comme une visite", () => {
  assert.equal(trackedClickPath(["ressources", "guide-macros"]), "/s/ressources/guide-macros");
  assert.equal(trackedClickPath([]), "/s/accueil");
  assert.equal(trackedClickPath(["dashboard"]), "/s/accueil");
  assert.equal(trackedClickPath(["auth", "client"]), "/s/auth/client");
  assert.equal(shouldTrack(trackedClickPath(["ressources", "guide-macros"])), false);
  assert.ok(trackedClickPath(["a".repeat(80), "b".repeat(80), "c".repeat(80)]).length <= 200);
});

test("clics groupés par réseau et page, les plus cliqués d'abord", () => {
  const g = groupTrackedClicks([
    { path: "/s/ressources/a", utm_source: "linkedin" },
    { path: "/s/ressources/b", utm_source: "linkedin" },
    { path: "/s/ressources/b", utm_source: "linkedin" },
    { path: "/s/ressources/b", utm_source: null },
  ]);
  assert.deepEqual(g[0], { source: "linkedin", path: "ressources/b", clicks: 2 });
  assert.equal(g.length, 3);
});

test("audit depuis l'inscription : Calendly reçoit le nom et l'email, plus l'ancien formulaire", () => {
  const u = new URL(auditPrefilled("  Léa  Martin ", " lea@ex.fr "));
  assert.equal(u.hostname, "calendly.com");
  assert.equal(u.searchParams.get("name"), "Léa Martin");
  assert.equal(u.searchParams.get("email"), "lea@ex.fr");
  assert.equal(u.searchParams.get("utm_source"), "app");
  assert.equal(new URL(auditPrefilled("", "")).searchParams.has("name"), false);
});

test("un clic LinkedIn dans les 5 minutes autour d'une publication n'est pas un lecteur", () => {
  const published = ["2027-01-01T10:28:06Z"];
  const rows = [
    { path: "/s/reponses/a", utm_source: "linkedin", created_at: "2027-01-01T10:28:55Z" },
    { path: "/s/reponses/a", utm_source: "linkedin", created_at: "2027-01-01T10:25:00Z" },
    { path: "/s/reponses/a", utm_source: "linkedin", created_at: "2027-01-01T11:40:00Z" },
    { path: "/s/accueil", utm_source: "instagram", created_at: "2027-01-01T10:28:10Z" },
  ];
  assert.deepEqual(withoutPublishingClicks(rows, published).map((r) => r.created_at), ["2027-01-01T11:40:00Z", "2027-01-01T10:28:10Z"]);
  assert.equal(withoutPublishingClicks(rows, []).length, 4);
});
