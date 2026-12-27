# Organisation du code

Un worker Cloudflare sert le site et l'API. JavaScript sans étape de construction.

```
public/                 site (servi tel quel)
  index.html, style.css, sw.js, logo.svg, manifest, icônes
  js/
    main.js             point d'entrée
    state.js            état partagé
    dom.js              éléments de la page partagés
    api.js              appels au worker
    ui.js               messages à l'écran
    utils.js            formats et petites fonctions
    library.js          chargement, navigation, grille
    features/
      form.js           ajout et modification
      search.js         recherche TMDb et Open Library
      photo.js          ajout par photo
      enrich.js         complète une œuvre détectée
      detail.js         fiche et onglets
      reflections.js    réflexions
      coach.js          coach
      reco.js           propositions
      journal.js        journal
      stats.js          stats et profil
      reminders.js      rappels et abonnement aux relances
      home.js           onglet « En cours » vide
      filters.js        filtres des « Terminés »
      selection.js      sélection multiple
      series.js         séries, piles et regroupement
      series-finder.js  propositions de regroupement
      yearly.js         bilans annuels
      backup.js         sauvegarde et restauration
      quote.js          citation photographiée
      creator.js        autres œuvres d'un auteur ou réalisateur
      finished.js       invitation du coach après une œuvre terminée
src/                    worker
  index.js              aiguillage
  auth.js               mot de passe
  book-genre.js         genres des livres
  bnf.js                catalogue et couvertures de la BnF
  relances.js           relance du coach (cron du soir)
  notifications.js      abonnements et envoi
  webpush.js            signature et chiffrement Web Push
  routes/               une route par fichier
```

## Ajouter une fonctionnalité
Créer un module dans `public/js/features/`, puis l'importer dans `main.js`. L'état modifiable passe par `state`.

## Réglages Cloudflare
- Secrets (**Settings → Variables and Secrets**) : `APP_PASSWORD`, `TMDB_API_KEY`, `GEMINI_API_KEY`.
- Variable facultative `GEMINI_MODEL` pour changer de modèle.
- Base D1 liée sous le nom `DB`.

Sans `APP_PASSWORD`, le site reste fermé.

## Base de données
Tables `works`, `reflections`, `coach_messages` et `dismissed`. Seule `dismissed` est créée par le code. Le schéma des trois autres n'est pas encore dans le dépôt.

Les champs ajoutés au fil du temps (genre, note, édition, ISBN) sont dans `works.data_json`.

## Mise en ligne
Chaque fusion dans `main` est déployée par Cloudflare.

## Comptes
`src/users.js` : tables `users`, `owners` (œuvre → compte), `user_dismissed`, `push_owners`, créées au premier usage. Les tables d'origine ne changent pas : une œuvre sans ligne dans `owners` est au propriétaire. Toute route de données vérifie l'appartenance.
