#!/usr/bin/env python3
"""Fabrique les données de l'application et la version en un seul fichier.

    python outils/construire.py            # contenu/ -> data/questions.json et data/labs.json
    python outils/construire.py --fichier  # + ccna1-trainer.html, à ouvrir d'un double-clic
    python outils/construire.py --verifier # échoue si data/ n'est pas à jour
"""
from __future__ import annotations

import base64
import ipaddress
import json
import random
import re
import sys
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
CONTENU, DONNEES = RACINE / "contenu", RACINE / "data"
NIVEAUX = ("facile", "moyen", "difficile")
BLOCS = [
    ("b1", "Bilan 1", "Bases du réseau et communications", (1, 2, 3)),
    ("b2", "Bilan 2", "Couche physique et Ethernet", (4, 5, 6, 7)),
    ("b3", "Bilan 3", "Couche réseau et routeur", (8, 9, 10)),
    ("b4", "Bilan 4", "Adressage IPv4, IPv6 et ICMP", (11, 12, 13)),
    ("b5", "Bilan 5", "Transport et applications", (14, 15)),
    ("b6", "Bilan 6", "Sécurité et petit réseau", (16, 17)),
]


# --- Questions rédigées ---------------------------------------------------

def lire_questions(chemin: Path) -> list[dict]:
    """Format : « ## niveau | énoncé », puis + bonne, - mauvaise, > explication."""
    module, questions = int(chemin.stem), []
    for n, ligne in enumerate(chemin.read_text(encoding="utf-8").splitlines(), 1):
        ligne = ligne.rstrip()
        if not ligne:
            continue
        signe, texte = ligne[0], ligne[2:].strip()
        if ligne.startswith("## "):
            niveau, _, enonce = ligne[3:].partition("|")
            questions.append({"module": module, "niveau": niveau.strip(), "q": enonce.strip(), "choix": [], "exp": "", "ou": f"{chemin.name}:{n}"})
        elif not questions or signe not in "+->":
            raise ValueError(f"{chemin.name}:{n} : ligne non reconnue")
        elif signe == ">":
            questions[-1]["exp"] = texte
        else:
            questions[-1]["choix"].append((signe == "+", texte))
    return questions


# --- Questions calculées --------------------------------------------------

def _qcm(alea: random.Random, module: int, niveau: str, q: str, bonne: str, fausses: list[str], exp: str) -> dict:
    fausses = list(dict.fromkeys(f for f in fausses if f != bonne))[:3]
    choix = [(True, bonne), *((False, f) for f in fausses)]
    alea.shuffle(choix)
    return {"module": module, "niveau": niveau, "q": q, "choix": choix, "exp": exp, "ou": q}


