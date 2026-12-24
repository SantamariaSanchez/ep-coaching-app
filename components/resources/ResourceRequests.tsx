"use client";

import Glyph from "@/components/ui/Glyph";
import { useT } from "@/components/i18n/I18nProvider";
import { useState, useEffect } from "react";
import { Send, MessageCircle, CheckCircle2, Lightbulb, Trash2 } from "lucide-react";
import type { ResourceRequest } from "@/utils/resource-requests";

function timeAgo(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "à l'instant";
  if (mins < 60) return `${mins} min`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} h`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} j`;
  return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" }).format(new Date(iso));
}

export default function ResourceRequests({
  initialRequests,
  isCoach,
  createRequest,
  respondToRequest,
  deleteRequest,
}: {
  initialRequests: ResourceRequest[];
  isCoach: boolean;
  createRequest: (title: string, content: string) => Promise<{ error?: string; id?: string }>;
  respondToRequest: (id: string, response: string) => Promise<{ error?: string }>;
  deleteRequest: (id: string) => Promise<{ error?: string }>;
}) {
  const t = useT();
  const [requests, setRequests] = useState(initialRequests);

  // MASTERCLASS.md Axe E : resynchronise depuis le serveur quand
  // initialRequests change (même piège que todayLogs dans ClientNutritionView —
  // useState ne reprend jamais un nouveau prop après le premier rendu).
  useEffect(() => {
    setRequests(initialRequests);
  }, [initialRequests]);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [respondingId, setRespondingId] = useState<string | null>(null);
  const [responseText, setResponseText] = useState("");
  const [savingResponse, setSavingResponse] = useState(false);

  async function handleSubmit() {
    if (!title.trim() || !content.trim() || posting) return;
    setPosting(true);
    setError(null);
    const res = await createRequest(title, content);
    setPosting(false);
    if (res.error) {
      setError(res.error);
    } else {
      setRequests((prev) => [
        {
          id: res.id!,
          author_id: "",
          author_name: "Toi",
          title: title.trim(),
          content: content.trim(),
          status: "open",
          coach_response: null,
          created_at: new Date().toISOString(),
          answered_at: null,
        },
        ...prev,
      ]);
      setTitle("");
      setContent("");
    }
  }

  async function handleRespond(id: string) {
    if (!responseText.trim()) return;
    setSavingResponse(true);
    const res = await respondToRequest(id, responseText);
    setSavingResponse(false);
    if (!res.error) {
      setRequests((prev) =>
        prev.map((r) =>
          r.id === id ? { ...r, status: "answered", coach_response: responseText.trim() } : r
        )
      );
      setRespondingId(null);
      setResponseText("");
    }
  }

  async function handleDelete(id: string) {
    const res = await deleteRequest(id);
    if (!res.error) setRequests((prev) => prev.filter((r) => r.id !== id));
  }

  return (
    <div>
      <div className="flex items-center gap-2 mb-3">
        <Lightbulb size={15} className="text-(--ep-accent)" />
        <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted)">
          {t("Demandes de guides")}
        </p>
      </div>

      {!isCoach && (
        <div className="bg-(--ep-s1) border border-(--ep-line)/25 rounded-xl p-4 mb-4">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t("Sujet du guide souhaité (ex. Comment gérer une stagnation)")} aria-label={t("Sujet du guide souhaité (ex. Comment gérer une stagnation)")}
            className="w-full bg-(--ep-s2) border border-(--ep-line)/20 rounded-lg px-3 py-2 text-sm text-(--ep-strong) placeholder:text-(--ep-muted) focus:outline-none focus:border-(--ep-accent)/40 mb-2"
          />
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder={t("Détaille ta demande...")} aria-label={t("Détaille ta demande...")}
            rows={2}
            className="w-full bg-transparent text-sm text-(--ep-strong) placeholder:text-(--ep-muted) focus:outline-none resize-none mb-2"
          />
          <div className="flex items-center justify-end pt-2 border-t border-(--ep-line)/15">
            <button
              onClick={handleSubmit}
              disabled={!title.trim() || !content.trim() || posting}
              className="flex items-center gap-1.5 bg-(--ep-accent) hover:bg-(--ep-accent-2) disabled:opacity-40 text-(--ep-on-accent) text-xs font-semibold uppercase tracking-widest px-4 py-2 rounded-lg transition-colors"
            >
              {posting ? (
                <div className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
              ) : (
                <Send size={13} strokeWidth={2} />
              )}
              {t("Envoyer")}
            </button>
          </div>
          {error && <p className="text-[11px] text-red-400 font-semibold mt-2"><Glyph value="⚠" /> {t(error)}</p>}
        </div>
      )}

      {requests.length === 0 ? (
        <div className="bg-(--ep-s1) border border-dashed border-(--ep-line)/25 rounded-xl py-10 text-center">
          <MessageCircle size={22} className="text-(--ep-ink)/15 mx-auto mb-2" strokeWidth={1.5} />
          <p className="text-sm text-(--ep-muted)">{t("Aucune demande pour l'instant.")}</p>
        </div>
      ) : (
        <div className="space-y-2">
          {requests.map((r) => (
            <div key={r.id} className="bg-(--ep-s1) border border-(--ep-line)/20 rounded-xl p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-(--ep-strong)">{r.title}</p>
                  <p className="text-[11px] text-(--ep-muted)">
                    {r.author_name} · {timeAgo(r.created_at)}
                  </p>
                </div>
                {r.status === "answered" ? (
                  <span className="flex-shrink-0 inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-widest px-2 py-0.5 rounded-full bg-green-500/10 text-green-400 border border-green-500/25">
                    <CheckCircle2 size={10} />{" "}{t("Répondu")}
                  </span>
                ) : (
                  <span className="flex-shrink-0 text-[11px] font-semibold uppercase tracking-widest px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/25">
                    {t("En attente")}
                  </span>
                )}
              </div>
              <p className="text-xs text-(--ep-ink)/65 mt-2 whitespace-pre-wrap">{r.content}</p>

              {r.coach_response && (
                <div className="mt-3 pt-3 border-t border-(--ep-line)/15">
                  <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-accent) mb-1">
                    {t("Réponse du coach")}
                  </p>
                  <p className="text-xs text-(--ep-ink)/70 whitespace-pre-wrap">{r.coach_response}</p>
                </div>
              )}

              {isCoach && r.status === "open" && (
                <div className="mt-3 pt-3 border-t border-(--ep-line)/15">
                  {respondingId === r.id ? (
                    <div>
                      <textarea
                        value={responseText}
                        onChange={(e) => setResponseText(e.target.value)}
                        placeholder={t("Ta réponse...")} aria-label={t("Ta réponse...")}
                        rows={2}
                        className="w-full bg-(--ep-s2) border border-(--ep-line)/20 rounded-lg px-3 py-2 text-xs text-(--ep-strong) placeholder:text-(--ep-muted) focus:outline-none focus:border-(--ep-accent)/40 mb-2 resize-none"
                      />
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleRespond(r.id)}
                          disabled={!responseText.trim() || savingResponse}
                          className="text-[11px] font-semibold uppercase tracking-widest bg-(--ep-accent) hover:bg-(--ep-accent-2) disabled:opacity-40 text-(--ep-on-accent) px-3 py-1.5 rounded-lg"
                        >
                          {t("Répondre")}
                        </button>
                        <button
                          onClick={() => setRespondingId(null)}
                          className="text-[11px] font-semibold text-(--ep-muted)"
                        >
                          {t("Annuler")}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      onClick={() => setRespondingId(r.id)}
                      className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-accent)"
                    >
                      {t("Répondre à cette demande")}
                    </button>
                  )}
                </div>
              )}

              {isCoach && (
                <button
                  onClick={() => handleDelete(r.id)}
                  className="flex items-center gap-1 text-[11px] text-(--ep-muted) hover:text-red-400 transition-colors mt-2"
                >
                  <Trash2 size={10} />{" "}{t("Supprimer")}
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
