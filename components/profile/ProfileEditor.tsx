"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Camera, Check, AlertCircle, Globe } from "lucide-react";
import { updateMyProfile, uploadAvatar } from "@/utils/profile-actions";
import { safeAction } from "@/lib/safe-action";

export default function ProfileEditor({
  fullName,
  phone,
  bio,
  instagramHandle,
  website,
}: {
  fullName: string;
  phone: string | null;
  bio: string | null;
  instagramHandle?: string | null;
  website?: string | null;
}) {
  const t = useT();
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(fullName);
  const [phoneVal, setPhoneVal] = useState(phone ?? "");
  const [bioVal, setBioVal] = useState(bio ?? "");
  const [instagramVal, setInstagramVal] = useState(instagramHandle ?? "");
  const [websiteVal, setWebsiteVal] = useState(website ?? "");
  const [uploading, setUploading] = useState(false);
  const [status, setStatus] = useState<"idle" | "success" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");
  const [isPending, startTransition] = useTransition();

  function handleSave() {
    // Retour immédiat (16/12/2026) : « Profil mis à jour » s'affiche tout de
    // suite ; les champs restent remplis, donc un échec serveur ne perd rien
    // et remplace le message par l'erreur.
    setStatus("success");
    startTransition(async () => {
      const result = await safeAction(() => updateMyProfile({
        full_name: name,
        phone: phoneVal.trim() || null,
        bio: bioVal,
        instagram_handle: instagramVal.trim() || null,
        website: websiteVal.trim() || null,
      }));
      if (result.error) {
        setStatus("error");
        setErrorMsg(result.error);
      } else {
        router.refresh();
        setTimeout(() => setStatus("idle"), 2500);
      }
    });
  }

  async function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setStatus("idle");
    try {
      const formData = new FormData();
      formData.append("file", file);
      const result = await uploadAvatar(formData);
      if (result.error) {
        setStatus("error");
        setErrorMsg(result.error);
      } else {
        router.refresh();
      }
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="bg-(--ep-s1) border border-(--ep-line)/25 rounded-xl p-5 mb-4">
      <p className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) mb-4">
        {t("Modifier mon profil")}
      </p>

      <input ref={fileRef} type="file" accept="image/*" aria-label={t("Photo de profil")} className="hidden" onChange={handleAvatarChange} />
      <button
        onClick={() => fileRef.current?.click()}
        disabled={uploading}
        className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) hover:text-(--ep-ink)/75 mb-4 disabled:opacity-40"
      >
        <Camera size={13} strokeWidth={1.8} />
        {uploading ? t("Envoi...") : t("Changer ma photo")}
      </button>

      <div className="space-y-3">
        <div>
          <label className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) block mb-1.5">
            {t("Prénom et nom")}
          </label>
          <input aria-label={t("Prénom et nom")}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full bg-(--ep-shade)/30 border border-(--ep-line)/30 focus:border-(--ep-accent)/50 rounded-lg px-3.5 py-2.5 text-sm text-(--ep-strong) focus:outline-none transition-colors"
          />
        </div>
        <div>
          <label className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) block mb-1.5">
            {t("Bio")}
          </label>
          <textarea
            value={bioVal}
            onChange={(e) => setBioVal(e.target.value)}
            placeholder={t("Parle un peu de toi, tes objectifs, ton parcours...")} aria-label={t("Parle un peu de toi, tes objectifs, ton parcours...")}
            rows={3}
            maxLength={280}
            className="w-full bg-(--ep-shade)/30 border border-(--ep-line)/30 focus:border-(--ep-accent)/50 rounded-lg px-3.5 py-2.5 text-sm text-(--ep-strong) placeholder-(--ep-ink)/20 focus:outline-none transition-colors resize-none"
          />
          <p className="text-[11px] text-(--ep-muted) mt-1 text-right">{bioVal.length}/280</p>
        </div>
        <div>
          <label className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) block mb-1.5">
            {t("Téléphone")}
          </label>
          <input
            type="tel"
            value={phoneVal}
            onChange={(e) => setPhoneVal(e.target.value)}
            placeholder="06 12 34 56 78" aria-label="Téléphone"
            className="w-full bg-(--ep-shade)/30 border border-(--ep-line)/30 focus:border-(--ep-accent)/50 rounded-lg px-3.5 py-2.5 text-sm text-(--ep-strong) placeholder-(--ep-ink)/20 focus:outline-none transition-colors"
          />
        </div>
        <div>
          <label className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) block mb-1.5">
            {t("Instagram")}
          </label>
          <input
            value={instagramVal}
            onChange={(e) => setInstagramVal(e.target.value)}
            placeholder={t("tonpseudo")} aria-label={t("tonpseudo")}
            className="w-full bg-(--ep-shade)/30 border border-(--ep-line)/30 focus:border-(--ep-accent)/50 rounded-lg px-3.5 py-2.5 text-sm text-(--ep-strong) placeholder-(--ep-ink)/20 focus:outline-none transition-colors"
          />
        </div>
        {/* Colonne déjà en base, jamais reliée à aucune UI jusqu'ici (retour
            direct 2026-09-09, "ajoute des choses auxquelles on n'a pas
            encore pensé") — site perso, chaîne YouTube, page de vente... */}
        <div>
          <label className="text-[11px] font-semibold uppercase tracking-widest text-(--ep-muted) block mb-1.5 flex items-center gap-1.5">
            <Globe size={11} />{" "}{t("Site web")}
          </label>
          <input
            value={websiteVal}
            onChange={(e) => setWebsiteVal(e.target.value)}
            placeholder={t("moncoaching.fr")} aria-label={t("moncoaching.fr")}
            className="w-full bg-(--ep-shade)/30 border border-(--ep-line)/30 focus:border-(--ep-accent)/50 rounded-lg px-3.5 py-2.5 text-sm text-(--ep-strong) placeholder-(--ep-ink)/20 focus:outline-none transition-colors"
          />
        </div>
      </div>

      <button
        onClick={handleSave}
        disabled={isPending}
        className="bg-(--ep-accent) hover:bg-(--ep-accent-2) disabled:opacity-50 text-(--ep-on-accent) text-xs font-semibold uppercase tracking-widest px-4 py-2.5 rounded-lg transition-colors mt-4"
      >
        {t("Enregistrer")}
      </button>

      {status === "success" && (
        <div className="animate-slide-up flex items-center gap-2 text-green-400 text-xs font-semibold mt-3">
          <Check size={12} />{" "}{t("Profil mis à jour")}
        </div>
      )}
      {status === "error" && (
        <div className="animate-slide-up flex items-center gap-2 text-red-400 text-xs font-semibold mt-3">
          <AlertCircle size={12} /> {t(errorMsg)}
        </div>
      )}
    </div>
  );
}
