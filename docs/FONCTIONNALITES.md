# Ce que fait Rémanence

## Navigation
- Deux onglets, **Films** et **Livres**, chacun avec sa couleur.
- Sous-onglets : **En cours**, **À découvrir**, **Terminés**, **Journal**, **Stats**.
- En haut : ajout par photo, rappels, profil.

## Ajouter une œuvre
- **Recherche** : TMDb pour les films (réalisateur, durée, genres), Open Library pour les livres.
- **Photo** : Gemini identifie les œuvres visibles. S'il y en a plusieurs, on choisit lesquelles ajouter.
- **ISBN** : retrouve une édition précise d'un livre.
- **Saisie manuelle**, avec sa propre photo comme couverture ou affiche.

Le formulaire change selon qu'il s'agit d'un film ou d'un livre.

## Suivi de l'import par photo
Un bandeau affiche la photo, l'avancement et les œuvres trouvées, sans bloquer l'app. À la fin, « Voir » mène aux œuvres ajoutées. Fermer ou recharger la page interrompt l'import.

## Fiche d'une œuvre
Une œuvre « À découvrir » n'a ni note ni onglet Réflexions : ils apparaissent quand elle passe « En cours » ou « Terminé ». Changer le statut la déplace dans le sous-onglet correspondant.

- **Fiche technique** : miniature, informations, statut, progression, note sur 5. Le stylo ouvre la modification (Valider ou Annuler).
- **Réflexions** : notes datées, à débattre avec le coach.
- **Coach** : débat court à partir des réflexions, pour éclaircir une idée ou débloquer une lecture.

Le coach a pour consigne de ne rien révéler au-delà de la progression enregistrée. Aucune consigne ne le garantit à 100 %.

## Découvrir et faire le point
- **Me proposer** (dans À découvrir) : jusqu'à trois propositions reliées à ses réflexions et notes, vérifiées dans TMDb ou Open Library. « Pas intéressé » est mémorisé.
- **Journal** : toutes les réflexions d'un univers.
- **Stats** et **Profil** : note moyenne, genres favoris, volume lu ou vu, auteurs et réalisateurs fréquents.

## Rappels
Une œuvre « En cours » sans mise à jour depuis plus de 3 jours est signalée à l'ouverture de l'application.

## Pas encore fait
- Notifications envoyées quand l'application est fermée.
- Coach qui cherche de lui-même pourquoi une lecture traîne.
- Propositions hebdomadaires automatiques.

## Données et services
L'accès est protégé par mot de passe. Les données sont dans une base Cloudflare D1. Gemini reçoit les questions au coach, les réflexions, les photos à identifier et, pour les propositions, la liste des œuvres. TMDb et Open Library reçoivent les recherches.
