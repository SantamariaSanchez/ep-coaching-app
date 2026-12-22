"""Transcrit un reel, un temps par mot, au format « mots » de montage.json.

    pip install vosk
    python scripts/montage-reel/transcrire.py reel.mp4 mots.json

Le modèle français (41 Mo) est téléchargé une fois dans ~/.cache/ep-transcription.
Les temps sont fiables, pas l'orthographe : les mots de la salle (leg curl,
logbook, ischios) et la ponctuation se corrigent à la main dans mots.json,
d'après le script du Studio, sans toucher à « debut » et « fin ».
"""
import json
import pathlib
import subprocess
import sys
import zipfile

from vosk import KaldiRecognizer, Model, SetLogLevel

NOM = "vosk-model-small-fr-0.22"
CACHE = pathlib.Path.home() / ".cache" / "ep-transcription"


def modele() -> Model:
    dossier = CACHE / NOM
    if not dossier.exists():
        CACHE.mkdir(parents=True, exist_ok=True)
        archive = CACHE / f"{NOM}.zip"
        subprocess.run(["curl", "-fsS", "-o", str(archive), f"https://alphacephei.com/vosk/models/{NOM}.zip"], check=True)
        with zipfile.ZipFile(archive) as z:
            z.extractall(CACHE)
        archive.unlink()
    return Model(str(dossier))


def main(video: str, sortie: str) -> None:
    SetLogLevel(-1)
    son = subprocess.run(["ffmpeg", "-v", "error", "-i", video, "-ac", "1", "-ar", "16000", "-f", "s16le", "-"], check=True, capture_output=True).stdout
    r = KaldiRecognizer(modele(), 16000)
    r.SetWords(True)
    mots = []
    for i in range(0, len(son), 8000):
        if r.AcceptWaveform(son[i:i + 8000]):
            mots += json.loads(r.Result()).get("result", [])
    mots += json.loads(r.FinalResult()).get("result", [])
    out = [{"texte": m["word"], "debut": round(m["start"], 2), "fin": round(m["end"], 2)} for m in mots]
    pathlib.Path(sortie).write_text("[\n" + ",\n".join("  " + json.dumps(m, ensure_ascii=False) for m in out) + "\n]\n", encoding="utf-8")
    print(f"{sortie} : {len(out)} mots")


if __name__ == "__main__":
    main(*sys.argv[1:3])
