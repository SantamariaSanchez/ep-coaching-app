"use client";

import { useEffect, useRef } from "react";

const calm = () => document.documentElement.dataset.reduceMotion === "true" || matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Le refus se voit là où on a écrit : les champs font non de la tête, puis le
 *  message dit pourquoi. `attempt` change à chaque essai, même message compris. */
export default function AuthError({ children, attempt }: { children: React.ReactNode; attempt: unknown }) {
  const ref = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (calm()) return;
    ref.current?.closest("form")?.querySelectorAll(".ep-af").forEach((el) => {
      el.animate({ transform: ["none", "translateX(-7px)", "translateX(6px)", "translateX(-4px)", "translateX(2px)", "none"] }, { duration: 380, easing: "ease-out" });
    });
  }, [attempt]);
  return <p ref={ref} className="ep-auth-error" role="alert">{children}</p>;
}
