"use client";

import { useState, useTransition } from "react";
import { Copy, Pencil, Plus, Trash2 } from "lucide-react";
import Sheet from "@/components/ui/Sheet";
import { useHoldMenu } from "@/components/ui/useHoldMenu";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import { useT } from "@/components/i18n/I18nProvider";
import { safeAction } from "@/lib/safe-action";
import type { ContactCategory, ContactStatus, NetworkContact } from "@/lib/coach-network";
import { deleteNetworkContact, saveNetworkContact } from "@/app/dashboard/coach/business/network-actions";

const CATEGORIES: Record<ContactCategory, string> = { partenaire: "Partenaire", affilie: "Affilié", influenceur: "Influenceur", fournisseur: "Fournisseur", autre: "Autre" };
const STATUSES: Record<ContactStatus, string> = { a_contacter: "À contacter", en_discussion: "En discussion", actif: "Actif", inactif: "Inactif" };

/** Ceux qui l'aident à grandir sans être ses clientes : partenaires, salles, influenceurs. */
export default function ContactsSheet({ contacts, onContacts, onClose }: {
  contacts: NetworkContact[];
  onContacts: (change: (prev: NetworkContact[]) => NetworkContact[]) => void;
  onClose: () => void;
}) {
  const t = useT();
  const toast = useToast();
  const [open, setOpen] = useState<NetworkContact | "new" | null>(null);

  async function put(c: Omit<NetworkContact, "id"> & { id?: string }) {
    const r = await safeAction(() => saveNetworkContact({ id: c.id, name: c.name, category: c.category, contact_info: c.contact_info, status: c.status, note: c.note }));
    if (r.error || !r.id) { toast(t(r.error ?? "Ça n'a pas marché, réessaie."), { error: true }); return false; }
    const kept = { ...c, id: r.id };
    onContacts((prev) => (c.id ? prev.map((x) => (x.id === c.id ? kept : x)) : [kept, ...prev]));
    return true;
  }

  async function remove(c: NetworkContact) {
    onContacts((prev) => prev.filter((x) => x.id !== c.id));
    const r = await safeAction(() => deleteNetworkContact(c.id));
    if (r.error) { onContacts((prev) => [c, ...prev]); toast(t(r.error), { error: true }); return; }
    toast(t("Contact supprimé"), { actionLabel: t("Annuler"), onAction: () => void put({ ...c, id: undefined }) });
  }

  const [hold, menu] = useHoldMenu((c: NetworkContact) => ({
    title: c.name,
    actions: [
      { label: t("Modifier"), icon: Pencil, run: () => setOpen(c) },
      { label: t("Copier"), icon: Copy, run: () => { void navigator.clipboard.writeText([c.name, c.contact_info, c.note].filter(Boolean).join("\n")).then(() => toast(t("Copié"))); } },
      { label: t("Supprimer"), icon: Trash2, danger: true, run: () => void remove(c) },
    ],
  }));

  if (open) return <ContactForm contact={open === "new" ? null : open} onClose={() => setOpen(null)} onSave={put} />;

  return (
    <Sheet label={t("Contacts")} onClose={onClose} footer={<button type="button" className="ep-btn-primary" onClick={() => setOpen("new")}><Plus size={19} aria-hidden /> {t("Ajouter")}</button>}>
      <h2 className="ep-sheet-title">{t("Contacts")}</h2>
      {contacts.length === 0 ? <p className="ep-form-hint" style={{ marginTop: 14 }}>{t("Une salle, un kiné, une influenceuse : ceux qui peuvent parler de toi.")}</p> : (
        <div className="ep-group" data-plain style={{ marginTop: 18 }}>
          {contacts.map((c) => (
            <button key={c.id} type="button" className="ep-group-row" {...hold(c)} onClick={() => setOpen(c)}>
              <span className="ep-group-text"><strong>{c.name}</strong><small className="ep-clamp-2">{c.note || c.contact_info || t(CATEGORIES[c.category])}</small></span>
              <span className="ep-group-side" data-tone={c.status === "actif" ? "good" : undefined}>{t(STATUSES[c.status])}</span>
            </button>
          ))}
        </div>
      )}
      {menu}
    </Sheet>
  );
}

function ContactForm({ contact, onClose, onSave }: { contact: NetworkContact | null; onClose: () => void; onSave: (c: Omit<NetworkContact, "id"> & { id?: string }) => Promise<boolean> }) {
  const t = useT();
  const [name, setName] = useState(contact?.name ?? "");
  const [info, setInfo] = useState(contact?.contact_info ?? "");
  const [category, setCategory] = useState<ContactCategory>(contact?.category ?? "partenaire");
  const [status, setStatus] = useState<ContactStatus>(contact?.status ?? "a_contacter");
  const [note, setNote] = useState(contact?.note ?? "");
  const [busy, start] = useTransition();

  function save() {
    start(async () => {
      const ok = await onSave({
        id: contact?.id, coach_id: contact?.coach_id ?? "", name: name.trim(), category, contact_info: info.trim() || null, status, note: note.trim() || null,
        last_contact_date: contact?.last_contact_date ?? null, created_at: contact?.created_at ?? new Date().toISOString(),
      });
      if (ok) onClose();
    });
  }

  return (
    <Sheet label={contact ? contact.name : t("Nouveau contact")} onClose={onClose} footer={<button type="button" className="ep-btn-primary" disabled={busy || !name.trim()} onClick={save}>{t("Enregistrer")}</button>}>
      <div className="ep-form" style={{ paddingTop: 34 }}>
        <input className="ep-input" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} placeholder={t("Nom")} aria-label={t("Nom")} autoFocus={!contact} />
        <input className="ep-input" value={info} maxLength={300} onChange={(e) => setInfo(e.target.value)} placeholder={t("Instagram, email ou téléphone")} aria-label={t("Instagram, email ou téléphone")} />
        <div className="ep-chips" data-wrap>
          {(Object.keys(CATEGORIES) as ContactCategory[]).map((c) => <button key={c} type="button" className="ep-chip ep-chip-field" aria-pressed={category === c} onClick={() => setCategory(c)}>{t(CATEGORIES[c])}</button>)}
        </div>
        <div className="ep-chips" data-wrap>
          {(Object.keys(STATUSES) as ContactStatus[]).map((s) => <button key={s} type="button" className="ep-chip ep-chip-field" aria-pressed={status === s} onClick={() => setStatus(s)}>{t(STATUSES[s])}</button>)}
        </div>
        <textarea className="ep-input ep-autogrow" rows={3} maxLength={10000} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("Note")} aria-label={t("Note")} />
      </div>
    </Sheet>
  );
}
