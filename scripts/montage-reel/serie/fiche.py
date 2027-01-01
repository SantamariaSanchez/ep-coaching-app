"""Lit la fiche d'un reel et cale chaque mot écrit sur la voix.

La fiche dit tout ce qui est dit, une ligne par bloc :
    mot normal   _petit italique   #énorme   *mot fort coloré     « / » empile, « > » passe sur la poitrine, « ! » en tête : changement de plan ; « !+ » : plan serré sur cette phrase (épuré, 2 ou 3 par reel)
    « ~ » colle 2 morceaux qui ne se séparent jamais (200~000~$)
    @format …    ouvre une scène (voir scenes.py), elle dure jusqu'à la ligne vide ou au prochain @
    univers: ticket       la marque (marque.py) : mur, carnet, ticket, bulles, loupe. 1 par reel, choisi d'après le format du compte. Il donne l'accroche, la matière, les couleurs et la musique
    cle: valeur  réglages, avant le premier bloc : titre (étiquette du début ; avec un « *mot » : 1 grande boîte blanche, mots forts en capitales), accent (rose, orange, vert, bleu, jaune, violet, rouge ou #code), style (rien ; chic : tout en blanc sur la poitrine ; epure : pareil en plus petit, mur à peine flou, plus sombre), legende (pastille, rafale, empile, tape, vague, duo : voir legendes.py ; boite : sous-titres en petites étiquettes blanches ; duo : petite ligne en capitales puis LE mot en grande italique colorée), mur (couleur du fond, rien = le vrai mur)
    camps: je garde = les œufs, le riz | je jette = le jus       2 étiquettes tout le reel ; celle dont il parle grandit aux mots donnés
    chapitres: le squat = le premier | le tirage = le deuxième    le numéro et le nom du point en cours, en haut à gauche
    lettres: livre        l'écriture de tout le reel : fine (rien), livre (roman), affiche (capitales serrées), machine (à écrire), main (le mot fort écrit à la main)
    encre: noire          tout s'écrit en noir, sans assombrir l'image : un ciel clair, une veste claire
    place: ciel           les mots et les dessins au-dessus de sa tête, quand il filme d'en bas et que le ciel est vide
    arrivee: allume       la phrase est là, éteinte, et chaque mot s'allume quand il est dit (rien : le mot sort du flou)
    musique: malice       l'ambiance (musiques/musiques.json), « non » pour aucune
    silence: au gratin    la musique se coupe juste avant ces mots, et revient à la phrase d'après
    etouffe: ce matin-là  elle passe derrière une porte à partir de ces mots (le problème) …
    ouvre: avant de mettre … et se rouvre à ceux-là (la solution)
"""
import difflib
import re
import unicodedata

VIDES = set("a ai as au aux avec c ca ce ces cet cette d dans de des donc du elle elles en es est et eux il ils j je l la le les leur lui m ma mais me mes moi mon n ne ni nos notre nous on ont ou par pas plus pour qu quand que qui quoi s sa se ses si son sont sur t ta te tes toi ton tu un une va vas vos votre vous y juste alors aussi bien fait faire etre avoir tout tous toute comme parce".split())


CHIFFRES = dict(zip("deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze quinze seize vingt trente quarante cinquante soixante cent mille".split(), "2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 20 30 40 50 60 100 1000".split()))


def nu(s):
    s = unicodedata.normalize("NFD", s.lower().replace("œ", "oe").replace("’", "'"))
    return re.sub(r"[^a-z0-9%]", "", "".join(q for q in s if not unicodedata.combining(q)))


def caler(ecrits, mots):
    """Donne à chaque mot écrit l'instant où il est entendu. Un mot mal entendu prend la place de son voisin."""
    a, b = [nu(x) for x in ecrits], [nu(CHIFFRES.get(m["texte"].lower().strip(".,;:!?"), m["texte"])) for m in mots]
    t = [None] * len(a)
    oublis, corriges = [], []
    for op, i, j, k, l in difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes():
        if op == "equal":
            for q in range(j - i):
                t[i + q] = (mots[k + q]["debut"], mots[k + q]["fin"])
        elif op == "replace":
            d, f = mots[k]["debut"], mots[l - 1]["fin"]
            for q in range(j - i):
                t[i + q] = (d + (f - d) * q / (j - i), d + (f - d) * (q + 1) / (j - i))
            corriges.append(f"« {' '.join(m['texte'] for m in mots[k:l])} » écrit « {' '.join(ecrits[i:j])} » à {d:.1f} s")
        elif op == "insert":
            oublis.append(f"« {' '.join(m['texte'] for m in mots[k:l])} » à {mots[k]['debut']:.1f} s")
    for i, v in enumerate(t):
        if v is None:
            av = next((t[q][1] for q in range(i - 1, -1, -1) if t[q]), 0.)
            t[i] = (max(0, av - .06), av)
            corriges.append(f"« {ecrits[i]} » n'est pas entendu, à {av:.1f} s")
    return t, oublis, corriges


