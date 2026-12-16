import test from "node:test";
import assert from "node:assert/strict";
import { auditRedirect, isAuditLink, sourceRedirect, trackedAuditUrl } from "../source-links";

test("lien de bio : page publique + source", () => {
  assert.equal(sourceRedirect("instagram"), "/?src=instagram");
  assert.equal(sourceRedirect("IG", ["ressources"]), "/ressources?src=instagram");
  assert.equal(sourceRedirect("mail", ["auth", "client"]), "/auth/client?src=brevo");
  assert.equal(sourceRedirect("yt", ["ressources", "guide-macros"]), "/ressources/guide-macros?src=youtube");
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
