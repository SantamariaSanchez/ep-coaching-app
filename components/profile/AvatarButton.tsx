"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ui/ConfirmDialogProvider";
import { uploadAvatar } from "@/utils/profile-actions";
import { safeAction } from "@/lib/safe-action";

/** Toucher sa photo ouvre la galerie : choisie, elle est déjà en place. */
export default function AvatarButton({ children }: { children: React.ReactNode }) {
  const t = useT();
  const toast = useToast();
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);

  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setPreview(URL.createObjectURL(file));
    const data = new FormData();
    data.append("file", file);
    const res = await safeAction(() => uploadAvatar(data));
    if (res.error) { setPreview(null); toast(t(res.error), { error: true }); return; }
    toast(t("Photo changée"));
    router.refresh();
  }

  return (
    <button type="button" className="ep-who-face" aria-label={t("Changer ma photo")} onClick={() => input.current?.click()}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {preview ? <img src={preview} alt="" /> : children}
      <i aria-hidden><Camera size={17} strokeWidth={2} /></i>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => void pick(e)} />
    </button>
  );
}
