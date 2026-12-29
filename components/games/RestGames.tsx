"use client";

import { useCallback, useEffect, useState } from "react";
import { useT } from "@/components/i18n/I18nProvider";
import Sheet from "@/components/ui/Sheet";
import PlateStack from "@/components/games/PlateStack";
import Reflex from "@/components/games/Reflex";
import Memory from "@/components/games/Memory";
import { REST_GAMES, isBetter, type RestGame } from "@/lib/rest-games";
import { formatClockSeconds } from "@/lib/live-session";
import { findSurprise } from "@/lib/find-surprise";

// La salle de jeux du temps de repos : 3 jeux d'un pouce, ton record sur ce
// téléphone. Le repos reste le patron : le temps qui reste est en haut, et
// quand il est fini, le jeu s'arrête.

const KEY = "ep-jeux-v1";
interface Saved { last?: RestGame; best: Partial<Record<RestGame, number>> }
function read(): Saved {
  try { const s = JSON.parse(localStorage.getItem(KEY) ?? "null"); return s && typeof s === "object" ? { last: s.last, best: s.best ?? {} } : { best: {} }; } catch { return { best: {} }; }
}

export default function RestGames({ endsAt, onClose }: { /** Fin du repos. Sans : on joue librement. */ endsAt?: number; onClose: () => void }) {
  const t = useT();
  const [saved, setSaved] = useState(read);
  const [game, setGame] = useState<RestGame>(() => REST_GAMES.find((g) => g.id === saved.last)?.id ?? "disques");
  const [record, setRecord] = useState(false);
  const [left, setLeft] = useState(() => (endsAt ? Math.ceil((endsAt - Date.now()) / 1000) : 1));
  useEffect(() => {
    if (!endsAt) return;
    const id = setInterval(() => setLeft(Math.ceil((endsAt - Date.now()) / 1000)), 250);
    return () => clearInterval(id);
  }, [endsAt]);
  const over = !!endsAt && left <= 0;

  const keep = (next: Saved) => { setSaved(next); try { localStorage.setItem(KEY, JSON.stringify(next)); } catch {} };
  const pick = (id: RestGame) => { setGame(id); setRecord(false); keep({ ...saved, last: id }); };
  const onScore = useCallback((id: RestGame, score: number) => {
    const cur = read();
    const better = isBetter(id, score, cur.best[id] ?? null);
    setRecord(better && cur.best[id] !== undefined);
    if (better) {
      const next = { ...cur, last: id, best: { ...cur.best, [id]: score } };
      setSaved(next);
      try { localStorage.setItem(KEY, JSON.stringify(next)); } catch {}
    }
    if (id === "disques" && score >= 10) findSurprise("dix_disques");
    if (id === "reflexe" && score > 0 && score < 280) findSurprise("eclair");
    if (id === "memoire" && score >= 8) findSurprise("elephant");
  }, []);

  const best = saved.best[game];
  const now = REST_GAMES.find((g) => g.id === game)!;
  const props = { stopped: over, onScore: (n: number) => onScore(game, n), onPlay: () => setRecord(false) };
  return (
    <Sheet label={t("Mini-jeux")} onClose={onClose}>
      <div className="ep-game-head">
        <h2>{endsAt ? <span data-over={over || undefined}>{over ? t("C'est reparti") : formatClockSeconds(left)}</span> : t("La salle de jeux")}</h2>
        {best !== undefined && <small data-new={record || undefined}>{t(record ? "Nouveau record" : "Record")} : {best}{game === "reflexe" ? " ms" : ""}</small>}
      </div>
      <div className="ep-seg" role="tablist" aria-label={t("Jeu")}>
        {REST_GAMES.map((g) => <button key={g.id} type="button" role="tab" aria-selected={g.id === game} onClick={() => pick(g.id)}>{t(g.label)}</button>)}
      </div>
      <div className="ep-game" data-over={over || undefined}>
        {game === "disques" ? <PlateStack {...props} how={t(now.how)} /> : game === "reflexe" ? <Reflex {...props} how={t(now.how)} /> : <Memory {...props} how={t(now.how)} />}
        {over && <button type="button" className="ep-game-over" onClick={onClose}><strong>{t("Repos fini")}</strong><span className="ep-btn-primary">{t("À ma série")}</span></button>}
      </div>
    </Sheet>
  );
}
export interface GameProps { stopped: boolean; how: string; onScore: (score: number) => void; onPlay: () => void }
