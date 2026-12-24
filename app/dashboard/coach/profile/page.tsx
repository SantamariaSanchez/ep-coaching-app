import { getT } from "@/lib/i18n-server";
import { redirect } from "next/navigation";
import { Settings } from "lucide-react";
import { Group, LinkRow } from "@/components/settings/SettingsRows";
import { getUser, getProfile } from "@/utils/auth";
import { getCommunityPostCount } from "@/utils/community";
import { getClientIntake } from "@/utils/client-intake";
import { saveClientIntake } from "../clients/[id]/intake/actions";
import ProfileHeader from "@/components/profile/ProfileHeader";
import { resolveAvatarUrl } from "@/utils/avatar";
import ProfileEditor from "@/components/profile/ProfileEditor";
import ClientIntakeForm from "@/components/ui/ClientIntakeForm";
import { createAdminClient } from "@/lib/supabase-admin";

export default async function CoachProfilePage() {
  const t = await getT();
  const user = await getUser();
  if (!user) redirect("/");

  const profile = await getProfile(user.id);
  if (!profile) redirect("/");
  if (profile.role === "client") redirect("/dashboard/client/profile");

  const [postCount, avatarSrc, intake, websiteRow] = await Promise.all([
    getCommunityPostCount(user.id),
    resolveAvatarUrl(profile.avatar_url),
    getClientIntake(user.id),
    // Lecture ciblée (pas dans PROFILE_FIELDS, même convention que
    // accepting_new_clients/specializations sur Paramètres) : colonne déjà
    // en base, jamais reliée à aucune UI jusqu'ici.
    createAdminClient().from("profiles").select("website").eq("id", user.id).maybeSingle(),
  ]);

  return (
    <div className="page-transition ep-page-medium" style={{ padding: "16px 16px 96px" }}>
      <ProfileHeader profile={profile} postCount={postCount} avatarSrc={avatarSrc} editable />
      <div className="ep-who-cols">
        <div className="ep-stack">
          <ProfileEditor
            fullName={profile.full_name ?? ""}
            phone={profile.phone}
            bio={profile.bio}
            instagramHandle={profile.instagram_handle}
            website={(websiteRow.data as { website: string | null } | null)?.website ?? null}
          />
          <Group>
            <LinkRow icon={Settings} title={t("Paramètres")} href="/dashboard/coach/parametres" />
          </Group>
        </div>
        <div>
          <div className="ep-sec-head"><h2>{t("Mes infos personnelles")}</h2></div>
          <ClientIntakeForm clientId={user.id} existingIntake={intake} saveClientIntake={saveClientIntake} isSelf />
        </div>
      </div>
    </div>
  );
}
