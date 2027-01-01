#!/usr/bin/env python3
"""Lance les tests. Usage : python3 tests/lancer.py [mot à chercher dans le nom]

Les tests d'écran ouvrent public/ dans Chromium avec des réponses simulées ; ceux du serveur
exécutent src/ avec Node et une base SQLite en mémoire. Aucun service réel n'est appelé.
"""
import runpy, shutil, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

TESTS = Path(__file__).resolve().parent
DEPOT = TESTS.parent
EN_PARALLELE = 4


def ecran(fichier, sortie):
    """Exécute un test d'écran et échoue à la moindre erreur JavaScript de la page."""
    from playwright.sync_api import Browser

    erreurs = []
    ouvrir = Browser.new_page

    def surveiller(self, *args, **kwargs):
        page = ouvrir(self, *args, **kwargs)
        page.on("pageerror", lambda e: erreurs.append(str(e)))
        return page

    Browser.new_page = surveiller
    runpy.run_path(fichier, init_globals={
        "RACINE": str(DEPOT / "public"), "ICI": str(TESTS / "ecran"), "SORTIE": sortie + "/",
    })
    if erreurs:
        sys.exit("Erreurs JavaScript : " + " | ".join(erreurs))


def main():
    filtre = sys.argv[1] if len(sys.argv) > 1 else ""
    sortie = tempfile.mkdtemp(prefix="remanence-tests-")
    # Le serveur est copié à côté des tests pour être chargé comme module.
    shutil.copytree(DEPOT / "src", Path(sortie) / "src")
    for dossier in ("js", "features", "ui"):
        shutil.copytree(DEPOT / "public" / dossier, Path(sortie) / dossier)
    (Path(sortie) / "package.json").write_text('{"type":"module"}')
    if (TESTS / "node_modules").exists():
        (Path(sortie) / "node_modules").symlink_to(TESTS / "node_modules")

    # Les fichiers « _ » sont des aides, pas des tests.
    for aide in (TESTS / "serveur").glob("_*.mjs"):
        shutil.copy(aide, sortie)

    fichiers = sorted((TESTS / "serveur").glob("[!_]*.mjs")) + sorted((TESTS / "ecran").glob("[!_]*.py"))
    choisis = [f for f in fichiers if filtre in f.stem]
    for f in choisis:
        if f.suffix == ".mjs":
            shutil.copy(f, sortie)
        else:
            (Path(sortie) / f.stem).mkdir()

    def lancer(f):
        if f.suffix == ".mjs":
            commande = ["node", f.name]
        else:
            # Chaque test d'écran écrit dans son dossier : deux tests ne se marchent pas dessus.
            commande = [sys.executable, str(Path(__file__).resolve()), "--ecran", str(f), str(Path(sortie) / f.stem)]
        try:
            r = subprocess.run(commande, cwd=sortie, capture_output=True, text=True, timeout=200)
            return r.returncode == 0, r.stdout + r.stderr
        except subprocess.TimeoutExpired:
            return False, "Délai dépassé"

    with ThreadPoolExecutor(EN_PARALLELE) as groupe:
        resultats = list(groupe.map(lancer, choisis))

    echecs = []
    for f, (ok, trace) in zip(choisis, resultats):
        # Une machine chargée peut faire rater une attente : un échec est rejoué seul avant d'être compté.
        if not ok:
            ok, trace = lancer(f)
        print(("ok    " if ok else "ÉCHEC ") + f"{f.parent.name}/{f.stem}")
        if not ok:
            echecs.append(f.stem)
            print(trace[-1500:])
    print(f"\n{len(echecs)} échec(s). Sorties et captures : {sortie}")
    sys.exit(1 if echecs else 0)


if __name__ == "__main__":
    if sys.argv[1:2] == ["--ecran"]:
        ecran(sys.argv[2], sys.argv[3])
    else:
        main()
