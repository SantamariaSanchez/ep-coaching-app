"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { useRef, useState } from "react";
import { Camera, User, ArrowRight } from "lucide-react";
import { updateMyProfile, uploadAvatar } from "@/utils/profile-actions";

export default function ProfileSetupStep({
  onDone,
  finishing,
}: {
  onDone: () => void;
  finishing: boolean;
}) {
  const t = useT();
  const fileRef = useRef<HTMLInputElement>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [bio, setBio] = useState("");
  const [instagram, setInstagram] = useState("");

  async function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const result = await uploadAvatar(formData);
      if (result.url) setAvatarUrl(result.url);
    } finally {
      setUploading(false);
    }
  }

  // Navigation instantanée : la sauvegarde part en arrière-plan (fire-and-
  // forget), on ne fait jamais attendre la personne pour une étape 100%
  // facultative.
  function handleContinue() {
    if (bio.trim() || instagram.trim()) {
      updateMyProfile({
        bio: bio.trim() || undefined,
        instagram_handle: instagram.trim() || undefined,
      }).catch(() => {});
    }
    onDone();
  }

  const busy = finishing;

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", position: "relative", zIndex: 1 }}>
      {/* Skip */}
      {/* À gauche : la droite est au sélecteur FR / EN (fixe). */}
      <div style={{ padding: "16px 24px 0", display: "flex", justifyContent: "flex-start", minHeight: 60 }}>
        <button
          onClick={onDone}
          disabled={busy}
          style={{
            display: "flex", alignItems: "center", gap: 5,
            background: "none", border: "none",
            cursor: "pointer",
            color: "rgba(var(--ep-ink-rgb),0.6)", fontSize: 14, fontWeight: 600,
            flexShrink: 0, padding: "10px 0", minHeight: 44, whiteSpace: "nowrap",
          }}
        >
          {t("Passer")}
        </button>
      </div>

      <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", padding: "16px 24px" }}>
        <div className="animate-fade-up" style={{ width: "100%", maxWidth: 420 }}>
          <p style={{
            fontSize: 13, fontWeight: 600, color: "rgba(var(--ep-ink-rgb),0.5)", margin: "0 0 4px", textAlign: "center",
          }}>
            {t("Ton profil")}
          </p>
          <h1 style={{
            fontSize: "clamp(20px, 5vw, 26px)", fontWeight: 900,
            letterSpacing: "-0.03em", color: "var(--ep-ink)", margin: "0 0 8px",
            lineHeight: 1.2, textAlign: "center",
          }}>
            {t("Personnalise ta page")}
          </h1>
          <p style={{ fontSize: 12, color: "rgba(var(--ep-ink-rgb),0.4)", textAlign: "center", margin: "0 0 28px" }}>
            {t("100% facultatif, tu pourras toujours le faire plus tard.")}
          </p>

          <input ref={fileRef} type="file" accept="image/*" aria-label={t("Photo de profil")} className="hidden" onChange={handleAvatarChange} />
          <div style={{ display: "flex", justifyContent: "center", marginBottom: 24 }}>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              style={{
                position: "relative", width: 84, height: 84, borderRadius: "50%",
                border: "1.5px dashed rgba(var(--ep-ink-rgb),0.25)",
                background: avatarUrl ? `url(${avatarUrl}) center/cover no-repeat` : "var(--ep-s1)",
                display: "flex", alignItems: "center", justifyContent: "center",
                cursor: "pointer", flexShrink: 0,
              }}
            >
              {!avatarUrl && (
                uploading
                  ? <div style={{ width: 18, height: 18, border: "2px solid var(--ep-accent)", borderTopColor: "transparent", borderRadius: "50%" }} className="animate-spin" />
                  : <User size={28} style={{ color: "rgba(var(--ep-ink-rgb),0.45)" }} strokeWidth={1.6} />
              )}
              <div style={{
                position: "absolute", bottom: -2, right: -2, width: 26, height: 26, borderRadius: "50%",
                background: "var(--ep-accent)", display: "flex", alignItems: "center", justifyContent: "center",
                border: "2px solid var(--ep-s3)",
              }}>
                <Camera size={12} style={{ color: "#fff" }} />
              </div>
            </button>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div>
              <label style={{
                display: "block", fontSize: 13.5, fontWeight: 600, color: "rgba(var(--ep-ink-rgb),0.75)", marginBottom: 7,
              }}>
                {t("Bio")}
              </label>
              <textarea
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder={t("Parle un peu de toi, tes objectifs, ton parcours...")} aria-label={t("Parle un peu de toi, tes objectifs, ton parcours...")}
                rows={3}
                maxLength={280}
                style={{
                  width: "100%", background: "var(--ep-s1)", border: "1px solid rgba(var(--ep-ink-rgb),0.1)",
                  borderRadius: 12, color: "var(--ep-ink)", padding: "11px 14px", fontFamily: "var(--font-inter,'Inter'),system-ui,sans-serif",
                  fontWeight: 500, fontSize: 16, outline: "none", resize: "none",
                }}
              />
            </div>
            <div>
              <label style={{
                display: "block", fontSize: 13.5, fontWeight: 600, color: "rgba(var(--ep-ink-rgb),0.75)", marginBottom: 7,
              }}>
                {t("Instagram")}
              </label>
              <input
                value={instagram}
                onChange={(e) => setInstagram(e.target.value)}
                placeholder={t("tonpseudo")} aria-label={t("tonpseudo")}
                style={{
                  width: "100%", background: "var(--ep-s1)", border: "1px solid rgba(var(--ep-ink-rgb),0.1)",
                  borderRadius: 12, color: "var(--ep-ink)", padding: "11px 14px", fontFamily: "var(--font-inter,'Inter'),system-ui,sans-serif",
                  fontWeight: 500, fontSize: 16, outline: "none",
                }}
              />
            </div>
          </div>

          <button
            onClick={handleContinue}
            disabled={busy}
            className="ep-btn-primary"
            style={{ width: "100%", height: 48, fontSize: 13, marginTop: 22, display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}
          >
            {busy ? t("Un instant…") : t("Continuer")}
            {!busy && <ArrowRight size={15} />}
          </button>
        </div>
      </div>
    </div>
  );
}