def conversions(a: random.Random):
    for v in a.sample(range(17, 250), 4):
        b = f"{v:08b}"
        poids = " + ".join(str(1 << (7 - i)) for i, bit in enumerate(b) if bit == "1")
        yield _qcm(a, 5, "facile", f"Quelle est la valeur décimale de `{b}` ?", str(v), [str(v ^ m) for m in (1, 8, 32, 64)], f"{poids} = {v}.")
    for v in a.sample(range(17, 250), 3):
        yield _qcm(a, 5, "moyen", f"Comment s'écrit {v} en binaire sur 8 bits ?", f"`{v:08b}`", [f"`{v ^ m:08b}`" for m in (2, 4, 16, 64)],
                   "On retire les puissances de 2 de la plus grande à la plus petite : " + " + ".join(str(1 << i) for i in range(7, -1, -1) if v >> i & 1) + f" = {v}.")
    for v in a.sample([x for x in range(160, 255) if x % 16 > 9], 3):
        yield _qcm(a, 5, "difficile", f"Quelle est la valeur décimale de l'octet hexadécimal `{v:02X}` ?", str(v), [str(v - 16), str(v + 1 if v < 255 else v - 1), str((v % 16) * 16 + v // 16), str(v - 6)],
                   f"{v >> 4:X} vaut {v >> 4} et {v & 15:X} vaut {v & 15} : {v >> 4} × 16 + {v & 15} = {v}.")


def sous_reseaux(a: random.Random):
    for p in (22, 26, 28, 29):
        h = 2 ** (32 - p) - 2
        yield _qcm(a, 11, "facile" if p > 24 else "moyen", f"Combien d'hôtes peut-on adresser dans un sous-réseau /{p} ?", str(h), [str(h + 2), str(h // 2), str(h * 2 + 2)], f"Il reste {32 - p} bits pour les hôtes : 2^{32 - p} − 2 = {h}.")
    for p in (20, 23, 25, 27):
        m = str(ipaddress.ip_network(f"0.0.0.0/{p}").netmask)
        autres = [str(ipaddress.ip_network(f"0.0.0.0/{x}").netmask) for x in (p - 1, p + 1, p + 2)]
        yield _qcm(a, 11, "facile", f"Quel masque correspond à /{p} ?", m, autres, f"{p} bits à 1 à partir de la gauche : {m}.")
    for p in (19, 26, 27, 28, 29, 30):
        ip = ipaddress.ip_interface(f"{a.choice(['10.12.', '172.21.', '192.168.'])}{a.randrange(1, 200)}.{a.randrange(70, 250)}/{p}")
        r = ip.network
        if ip.ip in (r.network_address, r.broadcast_address):
            ip = ipaddress.ip_interface(f"{r.network_address + 1}/{p}")
        t = r.num_addresses
        yield _qcm(a, 11, "moyen", f"À quel sous-réseau appartient l'hôte {ip} ?", str(r.network_address), [str(r.network_address + t), str(r.network_address - t), str(r.network_address + t // 2)],
                   f"Les blocs /{p} avancent de {t if p >= 24 else t // 256} dans l'octet {4 if p >= 24 else 3}. Celui-ci va de {r.network_address} à {r.broadcast_address}.")
        yield _qcm(a, 11, "difficile", f"Quelle est l'adresse de diffusion du sous-réseau de {ip} ?", str(r.broadcast_address), [str(r.broadcast_address - 1), str(r.broadcast_address + t), str(r.broadcast_address - t)],
                   f"Le réseau est {r}. La diffusion est la dernière adresse du bloc : {r.broadcast_address}.")
    for besoin in (13, 45, 120, 260):
        bits = next(b for b in range(2, 17) if 2 ** b - 2 >= besoin)
        yield _qcm(a, 11, "moyen", f"Quel est le plus petit sous-réseau capable d'accueillir {besoin} hôtes ?", f"/{32 - bits}", [f"/{33 - bits}", f"/{31 - bits}", f"/{30 - bits}"],
                   f"2^{bits} − 2 = {2 ** bits - 2} suffit, 2^{bits - 1} − 2 = {2 ** (bits - 1) - 2} non : il faut {bits} bits d'hôte.")


def ipv6(a: random.Random):
    def h(n: int) -> str:
        return "".join(a.choice("123456789abcdef") for _ in range(n))
    for groupes in (["2001", "0db8", "0000", "0000", "0000", h(4), "0000", "00" + h(2)], ["fe80", "0000", "0000", "0000", "0" + h(3), h(4), "0000", "0" + h(3)],
                    ["2001", "0db8", "00" + h(2), "0000", "0000", "0000", "0000", "000" + h(1)], ["2001", "0db8", "0" + h(3), h(4), "0000", "0000", "0000", h(4)]):
        longue = ":".join(groupes)
        courte = str(ipaddress.IPv6Address(longue))
        faux = [courte.replace("::", ":"), courte.replace("::", ":0::"), courte.replace("db8", "db80") if "db8" in courte else courte.replace("fe80", "fe8"), courte + "0"]
        faux = [f for f in faux if not _meme(f, longue)]
        yield _qcm(a, 12, "moyen", f"Quelle est la forme courte de `{longue}` ?", f"`{courte}`", [f"`{f}`" for f in faux], "On retire les zéros en tête de chaque groupe, puis on remplace la plus longue suite de groupes nuls par `::`.")
    for _ in range(3):
        mac = [f"{a.randrange(0, 64) * 4:02x}"] + [h(2) for _ in range(5)]
        o = int(mac[0], 16)
        def ident(premier: int, milieu: tuple[str, str] = ("ff", "fe")) -> str:
            return f"{premier:02x}{mac[1]}:{mac[2]}{milieu[0]}:{milieu[1]}{mac[3]}:{mac[4]}{mac[5]}"
        yield _qcm(a, 12, "difficile", f"Quel identifiant d'interface EUI-64 donne l'adresse MAC `{'-'.join(mac)}` ?", f"`{ident(o ^ 2)}`", [f"`{ident(o)}`", f"`{ident(o ^ 1)}`", f"`{ident(o ^ 2, ('fe', 'ff'))}`"],
                   f"On insère `fffe` au milieu et on inverse le 7e bit : {o:02x} devient {o ^ 2:02x}.")


def _meme(texte: str, adresse: str) -> bool:
    try:
        return ipaddress.IPv6Address(texte) == ipaddress.IPv6Address(adresse)
    except ValueError:
        return False


PORTS = [("SSH", 22, "TCP"), ("Telnet", 23, "TCP"), ("SMTP", 25, "TCP"), ("DNS", 53, "UDP et TCP"), ("TFTP", 69, "UDP"), ("HTTP", 80, "TCP"), ("POP3", 110, "TCP"), ("IMAP", 143, "TCP"), ("SNMP", 161, "UDP"), ("HTTPS", 443, "TCP")]


def ports(a: random.Random):
    for nom, port, t in PORTS[:5] + PORTS[7:]:
        yield _qcm(a, 14, "facile", f"Quel port le service {nom} utilise-t-il ?", str(port), [str(p) for _, p, _ in a.sample([x for x in PORTS if x[1] != port], 3)], f"{nom} : port {port}, transport {t}.")
    for nom, port, t in (PORTS[4], PORTS[6]):
        yield _qcm(a, 15, "moyen", f"Une capture montre du trafic vers le port {port} en {t}. De quel service s'agit-il ?", nom, [n for n, p, _ in a.sample([x for x in PORTS if x[1] != port], 3)], f"Le port {port} est réservé à {nom}.")


# --- Labs -----------------------------------------------------------------

def lire_labs(chemin: Path) -> list[dict]:
    labs: list[dict] = []
    for n, ligne in enumerate(chemin.read_text(encoding="utf-8").splitlines(), 1):
        if ligne.startswith("# "):
            labs.append({"id": f"Lab {len(labs) + 1}", "mod": 0, "kind": "", "title": ligne[2:].strip(), "obj": [], "steps": []})
        elif ligne.startswith("## "):
            labs[-1]["steps"].append({"t": ligne[3:].strip(), "cmds": []})
        elif ligne.startswith("    "):
            labs[-1]["steps"][-1]["cmds"].append(ligne.strip())
        elif ligne.startswith("> "):
            labs[-1]["obj"].append(ligne[2:].strip())
        elif ligne.startswith("module:"):
            labs[-1]["mod"] = int(ligne[7:])
        elif ligne.startswith("type:"):
            labs[-1]["kind"] = ligne[5:].strip()
        elif ligne.strip():
            raise ValueError(f"{chemin.name}:{n} : ligne non reconnue")
    return labs


# --- Assemblage -----------------------------------------------------------

def controler(q: dict) -> None:
    textes = [t for _, t in q["choix"]]
    bonnes = sum(b for b, _ in q["choix"])
    if q["niveau"] not in NIVEAUX or len(textes) < 3 or len(set(textes)) != len(textes) or not q["exp"] or not 1 <= bonnes < len(textes):
        raise ValueError(f"{q['ou']} : question incomplète")
    if (bonnes == 2) != ("DEUX" in q["q"]) or bonnes > 2:
        raise ValueError(f"{q['ou']} : le nombre de bonnes réponses ne correspond pas à l'énoncé")


def donnees() -> dict[str, dict]:
    questions = [q for f in sorted((CONTENU / "questions").glob("*.md")) for q in lire_questions(f)]
    for i, generateur in enumerate((conversions, sous_reseaux, ipv6, ports)):
        questions += generateur(random.Random(2026 + i))  # graine fixe : mêmes questions à chaque fabrication
    questions.sort(key=lambda q: q["module"])
    blocs = {m: cle for cle, _, _, modules in BLOCS for m in modules}
    rangs: dict[int, int] = {}
    sortie = []
    for q in questions:
        controler(q)
        m = q["module"]
        rangs[m] = rangs.get(m, 0) + 1
        lettres = "abcdef"
        sortie.append({
            "id": f"m{m:02d}-{rangs[m]:02d}", "src": blocs[m], "num": str(rangs[m]), "q": q["q"],
            "opts": [{"l": lettres[i], "t": t} for i, (_, t) in enumerate(q["choix"])],
            "ans": [lettres[i] for i, (b, _) in enumerate(q["choix"]) if b],
            "exp": q["exp"], "mod": m, "mods": [m], "diff": q["niveau"],
        })
    labs = json.loads((DONNEES / "commandes.json").read_text(encoding="utf-8"))
    return {
        "questions.json": {"sources": [{"key": c, "label": l, "title": t, "modules": list(m)} for c, l, t, m in BLOCS], "questions": sortie},
        "labs.json": {"labs": lire_labs(CONTENU / "labs.md"), "cli": labs},
    }


def ecrire(objet: dict) -> str:
    return json.dumps(objet, ensure_ascii=False, indent=1) + "\n"


def un_seul_fichier() -> str:
    """La page, ses styles, ses scripts, ses polices et ses données dans un HTML."""
    page = (RACINE / "index.html").read_text(encoding="utf-8")

    def style(m: re.Match) -> str:
        css = (RACINE / m[1]).read_text(encoding="utf-8")
        return "<style>" + re.sub(r"url\(\.\./([^)]+)\)", lambda u: "url(data:font/woff2;base64," + base64.b64encode((RACINE / "assets" / u[1]).read_bytes()).decode() + ")", css) + "</style>"

    def script(m: re.Match) -> str:
        return "<script>" + (RACINE / m[1]).read_text(encoding="utf-8").replace("</script", "<\\/script") + "</script>"

    page = re.sub(r'<link rel="stylesheet" href="([^"]+)">', style, page)
    page = re.sub(r'<script src="([^"]+)"></script>', script, page)
    embarque = {c: json.loads((DONNEES / f).read_text(encoding="utf-8")) for c, f in (("q", "questions.json"), ("m", "modules.json"), ("l", "labs.json"))}
    texte = json.dumps(embarque, ensure_ascii=False).replace("</", "<\\/")
    return page.replace("<!-- données -->", f"<script>window.__DATA={texte}</script>")


def main() -> int:
    perimes = []
    for nom, objet in donnees().items():
        fichier, texte = DONNEES / nom, ecrire(objet)
        if fichier.exists() and fichier.read_text(encoding="utf-8") == texte:
            continue
        perimes.append(nom)
        if "--verifier" not in sys.argv:
            fichier.write_text(texte, encoding="utf-8", newline="\n")
            print(f"{nom} écrit")
    if "--verifier" in sys.argv:
        print("À refabriquer : " + ", ".join(perimes) if perimes else "data/ est à jour")
        return bool(perimes)
    if "--fichier" in sys.argv:
        sortie = RACINE / "ccna1-trainer.html"
        sortie.write_text(un_seul_fichier(), encoding="utf-8", newline="\n")
        print(f"{sortie.name} écrit ({sortie.stat().st_size // 1024} Ko)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
