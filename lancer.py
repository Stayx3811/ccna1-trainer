#!/usr/bin/env python3
"""Lance l'application sous Linux, macOS et Windows. Python suffit, rien à installer.

Un petit serveur, visible de cette machine seulement, donne les fichiers au
navigateur. La progression reste dans le navigateur.
"""
from __future__ import annotations

import argparse
import sys
import threading
import webbrowser
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

RACINE = Path(__file__).resolve().parent
# Seuls ces chemins sont servis : le reste du dossier ne regarde pas le navigateur.
SERVIS = ("index.html", "assets", "data")


class Fichiers(SimpleHTTPRequestHandler):
    # Windows associe parfois .js à text/plain, que les navigateurs refusent.
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript", ".json": "application/json",
                      ".css": "text/css", ".woff2": "font/woff2"}

    def send_head(self):
        # Le chemin réel, une fois les « .. » et les codes comme %2e résolus.
        fichier = Path(self.translate_path(self.path)).resolve()
        dedans = fichier.is_relative_to(RACINE) and fichier != RACINE and fichier.relative_to(RACINE).parts[0] in SERVIS
        if self.path.split("?")[0] != "/" and not (dedans and fichier.is_file()):
            self.send_error(404)
            return None
        return super().send_head()

    def end_headers(self) -> None:
        self.send_header("Cache-Control", "no-cache")
        self.send_header("X-Content-Type-Options", "nosniff")
        super().end_headers()

    def log_message(self, *_) -> None:
        pass


def ouvrir(port: int) -> ThreadingHTTPServer:
    """Prend le port demandé, ou l'un des vingt suivants s'il est occupé."""
    ThreadingHTTPServer.allow_reuse_address = sys.platform != "win32"
    for p in range(port, port + 20):
        try:
            return ThreadingHTTPServer(("127.0.0.1", p), partial(Fichiers, directory=str(RACINE)))
        except OSError:
            continue
    sys.exit(f"Aucun port libre entre {port} et {port + 19}. Essayez --port 9000.")


def main() -> None:
    p = argparse.ArgumentParser(description="CCNA 1 Trainer")
    p.add_argument("--port", type=int, default=8080)
    p.add_argument("--sans-navigateur", action="store_true", help="n'ouvre pas le navigateur")
    a = p.parse_args()
    serveur = ouvrir(a.port)
    adresse = f"http://127.0.0.1:{serveur.server_address[1]}/"
    print(f"\n  CCNA 1 Trainer : {adresse}\n  Arrêt : Ctrl+C\n", flush=True)
    if serveur.server_address[1] != a.port:
        print("  Le port habituel est occupé. La progression est liée à l'adresse : elle reste sur l'autre port.\n", flush=True)
    if not a.sans_navigateur:
        threading.Timer(0.4, webbrowser.open, [adresse]).start()
    try:
        serveur.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        serveur.server_close()


if __name__ == "__main__":
    main()
