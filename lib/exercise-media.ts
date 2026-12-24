import { createClientSupabase } from "@/lib/supabase-client";

const KINDS = {
  image: { bucket: "exercise-images", max: 8, ext: "jpg", type: "image/jpeg", big: "Photo trop lourde (8 Mo maximum).", bad: "Choisis une image." },
  video: { bucket: "exercise-videos", max: 150, ext: "mp4", type: "video/mp4", big: "Vidéo trop lourde (150 Mo maximum).", bad: "Choisis une vidéo." },
} as const;

/** Photo ou vidéo d'un exercice. Le poids se vérifie avant l'envoi : sinon elle attend pour rien. */
export async function uploadExerciseMedia(file: File, kind: keyof typeof KINDS): Promise<{ url?: string; error?: string }> {
  const k = KINDS[kind];
  if (!file.type.startsWith(`${kind}/`)) return { error: k.bad };
  if (file.size > k.max * 1024 * 1024) return { error: k.big };
  try {
    const bucket = createClientSupabase().storage.from(k.bucket);
    const path = `${Date.now()}-${Math.random().toString(36).slice(2)}.${(file.name.split(".").pop() || k.ext).toLowerCase()}`;
    const { error } = await bucket.upload(path, file, { contentType: file.type || k.type, upsert: false });
    if (error) return { error: "L'envoi n'a pas marché. Réessaie." };
    return { url: bucket.getPublicUrl(path).data.publicUrl };
  } catch {
    return { error: "L'envoi n'a pas marché. Réessaie." };
  }
}
