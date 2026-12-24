"use client";

import Select from "@/components/ui/Select";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Copy, Check, ChevronDown, Link2, UserPlus, X, KeyRound, Send } from "lucide-react";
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

function CopyLink({ url }: { url: string }) {
  const t = useT();
  const toast = useToast();
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(url);
          setCopied(true);
          setTimeout(() => setCopied(false), 1800);
        } catch {
          toast(t("Copie impossible ici. Garde le doigt sur le texte pour le sélectionner."), { error: true });
        }
      }}
      className="flex-shrink-0 inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest px-2.5 py-1.5 rounded-lg border border-(--ep-accent)/35 text-(--ep-ink) hover:bg-(--ep-accent)/10"
    >
      {copied ? <Check size={12} className="text-(--ep-ok)" /> : <Copy size={12} />}
      {copied ? t("Copié") : t("Copier le lien")}
    </button>
  );
}

function RoleRow({
  role,
  invites,
  members,
  contractVersion,
}: {
  role: StaffAccessRole;
  invites: StaffAccessInvite[];
  members: StaffAccessMember[];
  contractVersion: string;
}) {
  const t = useT();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sentIds, setSentIds] = useState<string[]>([]);
  const [pending, startTransition] = useTransition();
  const pendingInvites = invites.filter((i) => !i.used_at);
  const active = members.filter((m) => m.status === "actif").length;

  function run(fn: () => Promise<{ error?: string }>, after?: () => void) {
    setError(null);
    startTransition(async () => {
      const r = await safeAction(() => fn());
      if (r.error) setError(r.error);
      else {
        after?.();
        router.refresh();
      }
    });
  }

  return (
    <div className="bg-(--ep-s1) border border-(--ep-line)/20 rounded-xl p-3.5">
      <div className="flex items-center gap-2.5 flex-wrap">
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex-1 min-w-[180px] text-left flex items-center gap-2">
          <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: role.poleColor }} />
          <span className="text-[13px] font-semibold text-(--ep-strong)">{role.title}</span>
          <span className="text-[11px] text-(--ep-muted)">
            {active}{" "}{t("actif")}{active > 1 ? "s" : ""}
            {pendingInvites.length > 0 && ` · ${pendingInvites.length} en attente`}
          </span>
          <ChevronDown size={13} className={`text-(--ep-muted) transition-transform ${open ? "rotate-180" : ""}`} />
        </button>
        <CopyLink url={role.url} />
      </div>
      <p className="text-[11px] text-(--ep-muted) mt-1.5 break-all flex items-center gap-1">
        <Link2 size={10} /> {role.url}
      </p>

      {open && (
        <div className="mt-3 pt-3 border-t border-dashed border-(--ep-line)/20 space-y-3">
          {members.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted)">{t("Accès créés")}</p>
              {members.map((m) => {
                const signed = !!m.contract_signed_at && m.contract_version === contractVersion;
                return (
                  <div key={m.user_id} className="flex items-center gap-2 flex-wrap text-[11.5px]">
                    <span className="font-semibold text-(--ep-strong)">{m.full_name}</span>
                    <span className="text-(--ep-muted)">{m.email}</span>
                    <span className={signed ? "text-(--ep-ok)" : "text-(--ep-yellow)"}>
                      {signed
                        ? `Contrat signé le ${new Date(m.contract_signed_at!).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}`
                        : m.contract_signed_at
                          ? t("Nouvelle version à signer")
                          : t("Contrat pas encore signé")}
                    </span>
                    <Select
                      aria-label={`Statut de l'accès de ${m.full_name}`}
                      value={m.status}
                      disabled={pending}
                      onChange={(e) => run(() => setStaffMemberStatus(m.user_id, e.target.value as StaffAccessMember["status"]))}
                      className="ml-auto bg-(--ep-shade)/30 border border-(--ep-line)/30 rounded-lg px-2 py-1 text-[11px] text-(--ep-strong)"
                    >
                      {(Object.keys(STATUS_LABEL) as (keyof typeof STATUS_LABEL)[]).map((s) => (
                        <option key={s} value={s}>{STATUS_LABEL[s]}</option>
                      ))}
                    </Select>
                  </div>
                );
              })}
            </div>
          )}

          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted)">{t("Emails autorisés, accès pas encore créé")}</p>
            {pendingInvites.length === 0 ? (
              <p className="text-[11.5px] text-(--ep-muted)">
                {t("Aucun. Une candidature passée en \"Acceptée\" ajoute son email ici automatiquement.")}
              </p>
            ) : (
              pendingInvites.map((i) => (
                <div key={i.id} className="flex items-center gap-2 text-[11.5px]">
                  <span className="text-(--ep-strong)">{i.email}</span>
                  {i.application_id && <span className="text-[11px] text-(--ep-muted)">{t("(candidature acceptée)")}</span>}
                  <button
                    type="button"
                    onClick={() =>
                      startTransition(async () => {
                        setError(null);
                        const r = await safeAction(() => sendStaffInviteEmail(i.id));
                        if (r.error) setError(r.error);
                        else setSentIds((ids) => [...ids, i.id]);
                      })
                    }
                    disabled={pending || sentIds.includes(i.id)}
                    className="ml-auto inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-widest text-(--ep-accent) disabled:text-(--ep-ok)"
                  >
                    {sentIds.includes(i.id) ? <Check size={11} /> : <Send size={11} />}
                    {sentIds.includes(i.id) ? t("Lien envoyé") : t("Envoyer le lien")}
                  </button>
                  <button
                    type="button"
                    onClick={() => run(() => revokeStaffInvite(i.id))}
                    disabled={pending}
                    aria-label={`Retirer l'autorisation de ${i.email}`}
                    className="text-(--ep-muted) hover:text-(--ep-bad)"
                  >
                    <X size={13} />
                  </button>
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              run(() => addStaffInvite(role.key, email), () => setEmail(""));
            }}
            className="flex gap-2"
          >
            <input
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              type="email"
              placeholder={t("email@de-la-recrue.com")}
              aria-label={`Autoriser un email pour ${role.title}`}
              className="flex-1 bg-(--ep-shade)/30 border border-(--ep-line)/30 rounded-lg px-3 py-2 text-xs text-(--ep-strong) placeholder-(--ep-ink)/25 focus:outline-none focus:border-(--ep-accent)/50"
            />
            <button type="submit" disabled={pending || !email.trim()} className="inline-flex items-center gap-1.5 bg-(--ep-accent) hover:bg-(--ep-accent-2) text-(--ep-on-accent) text-[11px] font-semibold uppercase tracking-widest px-3 rounded-lg disabled:opacity-50">
              <UserPlus size={12} />{" "}{t("Autoriser")}
            </button>
          </form>
          {error && <p className="text-[11px] text-red-400">{t(error)}</p>}
        </div>
      )}
    </div>
  );
}

