"use client";

import Select from "@/components/ui/Select";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Copy, Send, Trash2, UserRound } from "lucide-react";
import Sheet from "@/components/ui/Sheet";
import { useHoldMenu } from "@/components/ui/useHoldMenu";
import { addStaffInvite, revokeStaffInvite, setStaffMemberStatus, sendStaffInviteEmail } from "@/app/dashboard/coach/admin/organisation/actions";
import { safeAction } from "@/lib/safe-action";

export interface StaffAccessRole {
  key: string;
  title: string;
  poleName: string;
  poleColor: string;
  url: string;
}

export interface StaffAccessInvite {
  id: string;
  role_key: string;
  email: string;
  used_at: string | null;
  application_id: string | null;
}

export interface StaffAccessMember {
  user_id: string;
  role_key: string;
  full_name: string;
  email: string;
  status: "actif" | "suspendu" | "termine";
  contract_signed_at: string | null;
  contract_version: string | null;
}

const STATUS_LABEL = { actif: "Actif", suspendu: "Suspendu", termine: "Terminé" } as const;

/** Les accès de l'équipe : une ligne par poste, le détail s'ouvre, l'appui long copie le lien. */
export default function StaffAccessSection({ roles, invites, members, contractVersion, unavailable }: {
  roles: StaffAccessRole[];
  invites: StaffAccessInvite[];
  members: StaffAccessMember[];
  contractVersion: string;
  unavailable: boolean;
}) {
  const t = useT();
  const toast = useToast();
  const [openKey, setOpenKey] = useState<string | null>(null);
  const open = roles.find((r) => r.key === openKey);

  async function copy(role: StaffAccessRole) {
    try {
      await navigator.clipboard.writeText(role.url);
      toast(t("Lien copié"));
    } catch {
      toast(t("Copie impossible ici. Garde le doigt sur le texte pour le sélectionner."), { error: true });
    }
  }

  const [hold, holdMenu] = useHoldMenu<StaffAccessRole>((r) => ({
    title: r.title,
    actions: [
      { label: "Copier le lien", icon: Copy, run: () => void copy(r) },
      { label: "Ouvrir", icon: UserRound, run: () => setOpenKey(r.key) },
    ],
  }));

  return (
    <section style={{ marginBottom: 24 }}>
      {holdMenu}
      <p className="ep-group-label max-md:px-0!">{t("Accès de l'équipe")}</p>
      {unavailable ? (
        <p className="ep-group-empty">{t("Pas encore disponible.")}</p>
      ) : (
        <div className="ep-group">
          {roles.map((r) => {
            const active = members.filter((m) => m.role_key === r.key && m.status === "actif").length;
            const waiting = invites.filter((i) => i.role_key === r.key && !i.used_at).length;
            return (
              <button key={r.key} type="button" className="ep-group-row" {...hold(r)} onClick={() => setOpenKey(r.key)}>
                <span className="ep-group-text"><strong>{r.title}</strong></span>
                {(active > 0 || waiting > 0) && (
                  <span className="ep-group-side">{active > 0 ? `${active} ${t(active > 1 ? "actifs" : "actif")}` : `${waiting} ${t("en attente")}`}</span>
                )}
              </button>
            );
          })}
        </div>
      )}
      {open && (
        <RoleSheet
          key={open.key}
          role={open}
          invites={invites.filter((i) => i.role_key === open.key && !i.used_at)}
          members={members.filter((m) => m.role_key === open.key)}
          contractVersion={contractVersion}
          onCopy={() => void copy(open)}
          onClose={() => setOpenKey(null)}
        />
      )}
    </section>
  );
}

