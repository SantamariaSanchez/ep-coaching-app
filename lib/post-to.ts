// « Publier » en un seul geste (29/12/2026, « un gros bouton copier et valider,
// aucune appli n'a ça ») : le texte est copié, le bon réseau s'ouvre, le contenu
// se range. LinkedIn et Threads reçoivent le texte déjà écrit dans le lien.
const LINK_MAX = 6000;

export function postUrl(platform: string, text: string): string {
  const filled = encodeURIComponent(text);
  if (platform === "linkedin") return filled.length < LINK_MAX ? `https://www.linkedin.com/feed/?shareActive=true&text=${filled}` : "https://www.linkedin.com/feed/?shareActive=true";
  if (platform === "threads") return filled.length < LINK_MAX ? `https://www.threads.net/intent/post?text=${filled}` : "https://www.threads.net/";
  if (platform === "youtube") return "https://studio.youtube.com/";
  return "https://www.instagram.com/";
}

export function networkName(platform: string): string {
  return platform === "linkedin" ? "LinkedIn" : platform === "threads" ? "Threads" : platform === "youtube" ? "YouTube" : "Instagram";
}

/** Ce que c'est, en un mot, sur une ligne : Reel, YouTube, LinkedIn… */
export function networkLabel(platform: string): string {
  const names: Record<string, string> = { youtube: "YouTube", linkedin: "LinkedIn", threads: "Threads", post_insta: "Post Insta", story_insta: "Story Insta" };
  return names[platform] ?? "Reel";
}

/**
 * LinkedIn : le commentaire qu'il colle lui-même sous son post, un morceau
 * qu'on n'a pas mis dedans. Une 2e façon d'entrer dans la conversation
 * (transcription sur LinkedIn). Jamais de lien.
 */
export function ownComment(p: { platform: string; instagram_caption?: string | null }): string | null {
  const text = (p.instagram_caption ?? "").trim();
  return p.platform === "linkedin" && text && !/https?:\/\/|www\./i.test(text) ? text : null;
}

/** À appeler dans le geste lui-même : Safari refuse la copie et l'ouverture après une attente. */
export function sendToNetwork(platform: string, text: string): void {
  if (text) void navigator.clipboard?.writeText(text).catch(() => {});
  window.open(postUrl(platform, text), "_blank", "noopener");
}
