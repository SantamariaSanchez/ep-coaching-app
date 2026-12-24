#!/usr/bin/env python3
"""Cherche de vraies photos sur Wikimedia Commons et les télécharge.
Usage : photo.py "chocolate box" dossier [nombre]
Garde seulement CC0, domaine public et CC BY (usage commercial permis, sans partage à l'identique).
Écrit credits.txt : pour une photo CC BY, l'auteur se cite dans la description du reel."""
import json, os, re, sys, time, urllib.parse, urllib.request

LIBRE = re.compile(r"^(cc0|public domain|pd|cc by \d)", re.I)

def lire(url, essais=8):
    for n in range(essais):
        try:
            r = urllib.request.Request(url, headers={"User-Agent": "video-edit-tool/1.0 (python-urllib)"})
            return urllib.request.urlopen(r, timeout=30).read()
        except Exception as e:
            if n == essais - 1: raise SystemExit(f"Wikimedia ne répond pas : {e}")
            time.sleep(1.5 * (n + 1))

def main():
    if len(sys.argv) < 3: raise SystemExit(__doc__)
    mots, dossier, combien = sys.argv[1], sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 6
    pages = {}
    for droit in ("unrestricted", "attribution"):
        q = urllib.parse.urlencode(dict(action="query", format="json", generator="search", gsrnamespace=6, gsrlimit=30,
            gsrsearch=f"filetype:bitmap haslicense:{droit} {mots}", prop="imageinfo", iiprop="url|size|extmetadata", iiurlwidth=1280))
        pages.update(json.loads(lire("https://commons.wikimedia.org/w/api.php?" + q)).get("query", {}).get("pages", {}))
    os.makedirs(dossier, exist_ok=True)
    credits, n = [], 0
    for p in sorted(pages.values(), key=lambda p: p.get("index", 99)):
        i = p["imageinfo"][0]; m = i.get("extmetadata", {})
        licence = m.get("LicenseShortName", {}).get("value", "")
        if not LIBRE.match(licence) or i["width"] < 1000: continue
        n += 1
        nom = f"{n}{os.path.splitext(urllib.parse.urlparse(i['thumburl']).path)[1].lower()}"
        open(os.path.join(dossier, nom), "wb").write(lire(i["thumburl"]))
        auteur = re.sub(r"<[^>]+>", "", m.get("Artist", {}).get("value", "?")).strip()
        credits.append(f"{nom} | {licence} | {auteur} | {i['descriptionurl']}")
        if n >= combien: break
    open(os.path.join(dossier, "credits.txt"), "w").write("\n".join(credits) + "\n")
    print("\n".join(credits) or "Aucune photo libre trouvée : essayer d'autres mots, en anglais.")

main()
