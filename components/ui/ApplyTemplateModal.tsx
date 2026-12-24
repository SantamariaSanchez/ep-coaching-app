"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { useState, useEffect } from "react";
import { X, Check, Users, AlertCircle } from "lucide-react";

const inputCls =
  "w-full bg-(--ep-s2) border border-(--ep-line)/30 rounded-lg px-3 py-2 text-sm text-(--ep-strong) placeholder:text-(--ep-muted) focus:outline-none focus:border-(--ep-accent)/60 transition-colors";

export interface ApplyTemplateClient {
  id: string;
  full_name: string | null;
}

// Modale partagée programme/diète : applique un modèle à un ou plusieurs
// clients sélectionnés en un geste — le cas d'usage "10 nouveaux clients"
// cité par le fondateur, sans sacrifier le cas simple (un seul client
// préselectionné depuis sa fiche).
export default function ApplyTemplateModal({
  templateName,
  clients,
  preselectedClientId,
  onApply,
  onClose,
}: {
  templateName: string;
  clients: ApplyTemplateClient[];
  preselectedClientId?: string;
  onApply: (clientIds: string[], nameOverride?: string) => Promise<{ error?: string; appliedCount?: number }>;
  onClose: () => void;
}) {
  const t = useT();
  const [selected, setSelected] = useState<Set<string>>(
    new Set(preselectedClientId ? [preselectedClientId] : [])
  );
  const [nameOverride, setNameOverride] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<number | null>(null);

  // MASTERCLASS.md Axe C (suite) : le fond se fermait déjà au clic, rien
  // au clavier avant ça.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function handleApply() {
    if (selected.size === 0) {
      setError("Sélectionne au moins un client.");
      return;
    }
    setError(null);
    setBusy(true);
    const res = await onApply(Array.from(selected), nameOverride.trim() || undefined);
    setBusy(false);
    if (res.error) {
      setError(res.error);
    } else {
      setResult(res.appliedCount ?? selected.size);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="ep-modal-overlay absolute inset-0 bg-(--ep-shade)/75 backdrop-blur-sm" onClick={onClose} />
      <div className="ep-modal-panel relative w-full sm:max-w-md bg-(--ep-s2) border border-(--ep-line)/40 rounded-t-2xl sm:rounded-2xl max-h-[85vh] flex flex-col z-10">
        <div className="flex items-center justify-between px-5 pt-5 pb-4 border-b border-(--ep-line)/20 flex-shrink-0">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted)">{t("Appliquer le modèle")}</p>
            <p className="text-sm font-semibold text-(--ep-strong) truncate">{templateName}</p>
          </div>
          <button onClick={onClose} aria-label={t("Fermer")} className="text-(--ep-muted) hover:text-(--ep-strong) flex-shrink-0">
            <X size={16} />
          </button>
        </div>

        {result !== null ? (
          <div className="flex flex-col items-center gap-3 py-12 px-5">
            <Check size={36} className="text-green-400" />
            <p className="text-sm font-semibold text-(--ep-strong) text-center">
              {t("Modèle appliqué à")}{" "}{result}{" "}{t("client")}{result !== 1 ? "s" : ""}.
            </p>
            <button
              onClick={onClose}
              className="mt-2 text-xs font-semibold uppercase tracking-widest text-(--ep-accent) hover:text-(--ep-accent-hi)"
            >
              {t("Fermer")}
            </button>
          </div>
        ) : (
          <>
            <div className="px-5 pt-4 pb-2 flex-shrink-0">
              <label className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-1.5 block">
                {t("Nom une fois appliqué")}{" "}<span className="text-(--ep-muted) font-normal">{t("(optionnel)")}</span>
              </label>
              <input
                value={nameOverride}
                onChange={(e) => setNameOverride(e.target.value)}
                placeholder={templateName}
                aria-label={t("Nom une fois appliqué")}
                className={inputCls}
              />
            </div>

            <div className="px-5 pt-2 pb-1 flex items-center gap-1.5 flex-shrink-0">
              <Users size={12} className="text-(--ep-muted)" />
              <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted)">
                {clients.length}{" "}{t("client")}{clients.length !== 1 ? "s" : ""} · {selected.size}{" "}{t("sélectionné")}{selected.size !== 1 ? "s" : ""}
              </p>
            </div>

            <div className="flex-1 overflow-y-auto px-3 py-2">
              {clients.length === 0 ? (
                <p className="text-xs text-(--ep-muted) italic text-center py-6">{t("Aucun client actif pour l'instant.")}</p>
              ) : (
                clients.map((c) => {
                  const checked = selected.has(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => toggle(c.id)}
                      className={`w-full flex items-center gap-3 text-left px-3 py-2.5 rounded-lg transition-colors ${
                        checked ? "bg-(--ep-accent)/10" : "hover:bg-(--ep-s1)"
                      }`}
                    >
                      <span
                        className={`w-4 h-4 rounded flex items-center justify-center border flex-shrink-0 transition-colors ${
                          checked ? "bg-(--ep-accent) border-(--ep-accent)" : "border-(--ep-line)/40"
                        }`}
                      >
                        {checked && <Check size={11} className="text-(--ep-strong)" />}
                      </span>
                      <span className="text-sm text-(--ep-strong) truncate">{c.full_name ?? t("Client")}</span>
                    </button>
                  );
                })
              )}
            </div>

            {error && (
              <div className="mx-5 mb-2 flex items-center gap-2 bg-red-950/40 border border-red-500/30 rounded-lg px-3 py-2 flex-shrink-0">
                <AlertCircle size={12} className="text-red-400 flex-shrink-0" />
                <p className="text-xs text-red-400">{t(error)}</p>
              </div>
            )}

            <div className="px-5 py-4 border-t border-(--ep-line)/20 flex-shrink-0">
              <button
                onClick={handleApply}
                disabled={busy || selected.size === 0}
                className="w-full py-3 text-xs font-semibold uppercase tracking-widest bg-(--ep-accent) hover:bg-(--ep-accent-2) text-(--ep-on-accent) rounded-xl disabled:opacity-50 transition-colors"
              >
                {busy
                  ? t("Application…")
                  : `Appliquer à ${selected.size || ""} client${selected.size !== 1 ? "s" : ""}`.replace("  ", " ")}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
