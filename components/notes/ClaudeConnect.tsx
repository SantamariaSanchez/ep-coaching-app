"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { useConfirm } from "@/components/ui/ConfirmDialogProvider";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, KeyRound, Sparkles, Trash2 } from "lucide-react";
import Sheet from "@/components/ui/Sheet";
import { ActionRow, Group } from "@/components/settings/SettingsKit";
import { createApiTokenAction, revokeApiTokenAction } from "@/app/actions/notes";

// Tuto + clé perso pour relier Claude (et Notion via Claude) à ses notes.
export default function ClaudeConnect({ tokens, defaultOpen = false }: { tokens: { id: string; name: string; created_at: string; last_used_at: string | null }[]; defaultOpen?: boolean }) {
  const tr = useT();
  const ask = useConfirm();
  const router = useRouter();
  const [open, setOpen] = useState(defaultOpen);
  const [url, setUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  async function create() {
    setError(null);
    start(async () => {
      const res = await createApiTokenAction("Claude");
      if (res.error) return setError(res.error);
      setUrl(res.url ?? null);
      router.refresh();
    });
  }
  async function remove(id: string) {
    if (!(await ask(tr("Supprimer cette clé ? Claude n'aura plus accès à tes notes."), { confirmLabel: tr("Supprimer"), danger: true }))) return;
    start(async () => {
      await revokeApiTokenAction(id);
      router.refresh();
    });
  }
  const day = (iso: string) => new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" }).format(new Date(iso));

  return (
    <Group>
      <ActionRow icon={Sparkles} title={tr("Relier Claude")} side={tokens.length > 0 ? tr("Relié") : ""} hint={tokens.length > 0 ? undefined : tr("Il range tes notes et lit ta semaine")} onClick={() => setOpen(true)} />
      {open && (
        <Sheet label={tr("Relier Claude")} onClose={() => setOpen(false)}>
          <h2 className="ep-sheet-title" style={{ marginBottom: 12, paddingRight: 52 }}>{tr("Relier Claude")}</h2>
          <ol className="ep-steps">
            <li>
              {url ? (
                <>
                  <span className="ep-selectable ep-key">{url}</span>
                  <button type="button" className="ep-btn-primary" onClick={() => { navigator.clipboard?.writeText(url).then(() => setCopied(true)).catch(() => {}); }}>{copied ? <Check size={18} aria-hidden /> : <Copy size={18} aria-hidden />}{copied ? tr("Copiée") : tr("Copier")}</button>
                  <small>{tr("Garde-la pour toi : elle ne sera plus affichée.")}</small>
                </>
              ) : (
                <button type="button" className="ep-btn-primary" disabled={pending} onClick={() => void create()}>{tr("Créer mon adresse")}</button>
              )}
              {error && <small data-tone="bad">{tr(error)}</small>}
            </li>
            <li>{tr("Sur claude.ai : Paramètres, Connecteurs, Ajouter un connecteur personnalisé. Nom : EP Coaching. Adresse : colle la tienne.")}</li>
            <li>{tr("Dans une conversation, ouvre les outils sous la zone de texte et coche EP Coaching.")}</li>
          </ol>
          {tokens.length > 0 && (
            <div className="ep-group ep-settings" data-inset style={{ marginTop: 14 }}>
              {tokens.map((k) => (
                <div key={k.id} className="ep-group-row">
                  <KeyRound size={21} strokeWidth={1.8} aria-hidden />
                  <span className="ep-group-text"><strong>{k.name}</strong><small>{k.last_used_at ? `${tr("Utilisée le")} ${day(k.last_used_at)}` : `${tr("Créée le")} ${day(k.created_at)}`}</small></span>
                  <button type="button" className="ep-round-btn" onClick={() => void remove(k.id)} aria-label={tr("Supprimer la clé")}><Trash2 size={18} aria-hidden /></button>
                </div>
              ))}
            </div>
          )}
        </Sheet>
      )}
    </Group>
  );
}