function RoleSheet({ role, invites, members, contractVersion, onCopy, onClose }: {
  role: StaffAccessRole;
  invites: StaffAccessInvite[];
  members: StaffAccessMember[];
  contractVersion: string;
  onCopy: () => void;
  onClose: () => void;
}) {
  const t = useT();
  const router = useRouter();
  const toast = useToast();
  const [email, setEmail] = useState("");
  const [sentIds, setSentIds] = useState<string[]>([]);
  const [pending, startTransition] = useTransition();

  function run(fn: () => Promise<{ error?: string }>, after?: () => void) {
    startTransition(async () => {
      const r = await safeAction(fn);
      if (r.error) { toast(t(r.error), { error: true }); return; }
      after?.();
      router.refresh();
    });
  }

  function send(i: StaffAccessInvite) {
    run(() => sendStaffInviteEmail(i.id), () => { setSentIds((ids) => [...ids, i.id]); toast(t("Lien envoyé")); });
  }

  // Retirer une autorisation se rattrape : « Annuler » la remet.
  function remove(i: StaffAccessInvite) {
    run(() => revokeStaffInvite(i.id), () => toast(t("Accès retiré"), { actionLabel: t("Annuler"), onAction: () => run(() => addStaffInvite(role.key, i.email)) }));
  }

  const [hold, holdMenu] = useHoldMenu<StaffAccessInvite>((i) => ({
    title: i.email,
    actions: [
      !sentIds.includes(i.id) && { label: "Envoyer le lien", icon: Send, run: () => send(i) },
      { label: "Retirer", icon: Trash2, danger: true, run: () => remove(i) },
    ],
  }));

  return (
    <Sheet label={role.title} onClose={onClose} footer={<button type="button" className="ep-btn-secondary w-full" onClick={onCopy}><Copy size={18} aria-hidden />{t("Copier le lien")}</button>}>
      {holdMenu}
      <h2 className="ep-sheet-title" style={{ paddingRight: 52 }}>{role.title}</h2>
      {(members.length > 0 || invites.length > 0) && (
        <div className="ep-group" data-inset style={{ marginTop: 18 }}>
          {members.map((m) => {
            const signed = !!m.contract_signed_at && m.contract_version === contractVersion;
            return (
              <div key={m.user_id} className="ep-group-row">
                <span className="ep-group-text">
                  <strong>{m.full_name}</strong>
                  <small>{signed ? t("Contrat signé") : m.contract_signed_at ? t("Nouvelle version à signer") : t("Contrat pas encore signé")}</small>
                </span>
                <Select
                  aria-label={`${t("Accès de")} ${m.full_name}`}
                  value={m.status}
                  disabled={pending}
                  onChange={(e) => { const status = e.target.value as StaffAccessMember["status"]; run(() => setStaffMemberStatus(m.user_id, status)); }}
                >
                  {(Object.keys(STATUS_LABEL) as (keyof typeof STATUS_LABEL)[]).map((s) => <option key={s} value={s}>{t(STATUS_LABEL[s])}</option>)}
                </Select>
              </div>
            );
          })}
          {invites.map((i) => (
            <button key={i.id} type="button" className="ep-group-row" disabled={pending} {...hold(i)} onClick={() => { if (!sentIds.includes(i.id)) send(i); }}>
              <span className="ep-group-text"><strong>{i.email}</strong></span>
              <span className="ep-group-side">{sentIds.includes(i.id) ? t("Lien envoyé") : t("Envoyer le lien")}</span>
            </button>
          ))}
        </div>
      )}
      <form
        className="ep-form"
        style={{ marginTop: 18 }}
        onSubmit={(e) => { e.preventDefault(); run(() => addStaffInvite(role.key, email), () => setEmail("")); }}
      >
        <label className="ep-field"><span>{t("Email de la recrue")}</span><input className="ep-input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="off" required /></label>
        {email.trim() && <button type="submit" className="ep-btn-primary w-full" disabled={pending}>{t("Autoriser")}</button>}
      </form>
      {!members.some((m) => m.contract_signed_at) && <p className="ep-group-empty" style={{ paddingInline: 0, fontSize: 14 }}>{t("Avant la première signature, fais relire le contrat par un avocat.")}</p>}
    </Sheet>
  );
}