export default function StaffAccessSection({
  roles,
  invites,
  members,
  contractVersion,
  unavailable,
}: {
  roles: StaffAccessRole[];
  invites: StaffAccessInvite[];
  members: StaffAccessMember[];
  contractVersion: string;
  unavailable: boolean;
}) {
  const t = useT();
  const totalActive = members.filter((m) => m.status === "actif").length;
  return (
    <section className="ep-card" style={{ padding: "18px 18px", marginBottom: 24 }}>
      <div className="flex items-center gap-2 mb-1">
        <KeyRound size={14} className="text-(--ep-accent)" />
        <p className="ep-label" style={{ margin: 0 }}>{t("Accès équipe · liens de connexion par métier")}</p>
      </div>
      <p className="text-[12px] text-(--ep-muted) leading-relaxed mb-3">
        {t("1. Passe la candidature en \"Acceptée\" (ou autorise l'email à la main). 2. Envoie le lien du poste. 3. La recrue crée son accès, confirme son email et signe son contrat : elle reçoit alors par email son contrat signé, sa fiche de poste et son parcours d'intégration.")}{" "}{totalActive}{" "}{t("accès actif")}{totalActive > 1 ? "s" : ""}{" "}{t("aujourd'hui.")}
      </p>
      {unavailable && (
        <p className="text-[11.5px] text-(--ep-yellow) mb-3">
          {t("Les tables de l'équipe ne sont pas encore créées : exécute la migration 20260925_staff_roles.sql dans le SQL Editor de Supabase. Les liens ci-dessous fonctionneront dès que ce sera fait.")}
        </p>
      )}
      <div className="space-y-2">
        {roles.map((r) => (
          <RoleRow
            key={r.key}
            role={r}
            invites={invites.filter((i) => i.role_key === r.key)}
            members={members.filter((m) => m.role_key === r.key)}
            contractVersion={contractVersion}
          />
        ))}
      </div>
      <p className="text-[11px] text-(--ep-muted) mt-3 leading-relaxed">
        {t("Le contrat généré pour chaque poste est une base solide, à faire valider une fois par un avocat avant la première signature réelle.")}
      </p>
    </section>
  );
}
