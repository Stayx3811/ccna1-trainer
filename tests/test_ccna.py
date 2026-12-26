"""Données, version en un fichier, serveur local et moteur."""
from __future__ import annotations

import http.client
import json
import re
import shutil
import subprocess
import sys
import threading
import unittest
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
sys.path[:0] = [str(RACINE), str(RACINE / "outils")]

import construire  # noqa: E402
import lancer  # noqa: E402


def charger(nom: str) -> dict:
    return json.loads((RACINE / "data" / nom).read_text(encoding="utf-8"))


class Donnees(unittest.TestCase):
    def test_a_jour(self):
        for nom, objet in construire.donnees().items():
            self.assertEqual((RACINE / "data" / nom).read_text(encoding="utf-8"), construire.ecrire(objet), f"{nom} : lancez outils/construire.py")

    def test_questions(self):
        donnees = charger("questions.json")
        questions, modules = donnees["questions"], charger("modules.json")["modules"]
        self.assertGreaterEqual(len(questions), 450)
        self.assertEqual(len({q["id"] for q in questions}), len(questions))
        self.assertEqual(len({q["q"] for q in questions}), len(questions))
        for m in modules:
            niveaux = {q["diff"] for q in questions if q["mod"] == m["n"]}
            self.assertEqual(niveaux, {"facile", "moyen", "difficile"}, f"module {m['n']}")
            self.assertTrue(m["socle"] and m["flash"] and m["pieges"])
        self.assertEqual({q["src"] for q in questions}, {s["key"] for s in donnees["sources"]})

    def test_labs(self):
        donnees = charger("labs.json")
        for lab in donnees["labs"]:
            self.assertTrue(1 <= lab["mod"] <= 17 and lab["obj"] and len(lab["steps"]) >= 4, lab["title"])
        self.assertGreater(sum(len(s["rows"]) for s in donnees["cli"]), 150)


class Fichier(unittest.TestCase):
    def test_autonome(self):
        page = construire.un_seul_fichier()
        self.assertIn("window.__DATA=", page)
        self.assertNotRegex(page, r'(src|href)="(https?:|assets/)')
        self.assertNotRegex(page, r"url\(['\"]?(https?:|\.\./)")
        self.assertEqual(page.count("<script>"), page.count("</script>"))


class Serveur(unittest.TestCase):
    def test_fichiers_servis(self):
        serveur = lancer.ouvrir(18080)
        threading.Thread(target=serveur.serve_forever, daemon=True).start()
        self.addCleanup(serveur.server_close)
        self.addCleanup(serveur.shutdown)

        def lire(chemin: str) -> tuple[int, str]:
            c = http.client.HTTPConnection("127.0.0.1", serveur.server_address[1], timeout=10)
            c.request("GET", chemin)
            r = c.getresponse()
            r.read()
            c.close()
            return r.status, r.getheader("Content-Type", "")

        page = (RACINE / "index.html").read_text(encoding="utf-8")
        self.assertEqual(lire("/")[0], 200)
        for chemin in re.findall(r'(?:src|href)="(assets/[^"]+)"', page) + ["data/questions.json", "data/modules.json", "data/labs.json"]:
            self.assertEqual(lire("/" + chemin)[0], 200, chemin)
        self.assertTrue(lire("/assets/js/app.js")[1].startswith("text/javascript"))
        for chemin in ("/lancer.py", "/.git/config", "/assets/", "/data/../lancer.py", "/assets/%2e%2e/lancer.py"):
            self.assertEqual(lire(chemin)[0], 404, chemin)


class Moteur(unittest.TestCase):
    @unittest.skipUnless(shutil.which("node"), "Node.js absent")
    def test_moteur(self):
        r = subprocess.run(["node", str(RACINE / "tests" / "moteur.mjs")], capture_output=True, text=True, encoding="utf-8", timeout=60)
        self.assertEqual(r.returncode, 0, r.stderr)


if __name__ == "__main__":
    unittest.main()
