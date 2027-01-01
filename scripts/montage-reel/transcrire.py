"""Transcrit un reel : un temps par mot, prêt pour montage.json.

    ~/.cache/ep-montage/venv/bin/python scripts/montage-reel/transcrire.py reel.mp4 mots.json [script.txt]

Avec le script du Studio, l'orthographe et les chiffres du script remplacent ce
qui a été mal entendu. Un passage improvisé reste tel qu'il est dit. Les
différences sont affichées : les relire, puis corriger « texte » à la main,
jamais « debut » ni « fin ».
"""
import difflib
import json
import pathlib
import re
import subprocess
import sys
import unicodedata

import numpy as np
import sherpa_onnx

D = pathlib.Path.home() / ".cache/ep-montage/modeles/sherpa-onnx-nemo-parakeet-tdt-0.6b-v3-int8"
HZ = 16000
BLOC = 40  # secondes ; on coupe au moment le plus calme juste avant


def entendre(video: str, bloc: int = BLOC) -> list[dict]:
    son = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", video, "-map", "0:a:0", "-ac", "1", "-ar", str(HZ), "-f", "f32le", "-"], check=True, capture_output=True).stdout, np.float32)
    r = sherpa_onnx.OfflineRecognizer.from_transducer(encoder=str(D / "encoder.int8.onnx"), decoder=str(D / "decoder.int8.onnx"), joiner=str(D / "joiner.int8.onnx"), tokens=str(D / "tokens.txt"), num_threads=4, model_type="nemo_transducer")
    pas = HZ // 50
    force = np.sqrt(np.convolve(np.add.reduceat(son**2, np.arange(0, len(son), pas)), np.ones(9) / 9, "same") / pas)
    mots, i = [], 0
    while i < len(son):
        j = min(len(son), i + bloc * HZ)
        if j < len(son):
            a = (j - min(8, bloc // 2) * HZ) // pas
            j = int(a + np.argmin(force[a:j // pas])) * pas
        s = r.create_stream()
        s.accept_waveform(HZ, son[i:j])
        r.decode_stream(s)
        t0 = i / HZ
        for tok, t in zip(s.result.tokens, s.result.timestamps):
            t = t0 + float(t)
            if tok.startswith((" ", "▁")) or not mots:
                mots.append({"texte": tok.strip(" ▁"), "debut": t, "dernier": t})
            else:
                mots[-1]["texte"] += tok
                if re.search(r"\w", tok):
                    mots[-1]["dernier"] = t
        i = j
    mots = [m for m in mots if re.search(r"\w", m["texte"])]
    for k, m in enumerate(mots):
        suite = mots[k + 1]["debut"] if k + 1 < len(mots) else len(son) / HZ
        m["fin"] = min(suite, m["dernier"] + 0.24)
    return [{"texte": m["texte"], "debut": round(m["debut"], 2), "fin": round(max(m["fin"], m["debut"] + 0.04), 2)} for m in mots]


def francais(video: str) -> str:
    """La même voix, écoutée par un modèle à qui on dit que c'est du français : plus de mots anglais. Il donne le texte, l'autre donne les instants."""
    d = pathlib.Path.home() / ".cache/ep-montage/modeles/sherpa-onnx-whisper-turbo"
    if not d.exists():
        return ""
    son = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", video, "-map", "0:a:0", "-ac", "1", "-ar", str(HZ), "-f", "f32le", "-"], check=True, capture_output=True).stdout, np.float32)
    global _fr
    if "_fr" not in globals():
        _fr = sherpa_onnx.OfflineRecognizer.from_whisper(encoder=str(d / "turbo-encoder.int8.onnx"), decoder=str(d / "turbo-decoder.int8.onnx"), tokens=str(d / "turbo-tokens.txt"), language="fr", task="transcribe", num_threads=4)
    r = _fr
    pas, i, out = HZ // 50, 0, []
    force = np.sqrt(np.convolve(np.add.reduceat(son**2, np.arange(0, len(son), pas)), np.ones(9) / 9, "same") / pas)
    while i < len(son):
        j = min(len(son), i + 18 * HZ)
        if j < len(son):
            a = (j - 8 * HZ) // pas
            j = int(a + np.argmin(force[a:j // pas])) * pas
        s = r.create_stream()
        s.set_option("max_tokens_per_second", "14")
        s.accept_waveform(HZ, np.concatenate([son[i:j], np.zeros(HZ // 2, np.float32)]))
        r.decode_stream(s)
        out.append(s.result.text.strip())
        i = j
    return " ".join(out)


def cle(s: str) -> str:
    s = unicodedata.normalize("NFD", s.lower().replace("œ", "oe"))
    return re.sub(r"[^a-z0-9]", "", "".join(c for c in s if not unicodedata.combining(c)))


NOMBRE = re.compile(r"^(zero|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|onze|douze|treize|quatorze|quinze|seize|vingt|trente|quarante|cinquante|soixante|cent|cents|mille|et|un|pour)+$")


def corriger(mots: list[dict], script: str) -> list[dict]:
    vrais = [w for w in re.sub(r"[«»\"“”()]", " ", script).split() if cle(w)]
    out = []
    for op, a, b, c, d in difflib.SequenceMatcher(None, [cle(m["texte"]) for m in mots], [cle(w) for w in vrais], autojunk=False).get_opcodes():
        dits, ecrits = mots[a:b], vrais[c:d]
        if op == "equal":
            out += [{**m, "texte": w} for m, w in zip(dits, ecrits)]
            continue
        x, y = "".join(cle(m["texte"]) for m in dits), "".join(cle(w) for w in ecrits)
        nombre = bool(y) and bool(NOMBRE.match(x)) and any(ch.isdigit() for ch in y)
        if op == "replace" and (nombre or difflib.SequenceMatcher(None, x, y).ratio() >= 0.55):
            t0, t1 = dits[0]["debut"], dits[-1]["fin"]
            if len(dits) == len(ecrits):
                out += [{**m, "texte": w} for m, w in zip(dits, ecrits)]
            else:
                tot, p = sum(len(w) for w in ecrits), 0
                for w in ecrits:
                    out.append({"texte": w, "debut": round(t0 + (t1 - t0) * p / tot, 2), "fin": round(t0 + (t1 - t0) * (p + len(w)) / tot, 2)})
                    p += len(w)
            print(f"  corrigé  {t0:6.2f} s  {' '.join(m['texte'] for m in dits)} -> {' '.join(ecrits)}")
        else:
            out += dits
            quand = dits[0]["debut"] if dits else (mots[a]["debut"] if a < len(mots) else mots[-1]["fin"])
            print(f"  à relire {quand:6.2f} s  dit « {' '.join(m['texte'] for m in dits)} », écrit « {' '.join(ecrits)} »")
    return out


def main(video: str, sortie: str, script: str | None = None) -> None:
    mots = entendre(video)
    if script:
        mots = corriger(mots, pathlib.Path(script).read_text(encoding="utf-8"))
    pathlib.Path(sortie).write_text("[\n" + ",\n".join("  " + json.dumps(m, ensure_ascii=False) for m in mots) + "\n]\n", encoding="utf-8")
    print(f"{sortie} : {len(mots)} mots, de {mots[0]['debut']} à {mots[-1]['fin']} s" if mots else "Aucune parole entendue")
    print(" ".join(m["texte"] for m in mots))


if __name__ == "__main__":
    main(*sys.argv[1:4])
