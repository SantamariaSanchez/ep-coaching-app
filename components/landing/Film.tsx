"use client";

import { useRef, useState } from "react";
import { Play } from "lucide-react";

/** La vidéo de l'accueil : couchée sur ordinateur, debout sur téléphone. Rien ne se charge avant l'appui. */
export default function Film() {
  const [on, setOn] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const play = () => {
    setOn(true);
    void video.current?.play();
  };
  return (
    <div className="lp-film-c" data-on={on || undefined}>
      <video ref={video} controls playsInline preload="none" aria-label="Vidéo de présentation de l'appli EP Coaching, avec tout le texte à l'écran">
        <source src="/video/ep-coaching-v5-haut.mp4" type="video/mp4" media="(max-width: 720px)" />
        <source src="/video/ep-coaching-v5.mp4" type="video/mp4" />
      </video>
      {!on && (
        <button type="button" onClick={play}>
          <picture>
            <source srcSet="/video/ep-coaching-v5-haut.webp" media="(max-width: 720px)" width={720} height={1280} />
            { }
            <img src="/video/ep-coaching-v5.webp" alt="" width={1280} height={720} loading="lazy" />
          </picture>
          <span>
            <Play size={20} fill="currentColor" strokeWidth={0} aria-hidden /> Voir la vidéo, 1 min 20
          </span>
        </button>
      )}
    </div>
  );
}
