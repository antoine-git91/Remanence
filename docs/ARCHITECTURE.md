# Organisation du code

Un worker Cloudflare sert le site et l'API. JavaScript sans étape de construction.

**Ne pas recréer l'existant** : avant d'ajouter une couleur, un style, un composant ou une fonction, chercher s'il existe déjà. S'il convient presque, lui ajouter une variante plutôt qu'en faire une copie. Pour changer un style, un comportement ou une action, il doit y avoir un seul endroit à ouvrir.

```
public/                 site (servi tel quel)
  index.html, login.html, style.css, sheet.css, sw.js, manifest, logos, icônes
  styles/tokens.css     réglages : couleurs, thèmes, arrondis, tailles de texte (le seul endroit où les définir)
  js/
    ui/ai-sign.js       signe de l'IA dans les conversations
    ui/add-button.js    le « + » aspiré sur les pages sans ajout
    ui/sheet.js         composant « fenêtre » (poignée, gestes), avec sheet.css
    main.js             point d'entrée
    login.js            page de connexion
    session.js          renvoi à la connexion, déconnexion
    state.js            état partagé
    ai-notes.js         ce qui peut partir vers l'IA
    dom.js              éléments de la page partagés
    api.js              appels au worker
    ui.js               messages à l'écran
    pages.js            profil et rappels en pages, retour
    icons.js            icônes (symboles SVG de index.html)
    utils.js            formats et petites fonctions
    library.js          chargement, navigation, grille
    features/
      form.js           ajout et modification
      search.js         recherche dans les catalogues
      cover-scan.js     livre introuvable : photo de couverture ou de 4e
      film-extra.js     synopsis et affiche manquants d'un film
      shop.js           liens d'achat, de location et de streaming
      photo.js          ajout par photo
      enrich.js         complète une œuvre détectée
      detail.js         fiche et onglets
      reflections.js    impressions
      coach.js          discussion avec le coach
      coach-prompt.js   consigne envoyée à l'IA, objectifs et moment de conclure
      coach-synthesis.js synthèse d'un échange
      coach-actions.js  boutons dans la discussion
      reco.js           propositions
      journal.js        mes impressions
      stats.js          profil et statistiques
      recap.js          popup de bilan et cadeau
      recap-rules.js    règles du bilan de période
      reader-profile.js profil de lecteur et de spectateur (règles)
      preferences.js    ton des encouragements et du coach
      cheer.js          messages d'encouragement
      accounts.js       comptes
      reminders.js      rappels et abonnement aux relances
      home.js           onglet « En cours » vide
      filters.js        filtres des « Terminés »
      selection.js      sélection multiple
      series.js         séries, piles et regroupement
      series-finder.js  propositions de regroupement
      yearly.js         bilans annuels
      finished-date.js  date de fin en mois et année
      portrait-signal.js bandeau et rappel « portrait prêt »
      backup.js         sauvegarde et restauration
      quote.js          citation photographiée
      creator.js        autres œuvres d'un auteur ou réalisateur
      finished.js       invitation du coach après une œuvre terminée
src/                    worker
  index.js              aiguillage
  auth.js               connexion, sessions, accès
  users.js              comptes, appartenance, tables ajoutées
  googlebooks.js        catalogue Google Books
  book-genre.js         genres des livres
  bnf.js                catalogue et couvertures de la BnF
  relances.js           relance du coach (cron du soir)
  notifications.js      abonnements et envoi
  webpush.js            signature et chiffrement Web Push
  routes/               une route par fichier
```

## Ajouter une fonctionnalité
Créer un module dans `public/js/features/`, puis l'importer dans `main.js`. L'état modifiable passe par `state`.

## Tests
`python3 tests/lancer.py` avant chaque fusion (voir [tests/README.md](../tests/README.md)). Les comportements à préserver sont dans [REGLES.md](REGLES.md).

Quand un comportement change : mettre à jour FONCTIONNALITES.md, REGLES.md et le test concerné dans la même demande de fusion.

## Réglages Cloudflare
- Secrets (**Settings → Variables and Secrets**) : `APP_PASSWORD`, `TMDB_API_KEY`, `GEMINI_API_KEY`, `GOOGLE_BOOKS_API_KEY` (facultatif).
- Variable facultative `GEMINI_MODEL` pour changer de modèle.
- Base D1 liée sous le nom `DB`.

Sans `APP_PASSWORD`, le site reste fermé.

## Connexion
`src/auth.js` passe avant tout le reste, fichiers compris (`run_worker_first`). Sans session, seuls la page de connexion, ses fichiers, les icônes et le manifeste sont servis (liste `PUBLIC`) : ajouter un fichier à cette liste le rend visible de tous.

- Cookie `__Host-remanence` (`HttpOnly`, `Secure`, `SameSite=Lax`), 30 jours. La base ne garde qu'une empreinte du jeton.
- Une session tombe si le mot de passe du compte change, si le compte est supprimé, ou si `APP_PASSWORD` change (propriétaire).
- Toute écriture exige une `Origin` identique à l'adresse du site.
- 8 échecs en 15 minutes bloquent une adresse (IPv6 : son préfixe /64). Il n'y a pas de plafond global : un mot de passe long reste nécessaire.

## Base de données
`works`, `reflections` et `coach_messages` existaient avant le dépôt : leur schéma n'y est pas. Les champs ajoutés au fil du temps (genre, note, édition, ISBN, série) sont dans `works.data_json`.

Tables créées par le code au premier usage (`src/users.js`) : `users`, `owners` (œuvre → compte), `user_dismissed`, `push_owners`, `user_settings`, `dismissed`, `sessions`, `login_attempts`, `private_reflections`. Une œuvre sans ligne dans `owners` est au propriétaire. Toute route de données vérifie l'appartenance.

## Mise en ligne
Chaque fusion dans `main` est déployée par Cloudflare.
