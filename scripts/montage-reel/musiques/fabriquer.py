"""Fabrique les musiques de fond, une par ambiance, avec ACE-Step (licence MIT, usage commercial permis).

    python fabriquer.py                 fabrique celles qui manquent
    python fabriquer.py malice intime   refait celles-là
    python fabriquer.py finir elan      reprend le dernier son brut de celle-là (graves, passage gardé)
    python fabriquer.py mesurer         recalcule musiques.json sans rien refabriquer

Compter 3 à 5 minutes par musique, sans carte graphique. Le moteur et ses modèles : `installer.sh musique`.
Le résultat est dans le dépôt (.opus), le montage de tous les jours n'a donc jamais besoin de ce fichier.
"""
import json
import os
import pathlib
import subprocess
import sys

import numpy as np

ICI = pathlib.Path(__file__).resolve().parent
ACE = pathlib.Path.home() / ".cache/ep-montage/musique"
SR = 48000
# Sous une voix : peu d'instruments, aucun chant. Mais des médiums, sinon rien ne s'entend sur un téléphone.
FIN = "sparse arrangement that leaves room for a speaking voice, clear acoustic instruments in the middle register, steady gentle intensity, starts immediately without intro, clean modern studio mix, instrumental, no vocals"
SOURD = -15  # en dessous (part du 400 à 4000 Hz, en dB), un téléphone ne rend rien : on baisse les graves
COURT = 16  # secondes sans trou qu'il faut au moins, sinon la boucle s'entend : on recommence
# nom : (ce qu'elle fait ressentir, tempo, tonalité, description). Le tempo donne l'énergie, le mode majeur ou mineur donne l'humeur.
AMBIANCES = {
    "malice": ("sourire en coin, une scène de la vraie vie qu'on reconnaît", 96, "G major", "Playful and warm minimal underscore, soft pizzicato strings, round upright bass, finger snaps, muted felt piano, light brushed drums, wry gentle humor"),
    "tension": ("quelque chose cloche, on va le montrer", 84, "D minor", "Curious and mysterious minimal underscore, soft pizzicato strings, muted felt piano ostinato, round upright bass, light brushed drums, quiet ticking clock, elegant heist story, intriguing and restrained"),
    "espoir": ("ça va aller, une solution simple", 92, "C major", "Warm uplifting lo-fi underscore, soft felt piano motif, gentle plucked guitar, round sub bass, light brushed drums and finger snaps, airy pads, intimate and hopeful"),
    "intime": ("une histoire personnelle, on baisse la voix", 72, "A minor", "Intimate solo felt piano, close soft hammers, warm tape texture, distant cello swell, slow and tender, cinematic documentary underscore"),
    "tranche": ("un avis net, sûr de lui", 98, "E minor", "Confident minimal hip hop underscore, dry deep kick, tight rim shots, deep sub bass, short muted guitar stabs, cool and assured"),
    "clarte": ("on explique, calme et curieux", 88, "F major", "Calm curious lo-fi underscore, warm electric piano chords, soft dusty drums, mellow bass, light vinyl texture, friendly and clear"),
    "elan": ("on se lance, l'énergie monte", 106, "D major", "Uplifting driving underscore, pulsing muted piano chords, soft toms and claps, warm bass, bright airy pads, determined and optimistic"),
    "tendre": ("on te comprend, zéro reproche", 76, "E flat major", "Tender acoustic underscore, fingerpicked nylon guitar, soft warm pads, gentle upright bass, delicate shaker, kind and reassuring"),
    "noel": ("les fêtes, la maison, la famille", 84, "C major", "Cozy winter underscore, celesta and felt piano, soft jingling shaker, warm upright bass, brushed drums, nostalgic family holidays, tender smile"),
    "salle": ("la séance, le mouvement", 112, "F minor", "Sleek minimal deep house groove, soft four on the floor kick, round bassline, muted plucks, crisp light hats, focused workout energy, elegant not aggressive"),
}


def fabriquer(nom, graine=11, duree=56):
    _, bpm, ton, texte = AMBIANCES[nom]
    d = ACE / "essais" / nom
    d.mkdir(parents=True, exist_ok=True)
    for x in d.iterdir():
        x.unlink()
    (d / "r.json").write_text(json.dumps({"lm_model": "acestep-5Hz-lm-1.7B-Q8_0.gguf", "synth_model": "acestep-v15-turbo-Q8_0.gguf", "caption": f"{texte}, {FIN}", "lyrics": "[Instrumental]", "bpm": bpm, "duration": duree, "keyscale": ton, "timesignature": "4", "vocal_language": "unknown", "inference_steps": 8, "guidance_scale": 1.0, "shift": 3.0, "seed": graine, "output_format": "wav16"}))
    for outil, req in (("ace-lm", "r.json"), ("ace-synth", "r0.json")):
        with open(d / f"{outil}.log", "w") as j:
            subprocess.run([ACE / "acestep.cpp/build" / outil, "--models", ACE / "modeles", "--request", req], cwd=d, stdout=j, stderr=j, check=True, env={"ACE_THREADS": str(os.cpu_count()), **os.environ})
    return finir(nom)


