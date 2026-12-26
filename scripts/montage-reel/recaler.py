"""Donne à chaque mot du texte français son vrai instant, même dans une vidéo de 10 minutes.

Une seule écoute par blocs de 40 s saute des phrases entières. Ici on écoute 2 fois par petits blocs, coupés dans les silences,
puis on range le texte français dessus, mot par mot ; un mot entendu par une seule écoute suffit.
"""
import difflib
import re
import subprocess

import numpy as np

from transcrire import D, HZ, cle


def petits_blocs(video, bloc):
    import sherpa_onnx
    son = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", video, "-map", "0:a:0", "-ac", "1", "-ar", str(HZ), "-f", "f32le", "-"], check=True, capture_output=True).stdout, np.float32)
    r = sherpa_onnx.OfflineRecognizer.from_transducer(encoder=str(D / "encoder.int8.onnx"), decoder=str(D / "decoder.int8.onnx"), joiner=str(D / "joiner.int8.onnx"), tokens=str(D / "tokens.txt"), num_threads=4, model_type="nemo_transducer")
    pas, mots, i, vide = HZ // 50, [], 0, np.zeros(HZ // 4, np.float32)
    f = np.sqrt(np.convolve(np.add.reduceat(son ** 2, np.arange(0, len(son), pas)), np.ones(9) / 9, "same") / pas)
    while i < len(son):
        j = min(len(son), i + bloc * HZ)
        if j < len(son):
            a = (j - 4 * HZ) // pas
            j = int(a + np.argmin(f[a:j // pas])) * pas
        s = r.create_stream()
        s.accept_waveform(HZ, np.concatenate([vide, son[i:j], vide]))
        r.decode_stream(s)
        for tok, t in zip(s.result.tokens, s.result.timestamps):
            t = max(i / HZ, i / HZ + t - .25)
            if tok.startswith((" ", "▁")) or not mots or mots[-1]["b"] != i:
                mots.append({"texte": tok.strip(" ▁"), "debut": t, "d": t, "b": i})
            else:
                mots[-1]["texte"] += tok
                if re.search(r"\w", tok):
                    mots[-1]["d"] = t
        i = j
    mots = [m for m in mots if re.search(r"\w", m["texte"])]
    return [{"texte": m["texte"], "debut": round(m["debut"], 2), "fin": round(min(m["d"] + .24, mots[k + 1]["debut"] if k + 1 < len(mots) else 9e9), 2)} for k, m in enumerate(mots)]


def aligner(A, ecoute):
    B, C = [cle(x["texte"]) for x in ecoute], {}

    def pareil(a, b):
        if a == b:
            return 2.
        r = difflib.SequenceMatcher(None, a, b, autojunk=False).ratio()
        return r * 1.5 if r > .5 else -1.
    n, m = len(A), len(B)
    S, T = np.zeros((n + 1, m + 1)), np.zeros((n + 1, m + 1), int)
    S[:, 0], S[0] = -.4 * np.arange(n + 1), -.4 * np.arange(m + 1)
    for i in range(1, n + 1):
        for j in range(1, m + 1):
            k = A[i - 1], B[j - 1]
            if k not in C:
                C[k] = pareil(*k)
            o = S[i - 1, j - 1] + C[k], S[i - 1, j] - .4, S[i, j - 1] - .4
            T[i, j], S[i, j] = int(np.argmax(o)), max(o)
    i, j, pos = n, m, {}
    while i and j:
        if T[i, j] == 0:
            if C[A[i - 1], B[j - 1]] > 0:
                pos[i - 1] = ecoute[j - 1]["debut"], ecoute[j - 1]["fin"]
            i, j = i - 1, j - 1
        elif T[i, j] == 1:
            i -= 1
        else:
            j -= 1
    return pos


def caler(texte, ecoutes):
    A = [cle(x) for x in texte]
    l = [aligner(A, e) for e in ecoutes]
    pos = {i: sorted(q)[len(q) // 2] for i in range(len(A)) if (q := [o[i] for o in l if i in o])}
    ks = sorted(pos)
    for a, b in zip(ks, ks[1:]):
        if pos[b][0] < pos[a][0]:
            pos[b] = pos[a][0] + .02, max(pos[b][1], pos[a][0] + .06)
    fin, n = max(p[1] for p in pos.values()), len(A)
    out, ks = [pos.get(i) for i in range(n)], [-1] + ks + [n]
    for p, q in zip(ks, ks[1:]):  # les mots entendus par personne se partagent le trou
        if q - p > 1:
            t0, t1 = pos[p][1] if p >= 0 else 0., pos[q][0] if q < n else fin
            t1, w = max(t1, t0 + .02), [len(A[x]) + 1.5 for x in range(p + 1, q)]
            c = np.cumsum([0] + w) / sum(w)
            for k, x in enumerate(range(p + 1, q)):
                out[x] = t0 + (t1 - t0) * c[k], t0 + (t1 - t0) * c[k + 1]
    return [{"texte": x, "debut": round(float(a), 2), "fin": round(float(max(b, a + .04)), 2)} for x, (a, b) in zip(texte, out)]
