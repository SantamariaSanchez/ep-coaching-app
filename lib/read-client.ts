/** Lecture depuis le navigateur (app/api/read). Rejette si la réponse est mauvaise. */
export async function readData<T>(what: "checks" | "mealTimes" | "day" | "appearance" | "pantry" | "notes", params: Record<string, string> = {}): Promise<T> {
  const res = await fetch(`/api/read?${new URLSearchParams({ what, ...params })}`);
  if (!res.ok) throw new Error(`Lecture ${what} : ${res.status}`);
  return res.json() as Promise<T>;
}