def finir(nom):
    """Garde le plus long passage sans trou, baisse les graves s'ils mangent tout. Renvoie la durée gardée."""
    son = max((ACE / "essais" / nom).glob("*.wav"), key=lambda p: p.stat().st_mtime)
    x = lire(son)
    a, z = passage(x)
    baisse = next((g for g in (0, -5, -9, -13, -17) if mediums(lire(son, f"bass=g={g}:f=260:w=.6")) >= SOURD), -17)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(a), "-to", str(z), "-i", son, "-af", f"bass=g={baisse}:f=260:w=.6,alimiter=limit=.9:level=0", "-c:a", "libopus", "-b:a", "96k", "-ar", str(SR), ICI / f"{nom}.opus"], check=True)
    print(f"{nom} : gardé de {a:.1f} à {z:.1f} s, graves {baisse} dB, médiums {mediums(lire(ICI / f'{nom}.opus')):.0f} dB", flush=True)
    return z - a


def lire(p, filtre="anull"):
    return np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", str(p), "-af", filtre, "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"], capture_output=True, check=True).stdout, np.float32).reshape(-1, 2)


def mediums(x):
    """Part de ce qu'un téléphone sait rendre (400 à 4000 Hz), en dB par rapport à tout le morceau."""
    X, f = np.abs(np.fft.rfft(x.mean(1))) ** 2, np.fft.rfftfreq(len(x), 1 / SR)
    return float(10 * np.log10(X[(f > 400) & (f < 4000)].sum() / X.sum() + 1e-9))


def passage(x):
    """Le plus long passage sans demi-seconde presque muette : un fond qui s'arrête tout seul attire l'oreille."""
    m = SR // 2
    e = 20 * np.log10(np.sqrt((x.mean(1)[: len(x) // m * m].reshape(-1, m) ** 2).mean(1)) + 1e-6)
    bord = np.concatenate([[-1], np.where(e < np.median(e) - 18)[0], [len(e)]])
    k = int(np.argmax(np.diff(bord)))
    return float(bord[k] + 1) / 2, float(bord[k + 1]) / 2


TELEPHONE = "highpass=f=250:p=2,highpass=f=250:p=2"  # ce qui reste une fois passé par un petit haut-parleur


def volume(p, filtre="anull"):
    s = subprocess.run(["ffmpeg", "-hide_banner", "-i", p, "-af", f"{filtre},ebur128", "-f", "null", "-"], capture_output=True, text=True).stderr
    return float(s.split("Integrated loudness:")[1].split("I:")[1].split("LUFS")[0])


def mesurer(nom):
    """Tempo réel, 1er temps, volume et énergie de chaque mesure : ce qu'il faut pour caler la musique sur une phrase."""
    x = lire(ICI / f"{nom}.opus").mean(1)
    P, L = 512, 2048
    n = (len(x) - L) // P
    S = np.abs(np.fft.rfft(np.lib.stride_tricks.sliding_window_view(x, L)[::P][:n] * np.hanning(L), axis=1))
    f = np.fft.rfftfreq(L, 1 / SR)
    on = np.maximum(0, np.diff(np.log1p(40 * S), axis=0)).sum(1)
    on = np.maximum(0, on - np.convolve(on, np.ones(43) / 43, "same"))
    grave = np.concatenate([[0], np.maximum(0, np.diff(S[:, f < 150].sum(1)))])[: len(on)]
    dt, vise, best = P / SR, AMBIANCES[nom][1], (-1, 0, 0)
    for b in np.arange(vise * .94, vise * 1.06, .1):
        t = 60 / b / dt
        for ph in np.arange(0, t, .5):
            k = np.round(np.arange(ph, len(on) - 1, t)).astype(int)
            v = on[k].mean()
            if v > best[0]:
                best = (v, b, ph)
    _, b, ph = best
    t = 60 / b / dt
    k = np.round(np.arange(ph, len(on) - 1, t)).astype(int)
    q = max(range(4), key=lambda i: grave[k[i::4]].mean())
    r = np.sqrt(np.convolve(x ** 2, np.ones(4800) / 4800, "same"))
    t0, mes = float((ph + q * t) * dt + L / 2 / SR), 240 / b
    e = [float(20 * np.log10(np.sqrt((x[int(a * SR): int((a + mes) * SR)] ** 2).mean()) + 1e-6)) for a in np.arange(t0, len(x) / SR - mes, mes)]
    return {"sens": AMBIANCES[nom][0], "bpm": round(float(b), 1), "t0": round(t0, 3), "duree": round(len(x) / SR, 2), "lufs": volume(ICI / f"{nom}.opus"), "tel": volume(ICI / f"{nom}.opus", TELEPHONE), "mesures": [round(q, 1) for q in e], "creux": round(float((r > 1e-3).mean()), 2)}


def main():
    a = sys.argv[1:]
    if a[:1] == ["finir"]:
        for nom in a[1:]:
            finir(nom)
    elif a != ["mesurer"]:
        for nom in a or [n for n in AMBIANCES if not (ICI / f"{n}.opus").exists()]:
            for graine in (11, 12, 13):
                if fabriquer(nom, graine) >= COURT:
                    break
                print(f"{nom} : trop court, on recommence", flush=True)
    (ICI / "musiques.json").write_text(json.dumps({n: mesurer(n) for n in AMBIANCES if (ICI / f"{n}.opus").exists()}, ensure_ascii=False, indent=1) + "\n")


if __name__ == "__main__":
    main()
