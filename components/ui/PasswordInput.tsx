"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";

// Champ mot de passe avec bascule afficher/masquer — évite de taper un mot
// de passe à l'aveugle sans jamais pouvoir vérifier ce qu'on a saisi.
export default function PasswordInput({
  inputStyle,
  wrapperStyle,
  className,
  ...props
}: Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> & {
  inputStyle?: React.CSSProperties;
  wrapperStyle?: React.CSSProperties;
}) {
  const t = useT();
  const [visible, setVisible] = useState(false);

  return (
    <div style={{ position: "relative", ...wrapperStyle }}>
      <input
        aria-label={t("Mot de passe")}
        {...props}
        type={visible ? "text" : "password"}
        className={className}
        style={{ ...inputStyle, paddingRight: 48 }}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        tabIndex={-1}
        aria-label={visible ? t("Masquer le mot de passe") : t("Afficher le mot de passe")}
        style={{
          position: "absolute",
          right: 2,
          top: "50%",
          transform: "translateY(-50%)",
          background: "none",
          border: "none",
          width: 44,
          height: 44,
          justifyContent: "center",
          padding: 0,
          color: "var(--ep-muted)",
          cursor: "pointer",
          display: "flex",
          alignItems: "center",
        }}
      >
        {visible ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
  );
}
