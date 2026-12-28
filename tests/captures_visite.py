#!/usr/bin/env python3
"""Refait les captures de la visite guidée (public/img/visite-*.webp) avec des données inventées."""
import io, json, mimetypes
from pathlib import Path
from urllib.parse import quote
from PIL import Image
from playwright.sync_api import sync_playwright

RACINE = Path(__file__).resolve().parent.parent / "public"
jour = "2026-12-20 10:00:00"


def couverture(titre, couleur):
    lignes = "".join(f'<text x="100" y="{120 + 26 * n}" text-anchor="middle" font-family="serif" font-size="21" fill="#fff">{mot}</text>' for n, mot in enumerate(titre.split()))
    return "data:image/svg+xml," + quote(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 300"><rect width="200" height="300" fill="{couleur}"/>{lignes}</svg>')


def oeuvre(i, titre, statut, page, total, auteur, annee, genre, couleur):
    meta = {"creators": {"author": [auteur]}, "year": annee, "genre": genre, "publisher": "Folio"}
    return dict(id=i, universe="livre", title=titre, status=statut, progress=page, total=total,
                data_json=json.dumps(meta), poster_url=couverture(titre, couleur), updated_at=jour)


OEUVRES = [
    oeuvre("1", "Le Comte de Monte-Cristo", "en_cours", 312, 1200, "Alexandre Dumas", 1844, "Aventure", "#294a63"),
    oeuvre("2", "Frankenstein", "a_voir", 0, 280, "Mary Shelley", 1818, "Fantastique", "#3d5a45"),
    oeuvre("3", "Candide", "a_voir", 0, 160, "Voltaire", 1759, "Conte philosophique", "#6b4a35"),
]
NOTES = [dict(id="n", work_id="1", title="Le Comte de Monte-Cristo", universe="livre", private=0, created_at=jour,
              content="La patience de Dantès m'impressionne plus que sa vengeance.")]
MESSAGES = [
    dict(id="a", role="user", content="Je me demande si sa vengeance le rend heureux."),
    dict(id="b", role="model", content="Je comprends la question. Mais et si ce qu'il cherchait n'était pas le bonheur, plutôt le sentiment que le monde redevient juste ? Qu'en penses-tu ?"),
]


def repondre(route):
    p = route.request.url.split("https://x.test")[1].split("?")[0]
    j = lambda d: route.fulfill(body=json.dumps(d), content_type="application/json")
    if p == "/api/works": return j(OEUVRES)
    if p == "/api/reflections": return j(NOTES)
    if p == "/api/coach": return j(MESSAGES)
    if p == "/api/me": return j({"name": "lectrice", "owner": False})
    if p.startswith("/api/"): return j([])
    f = "/index.html" if p == "/" else p
    route.fulfill(path=str(RACINE) + f, content_type=mimetypes.guess_type(f)[0])


with sync_playwright() as pw:
    navigateur = pw.chromium.launch()

    def ouvrir():
        page = navigateur.new_page(viewport={"width": 390, "height": 700}, device_scale_factor=2)
        page.route("https://x.test/**", repondre)
        page.goto("https://x.test/")
        page.wait_for_timeout(700)
        page.click(".tabs__btn[data-universe=livre]")
        return page

    def garder(page, nom, haut, bas):
        # On ne garde que la partie utile, pour qu'elle reste lisible sur un petit écran.
        page.wait_for_timeout(500)
        image = Image.open(io.BytesIO(page.screenshot())).convert("RGB").resize((390, 700), Image.LANCZOS).crop((0, haut, 390, bas))
        image.save(RACINE / "img" / f"visite-{nom}.webp", quality=80, method=6)
        page.close()

    page = ouvrir(); page.click("#btn-open-add"); garder(page, "ajouter", 0, 400)
    page = ouvrir(); page.click(".card"); garder(page, "suivre", 200, 700)
    page = ouvrir(); page.click(".card"); page.click("[data-tab=coach]"); garder(page, "coach", 130, 700)
    page = ouvrir(); page.click("[data-view=a_voir]"); garder(page, "proposer", 70, 540)
    navigateur.close()
