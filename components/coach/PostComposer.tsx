"use client";

import { useMemo, useState, useTransition } from "react";
import { useT } from "@/components/i18n/I18nProvider";
import Sheet from "@/components/ui/Sheet";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import { createScript, publishScript } from "@/app/dashboard/coach/studio/actions";
import { safeAction } from "@/lib/safe-action";
import { checkWrittenPost, type WrittenPlatform } from "@/lib/written-content";
import { templatesFor, titleFromPost, unfilledLines } from "@/lib/post-templates";

// Écrire un post soi-même : un réseau, le texte, une structure de départ tant
// que la page est vide. Puis garder, ou copier et compter comme publié.
export default function PostComposer({ platforms, onSaved, onClose }: {
  /** Réseaux écrits du coach (texte seulement). */
  platforms: WrittenPlatform[];
  /** Appelé quand un post est gardé dans la liste « À publier ». */
  onSaved: () => void;
  onClose: () => void;
}) {
  const t = useT();
  const toast = useToast();
  const [platformId, setPlatformId] = useState(platforms[0]?.id ?? "linkedin");
  const platform = platforms.find((p) => p.id === platformId) ?? platforms[0];
  const [text, setText] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const checks = useMemo(
    () => (text.trim() ? checkWrittenPost({ platform: platformId, content_format: "post_texte", content: text, instagram_caption: null }) : []),
    [platformId, text]
  );
  const left = unfilledLines(text);
  const len = text.trim().length;
  const over = !!platform?.maxChars && len > platform.maxChars;
  const ready = len > 0 && !over && left === 0;

  if (!platform) return null;

  function save(publish: boolean) {
    const content = text.trim();
    if (!content) return;
    setMsg(null);
    if (publish) void navigator.clipboard?.writeText(content).catch(() => {});
    start(async () => {
      const res = await safeAction(() => createScript({ title: titleFromPost(content), format: "court", content, platform: platformId, status: "a_tourner", contentFormat: "post_texte" }));
      if (res.error || !res.id) {
        setMsg(res.error ?? "Enregistrement impossible, réessaie.");
        return;
      }
      if (publish) {
        const pub = await safeAction(() => publishScript(res.id!));
        if (pub.error) {
          setMsg(pub.error);
          return;
        }
        toast(t("Copié et compté comme publié."));
      } else toast(t("Gardé dans « À publier »."));
      onSaved();
      onClose();
    });
  }

  return (
    <Sheet
      label={t("Écrire un post")}
      onClose={onClose}
      footer={
        <div className="ep-script-bar">
          <button type="button" disabled={!ready || pending} onClick={() => save(true)} className="ep-btn-primary">{t("Copier et publier")}</button>
          <button type="button" disabled={!len || over || pending} onClick={() => save(false)} className="ep-btn-secondary">{t("Garder")}</button>
        </div>
      }
    >
      {platforms.length > 1 && (
        <div className="ep-chips" role="radiogroup" aria-label={t("Réseau")} style={{ marginBottom: 12 }}>
          {platforms.map((p) => <button key={p.id} type="button" role="radio" aria-checked={p.id === platformId} className="ep-chip" onClick={() => setPlatformId(p.id)}>{t(p.label)}</button>)}
        </div>
      )}
      <textarea
        value={text} onChange={(e) => setText(e.target.value)} rows={12} autoFocus
        placeholder={t("Ta première ligne")} aria-label={t("Texte du post")}
        className="ep-input" style={{ width: "100%", resize: "vertical", fontSize: 16, lineHeight: 1.55 }}
      />
      <p className="m-0 mt-2 text-[13.5px] tabular-nums" style={{ color: over ? "var(--ep-bad)" : "var(--ep-muted)" }}>
        {len}{platform.maxChars ? `/${platform.maxChars}` : ""}{left > 0 ? `, ${left} ${t(left > 1 ? "lignes à remplacer" : "ligne à remplacer")}` : ""}
      </p>
      {!text.trim() ? (
        <div className="ep-group" style={{ marginTop: 14 }} aria-label={t("Partir d'une structure")}>
          {templatesFor(platformId).map((tpl) => (
            <button key={tpl.id} type="button" title={t(tpl.hint)} className="ep-group-row w-full text-left" onClick={() => setText(tpl.skeleton)}><span className="ep-group-text"><strong>{t(tpl.label)}</strong></span></button>
          ))}
        </div>
      ) : checks.slice(0, 2).map((c) => <p key={c.message} className="m-0 mt-2 text-[14px]" style={{ color: c.level === "erreur" ? "var(--ep-bad)" : "var(--ep-muted)" }}>{t(c.message)}</p>)}
      {msg && <p role="alert" className="m-0 mt-3 text-[14px] text-(--ep-bad)">{t(msg)}</p>}
    </Sheet>
  );
}
