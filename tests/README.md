# Tests

    pip install playwright pillow && playwright install chromium
    npm install --prefix tests        # une seule fois (Node 22.5 ou plus)
    python3 tests/lancer.py           # tout
    python3 tests/lancer.py coach     # ceux dont le nom contient « coach »

- `ecran/` : la page dans un vrai navigateur, avec un serveur et une IA simulés.
- `serveur/` : les routes du worker sur une base SQLite en mémoire.

**Limite** : ce sont surtout des tests de parcours. Ils échouent si un écran ou une route casse
(erreur, élément introuvable), mais la plupart affichent leurs résultats sans les vérifier un à un.
`ecran/connexion.py` lance le vrai worker en HTTPS local (il faut `openssl`).
Aucun service réel (Gemini, TMDb, catalogues de livres, Cloudflare) n'est appelé.

Ces fichiers sont publics : n'y mettre ni mot de passe, ni clé, ni donnée personnelle.
