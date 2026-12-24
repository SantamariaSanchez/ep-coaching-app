"use client";

import { useState } from "react";
import { useT } from "@/components/i18n/I18nProvider";

/** 2 vues : les exercices, et les salles où elle les fait (leur matériel trie la liste). */
export default function ExercisesHub({ start, list, gyms }: { start: "list" | "gyms"; list: React.ReactNode; gyms: React.ReactNode }) {
  const t = useT();
  const [tab, setTab] = useState(start);
  const pick = (next: "list" | "gyms") => {
    setTab(next);
    window.history.replaceState(null, "", next === "gyms" ? "?tab=mine" : window.location.pathname);
  };
  return (
    <>
      <div className="ep-seg" role="tablist" style={{ marginBottom: 16 }}>
        <button type="button" role="tab" aria-selected={tab === "list"} onClick={() => pick("list")}>{t("Exercices")}</button>
        <button type="button" role="tab" aria-selected={tab === "gyms"} onClick={() => pick("gyms")}>{t("Mes salles")}</button>
      </div>
      {tab === "list" ? list : gyms}
    </>
  );
}
