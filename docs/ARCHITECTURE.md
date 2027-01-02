# Organisation du code

Un worker Cloudflare sert le site et l'API. JavaScript sans étape de construction.

**Ne pas recréer l'existant** : avant d'ajouter une couleur, un style, un composant ou une fonction, chercher s'il existe déjà. S'il convient presque, lui ajouter une variante plutôt qu'en faire une copie. Pour changer un style, un comportement ou une action, il doit y avoir un seul endroit à ouvrir.

```
public/                 site (servi tel quel)
  index.html, login.html, style.css, sw.js, manifest, logos, icônes
  styles/tokens.css     réglages (le seul endroit) : quelques couleurs choisies, les autres mélangées, arrondis, tailles ; public, lu par la connexion
  ui/                   composants : ils ne connaissent ni les œuvres ni l'API
    menu.js, menu.css     barre du bas, bouton IA, cloche et les trois états
    menu-add.js           le « + » aspiré sur les pages sans ajout (pièce du menu)
    chat.js, chat.css     discussion avec l’IA, partagée par la fenêtre IA et le coach
    choices.css           composant « choix » : le sélecteur (`.segmented`) et les puces (`.chips`, `.chips--scroll`)
    ask.js                La seule façon de poser une question avant d'agir (`ask`, `confirmAction`) : jamais `confirm()`.
    bar-motion.js         En changeant d'onglet, la barre des filtres se replie ou se déplie, et la liste suit sans sauter.
    finished-date.js      date de fin en mois et année
    loader.js             Les attentes (coach, recherche, photo) : la caméra, le livre et le crayon se succèdent.
    messages.js           messages à l'écran
    cover.js              couverture d'une œuvre (image ou icône), avec cover.css
    line-card.js          carte en ligne (propositions, résultats, œuvres d'un auteur)
    clamp.js              un texte limité à quelques lignes, avec « Voir plus »
    sheet.js              composant « fenêtre » (poignée, gestes), avec sheet.css
    photo-choice.js, .css D'où vient la photo, appareil ou galerie : la même fenêtre pour l'ajout et l'IA.
    motion.js, .css       les animations : carte qui s'en va, choix qui remonte, lueur sur ce qui arrive
    zoom.js               Affiche ou couverture en grand. Une loupe posée sur une vignette ne choisit rien, elle montre.
  js/
    main.js             point d'entrée
    login.js            page de connexion
    figures.js          la caméra, le livre et le crayon (aussi sur la page de connexion)
    data/api.js         appels au worker
    actions/works.js    ce que l'appli fait sur une œuvre (ajouter, commencer, terminer, revoir, supprimer) : les règles sont ici
  js/core/
    dom.js                éléments de la page partagés
    icons.js              icônes (symboles SVG de index.html)
    pages.js              profil, réglages, impressions et rappels en pages, retour
    session.js            renvoi à la connexion, déconnexion
    state.js              état partagé
    theme.js              Thème sombre, clair ou automatique, mémorisé sur l'appareil. Script classique, chargé avant l'affichage.
    utils.js              formats et petites fonctions
  features/             un dossier par domaine de l'appli
  features/liste/         la liste et ses filtres, les séries
    filters.js            tri et filtres des listes
    home.js               onglet « En cours » vide
    library.js            chargement, navigation, grille
    selection.js          sélection multiple
    series-finder.js      propositions de regroupement
    series-rules.js       Repère sans IA les titres qui se suivent : « Silo » et « Silo - Origines », « Blacksad, tome 2 ».
    series.js             séries, piles et regroupement
    slide.js              Glisser passe d'un état à l'autre sur la liste, et de Portrait à Bilan dans le profil.
  features/fiche/         la fiche d'une œuvre
    about.js              « Ce qu'il faut savoir » : le bloc de la fiche et l'écran « À savoir »
    creator.js            autres œuvres d'un auteur ou réalisateur
    detail.js             fiche et onglets
    film-extra.js         synopsis et affiche manquants d'un film
    finished.js           invitation du coach après une œuvre terminée
    merge.js              « Même livre » / « Même film » : réunir des fiches en une seule, après avoir choisi celle qui s'affiche.
    owned.js              « Je l'ai maintenant » : un clic, et un petit dessin qui confirme.
    quote.js              citation photographiée
    reflections.js        impressions
    shop.js               liens d'achat, de location et de streaming
    *-window(s).js, .css  HTML et style de la fiche et de ses fenêtres (detail, side) ; windows.js les pose dans la page
    trailer-rules.js      Quelle vidéo TMDb montrer, et ce qu'on peut dire de sa langue. Sans DOM.
    trailer.js            Bande-annonce d'un film : lue dans l'appli, chargée seulement quand on la demande.
  features/ajout/         ajouter et modifier
    *-window.js, .css     HTML et style des fenêtres d'ajout, de recherche et d'éditions (add, search, editions)
    windows.js            les pose dans la page ; main.js l'importe en premier
    cover-scan.js         livre introuvable : photo de couverture ou de 4e
    editions.js           Les éditions d'une œuvre, dans sa fiche : toucher une couverture l'affiche sur la carte.
    enrich.js             complète une œuvre détectée
    form.js               ajout et modification
    match-rules.js        Reconnaître une œuvre : doublon dans la liste, ou résultat de catalogue sûr. Sans DOM, testé côté serveur.
    photo.js              ajout par photo
    search.js             recherche dans les catalogues
  features/ia/            coach, demandes à l'IA, propositions
    about.js              consigne de « Ce qu'il faut savoir » et lecture de la réponse
    ideas-window.js, .css la fenêtre des propositions, pour le coach et le bouton IA
    ai-window.js, .css    HTML et style de la fenêtre IA (comportement dans ai.js)
    ai-photo.js           couverture photographiée dans la fenêtre IA, retrouvée au catalogue
    ai-titles.js          le titre cité dans la fenêtre IA, vérifié au catalogue : homonymes, œuvres récentes
    ai-notes.js           ce qui peut partir vers l'IA
    ai-notice.js          Notice « Comment Rémanence utilise l'IA » : à la première ouverture, puis depuis les Réglages.
    ai-rules.js           La consigne du bouton « IA » (demandes libres, films et livres seulement) et la lecture de sa réponse.
    ai.js                 La fenêtre « IA » : demander librement des films et des livres. Rien n'est enregistré : tout s'efface avec l'appli.
    cards.js              La carte d'une œuvre proposée, la même pour le coach, l'IA et « Me proposer ».
    coach-actions.js      boutons dans la discussion
    coach-ideas.js        Les propositions de la discussion, réunies : une ligne sous le fil, et une fenêtre qui les montre toutes.
    coach-prompt.js       consigne envoyée à l'IA, objectifs et moment de conclure
    coach-search.js       Quand le coach a besoin d'un fait, il le demande par [[CHERCHE|sorte|sujet|auteur]] : on va le lire, puis il répond.
    coach-synthesis.js    synthèse d'un échange
    coach.js              discussion avec le coach
    proposals.js          Les résultats de catalogue proposés pour une œuvre lue sur une photo.
    reader-profile.js     profil de lecteur et de spectateur (règles)
    quiz-titles.js        Le questionnaire : les titres à reconnaître, puis les propositions.
    reco.js               propositions, et leur carte avec ses actions
    shared-rules.js       règles communes au coach, au bouton IA et à « Me proposer » : détresse, sagas, synthèses
  features/profil/        statistiques, portrait, bilans
    journal.js            mes impressions
    persona-rules.js      Profil personnalisé : à partir de quand, et ce qui est envoyé à l'IA. Sans DOM, testé côté serveur.
    persona.js            Mon profil Rémanence : des lignes calculées sans IA, ou à la demande un texte de l'IA, désactivable.
    portrait-signal.js    bandeau et rappel « portrait prêt »
    recap-rules.js        règles du bilan de période
    recap.js              popup de bilan et cadeau
    stats.js              profil et statistiques
    yearly.js             bilans annuels
  features/notifications/ rappels et « revoir »
    reminders.js          rappels et abonnement aux relances
    revisit-rules.js      Revoir, relire : quand proposer, quoi envoyer à l'IA, et ce qu'on accepte de sa réponse. Sans DOM.
    revisit.js            La fenêtre « Et si tu y revenais ? » : après une impression, ou quand rien n'a été terminé depuis un moment.
  features/app/           comptes, réglages, sauvegarde, accueil
    accounts.js           comptes
    backup.js             sauvegarde et restauration
    cheer.js              messages d'encouragement
    news-list.js          Ce qui change d'une version à l'autre, la plus récente d'abord. N'y mettre que ce qui se voit ou s'utilise.
    news.js               « Quoi de neuf ? » : une fois par version et par compte, et toujours dans l'Aide.
    preferences.js        préférences du compte et thème
    first-run.js          Première connexion : la bienvenue, puis la visite proposée.
    first-run-window.js, .css  leurs fenêtres et celle de la visite
    quiz.js               Questionnaire de démarrage : le bandeau et les cinq étapes.
    quiz-window.js, .css  sa fenêtre et son bandeau
    quiz-genres.js        ses genres, et leur équivalent TMDb
    tour.js               Visite guidée : quatre écrans, à la première connexion ou depuis l'Aide.
    welcome.js            Juste après la connexion : la caméra, le livre puis le crayon, en entier, pendant que tout arrive.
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

## Trois couches
`features/` (les écrans) appelle `js/actions/` (ce que fait l'appli), qui appelle `js/data/` (le seul à parler au serveur). On n'appelle jamais dans l'autre sens.
Pour les œuvres, c'est en place : un écran n'appelle jamais `saveWork`, `deleteWork` ni `setOwned` (`ecran/reglages_style` le vérifie). Le reste (impressions, coach, réglages) parle encore directement au serveur.

## Ajouter une fonctionnalité
Créer un module dans le dossier du domaine, sous `public/features/`, puis l'importer dans `js/main.js`. L'état modifiable passe par `state`.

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
