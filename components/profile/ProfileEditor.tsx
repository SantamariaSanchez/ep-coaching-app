"use client";

import { useRouter } from "next/navigation";
import { AtSign, Globe, Phone, TextQuote, User } from "lucide-react";
import { useT } from "@/components/i18n/I18nProvider";
import { Group, TextRow } from "@/components/settings/SettingsKit";
import { updateMyProfile, type UpdateProfileInput } from "@/utils/profile-actions";
import { safeAction } from "@/lib/safe-action";

/** Une ligne par info. On touche, on écrit, c'est enregistré. */
export default function ProfileEditor({ fullName, phone, bio, instagramHandle, website, title }: {
  fullName: string;
  phone: string | null;
  bio: string | null;
  instagramHandle?: string | null;
  /** Absent : la ligne n'est pas montrée (une cliente n'en a pas besoin). */
  website?: string | null;
  title?: string;
}) {
  const t = useT();
  const router = useRouter();
  const save = (patch: UpdateProfileInput) => async () => {
    const res = await safeAction(() => updateMyProfile(patch));
    if (res.error) return res.error;
    router.refresh();
  };
  return (
    <Group title={title}>
      <TextRow icon={User} title={t("Nom")} value={fullName} placeholder={t("Prénom et nom")} max={80} onSave={(v) => save({ full_name: v })()} />
      <TextRow icon={TextQuote} title={t("Bio")} value={bio ?? ""} side={bio ? t("Modifier") : t("Ajouter")} placeholder={t("Une phrase sur toi")} max={280} multiline onSave={(v) => save({ bio: v })()} />
      <TextRow icon={Phone} title={t("Téléphone")} type="tel" value={phone ?? ""} side={phone || t("Ajouter")} placeholder="06 12 34 56 78" onSave={(v) => save({ phone: v || null })()} />
      <TextRow icon={AtSign} title="Instagram" value={instagramHandle ?? ""} side={instagramHandle || t("Ajouter")} placeholder={t("tonpseudo")} onSave={(v) => save({ instagram_handle: v || null })()} />
      {website !== undefined && <TextRow icon={Globe} title={t("Site")} type="url" value={website ?? ""} side={website?.replace(/^https?:\/\/(www\.)?/, "") || t("Ajouter")} placeholder="https://" onSave={(v) => save({ website: v || null })()} />}
    </Group>
  );
}
