"use client";

import { useEffect, useState } from "react";
import type { Food } from "@/utils/nutrition";

// La base d'aliments, chargée après l'écran et gardée le temps de la visite.
let base: Food[] = [];
let pending: Promise<Food[]> | null = null;

function loadFoods(): Promise<Food[]> {
  pending ??= fetch("/api/foods")
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
    .then((list: Food[]) => (base = list))
    .catch(() => { pending = null; return base; });
  return pending;
}

export function useAllFoods(): Food[] {
  const [foods, setFoods] = useState(base);
  useEffect(() => {
    let gone = false;
    let retry: ReturnType<typeof setTimeout> | undefined;
    const go = (left: number) => loadFoods().then((list) => {
      if (gone) return;
      if (list.length) setFoods(list);
      else if (left > 0) retry = setTimeout(() => go(left - 1), 3000);
    });
    go(3);
    return () => { gone = true; clearTimeout(retry); };
  }, []);
  return foods;
}
