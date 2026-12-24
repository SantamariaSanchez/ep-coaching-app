import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getUser } from "@/utils/auth";
import { getNotes } from "@/lib/notes";
import NotesApp from "@/components/notes/NotesApp";

export const dynamic = "force-dynamic";

// Bloc-notes, pour tout le monde.
export default async function NotesPage() {
  const user = await getUser();
  if (!user) redirect("/");
  const { notes, tags } = await getNotes(user.id);
  return (
    <Suspense>
      <NotesApp
        initialNotes={notes}
        tags={tags}
        canScript
      />
    </Suspense>
  );
}
