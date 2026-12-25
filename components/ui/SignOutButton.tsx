"use client";

import { loadSupabase } from "@/lib/supabase-lazy";
import { useRouter } from "next/navigation";

export default function SignOutButton() {
  const router = useRouter();

  async function handleSignOut() {
    const supabase = await loadSupabase();
    await supabase.auth.signOut();
    router.push("/");
    router.refresh();
  }

  return (
    <button
      onClick={handleSignOut}
      className="text-xs font-semibold uppercase tracking-widest text-(--ep-ink)/60 hover:text-(--ep-accent) transition-colors cursor-pointer"
    >
      Déconnexion
    </button>
  );
}
