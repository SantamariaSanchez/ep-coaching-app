"use client";

// Enregistrer sans qu'on le sente (24/12/2026, « comme dans Notion ») : l'écran
// change tout de suite, les écritures partent l'une après l'autre. Avant, un
// 2e déplacement fait pendant le 1er enregistrement était perdu, et une page
// relue trop tôt remettait le bloc à son ancienne place.

import { useCallback, useEffect, useRef, useState } from "react";
import type { ScheduleBlock } from "@/utils/agenda";
import { applyHidden, applyOps, draftBlock, isEmptyOps, remapOps, undoOps, type AgendaOps } from "@/lib/agenda-bulk";
import type { AgendaActions } from "@/components/agenda/types";

let drafts = 0;
/** Identifiant provisoire d'un bloc montré avant la réponse de la base. */
export const isDraft = (id: string) => id.startsWith("tmp-");

type Apply = AgendaActions["applyAgendaOps"];

export function useAgendaOps({ initial, initialHidden, readAt, apply, onError, onSaved }: {
  initial: ScheduleBlock[];
  initialHidden: string[];
  readAt: number;
  apply: Apply;
  onError: (message: string) => void;
  /** Les blocs créés ont maintenant leur vrai identifiant. */
  onSaved: (ids: Map<string, string>) => void;
}) {
  const [blocks, setBlocks] = useState(initial);
  const [hidden, setHidden] = useState(initialHidden);
  const live = useRef(initial);
  const liveHidden = useRef(initialHidden);
  const pending = useRef(0);
  const savedAt = useRef(0);
  const ids = useRef(new Map<string, string>());
  const chain = useRef<Promise<unknown>>(Promise.resolve());

  const write = useCallback((next: ScheduleBlock[]) => { live.current = next; setBlocks(next); }, []);
  const writeHidden = useCallback((next: string[]) => { liveHidden.current = next; setHidden(next); }, []);

  const hiddenKey = JSON.stringify(initialHidden);
  useEffect(() => {
    // Une page lue avant la dernière modification n'a pas raison sur l'écran.
    if (pending.current > 0 || readAt < savedAt.current) return;
    live.current = initial;
    liveHidden.current = JSON.parse(hiddenKey) as string[];
    setBlocks(live.current);
    setHidden(liveHidden.current);
  }, [initial, readAt, hiddenKey]);

  /** Applique, enregistre, et rend de quoi revenir en arrière. */
  const commit = useCallback((ops: AgendaOps): { undo: AgendaOps; added: string[] } | null => {
    if (!apply || isEmptyOps(ops)) return null;
    const before = live.current;
    const created = ops.add.map((d) => draftBlock(d, `tmp-${++drafts}`));
    const added = created.map((c) => c.id);
    const undo = undoOps(before, ops, added);
    const gone = new Set(ops.remove);
    write(applyOps(before, ops, created));
    writeHidden(applyHidden(liveHidden.current, ops));
    pending.current++;
    chain.current = chain.current.then(async () => {
      const res = await apply(remapOps(ops, ids.current, isDraft)).catch(() => ({ error: "Connexion perdue, réessaie." }) as Awaited<ReturnType<NonNullable<Apply>>>);
      pending.current--;
      if (res.error || !res.blocks) {
        write(applyOps(live.current, { ...undo, add: [] }, before.filter((b) => gone.has(b.id))));
        writeHidden(applyHidden(liveHidden.current, undo));
        onError(res.error ?? "Erreur.");
        return;
      }
      savedAt.current = res.at ?? Date.now();
      if (!res.blocks.length) return;
      const real = new Map<string, string>();
      res.blocks.forEach((b, i) => { if (added[i]) { real.set(added[i], b.id); ids.current.set(added[i], b.id); } });
      // Seul l'identifiant change : le bloc a pu bouger encore depuis.
      write(live.current.map((b) => (real.has(b.id) ? { ...b, id: real.get(b.id)! } : b)));
      onSaved(real);
    });
    return { undo, added };
  }, [apply, onError, onSaved, write, writeHidden]);

  /** Blocs venus d'une autre écriture (semaine construite, journée type). */
  const replace = useCallback((change: (prev: ScheduleBlock[]) => ScheduleBlock[]) => write(change(live.current)), [write]);
  const current = useCallback(() => live.current, []);
  return { blocks, hidden, commit, replace, current };
}