def lire(texte, mots):
    regl, blocs, scenes, ouverte = {"univers": "", "accent": "", "accent2": "", "titre": "", "mur": "", "style": "", "musique": "", "silence": "", "etouffe": "", "ouvre": "", "legende": "blanc", "jusque": "", "camps": "", "chapitres": "", "lettres": "fine", "arrivee": "", "encre": "", "place": ""}, [], [], None
    for n, l in enumerate(texte.splitlines(), 1):
        l = l.strip()
        if l.startswith("//"):
            continue
        if not l:
            ouverte = None
        elif not blocs and not l.startswith("@") and re.match(r"^(univers|titre|accent2?|mur|style|musique|silence|etouffe|ouvre|legende|jusque|camps|chapitres|lettres|arrivee|encre|place) ?:", l):
            k, v = l.split(":", 1)
            regl[k.strip()] = v.split(" //")[0].strip()
        elif l.startswith("@"):
            nom, _, reste = l[1:].partition(" ")
            ouverte = {"nom": nom, "arg": reste.strip(), "ligne": n, "blocs": []}
            scenes.append(ouverte)
        else:
            b = {"coupe": l.startswith("!"), "serre": l.startswith("!+"), "scene": ouverte, "parts": []}
            for p in l.lstrip("!+ ").split(">"):
                li = []
                for q in filter(None, (x.strip() for x in p.split("/"))):
                    st = q[0] if q[0] in "_#*" else "n"
                    q = (q if st == "n" else q[1:]).strip()
                    if ouverte:
                        # Sous une scène, la marque vaut pour le mot qui la porte, pas pour toute la ligne.
                        w = [(st if i == 0 else m[0] if m[0] in "#*" else "n", m.lstrip("#*_")) for i, m in enumerate(q.split())]
                        li.append({"st": "n", "mots": [m.replace("~", " ") for _, m in w], "marques": [x for x, _ in w]})
                    else:
                        w, marque = q.split(), []
                        for i, m in enumerate(w):  # une marque au milieu vaut pour son mot, et pour la fin de la ligne si elle est courte : « en *surplus calorique »
                            marque.append(st if st != "n" else m[0] if m[0] in "#*" else marque[-1] if marque and marque[-1] != "n" and len(w) - marque.index(marque[-1]) <= 3 else "n")
                        li.append({"st": st, "mots": [(m.lstrip("#*_") or m).replace("~", " ") for m in w], "marques": marque})
                if li:
                    b["parts"].append(li)
            blocs.append(b)
            if ouverte:
                ouverte["blocs"].append(b)
    from marque import univers
    if not univers(regl):  # un reel d'avant la marque se refait à l'identique
        regl["accent"], regl["accent2"] = regl["accent"] or "#FF2D87", regl["accent2"] or "#FFC53D"
    tous = [(g, i) for b in blocs for p in b["parts"] for g in p for i in range(len(g["mots"]))]
    t, oublis, corriges = caler([g["mots"][i] for g, i in tous], mots)
    for g, _ in tous:
        g["t"] = []
    for (g, _), v in zip(tous, t):
        g["t"].append(v)
    for b in blocs:
        b["a"] = b["parts"][0][0]["t"][0][0]
        b["fin"] = b["parts"][-1][-1]["t"][-1][1]
    for i, b in enumerate(blocs):
        b["z"] = min(blocs[i + 1]["a"] if i + 1 < len(blocs) else 1e9, b["fin"] + 1.1)
    for s in scenes:
        if not s["blocs"]:
            raise SystemExit(f"Ligne {s['ligne']} : la scène @{s['nom']} n'a aucun texte dessous.")
        s["a"], s["z"] = s["blocs"][0]["a"], s["blocs"][-1]["z"]
        if s is scenes[0] and s["a"] < .3:
            s["a"] = 0.  # l'accroche est là dès la toute 1re image, celle qu'on voit avant de lancer
        s["dits"] = [(nu(m), v[0]) for b in s["blocs"] for p in b["parts"] for g in p for m, v in zip(g["mots"], g["t"])]
    return regl, blocs, scenes, oublis, corriges


def brouillon(mots, titre=""):
    """Une première fiche complète, à corriger : coupes aux silences, un mot fort par bloc."""
    phrases, q = [], []
    for i, m in enumerate(mots):
        q.append(m["texte"])
        trou = mots[i + 1]["debut"] - m["fin"] if i + 1 < len(mots) else 9
        if m["texte"][-1] in ".?!" or trou > .34 or len(q) >= 7 or (len(q) >= 4 and (m["texte"][-1] == "," or nu(mots[i + 1]["texte"]) in VIDES and nu(m["texte"]) not in VIDES)):
            phrases.append((q, m["texte"][-1] in ".?!"))
            q = []
    out, forts, debut = [f"titre: {titre}", "accent: rose", ""], 0, True
    for q, fin in phrases:
        w = [x.strip(".,;:!") for x in q]
        w = [CHIFFRES.get(x.lower(), x) for x in w if x]
        k = max(range(len(w)), key=lambda i: (len(nu(w[i])) + (30 if nu(w[i]).isdigit() else 0)) * (nu(w[i]) not in VIDES) + i * .1)
        av, ap, l = w[:k], w[k + 1:], []
        if av:
            m = (len(av) + 1) // 2 if len(av) > 3 else len(av)
            l += [" ".join(av[:m])] + (["_" + " ".join(av[m:])] if av[m:] else [])
        l.append(("*" if forts % 2 else "#") + w[k])
        forts += 1
        out.append(("! " if debut else "") + " / ".join(l) + (" > _" + " ".join(ap) if ap else ""))
        debut = fin
    return "\n".join(out) + "\n"
