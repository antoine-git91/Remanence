# Une idée pour la suite : la tâche

Rien n'est codé. Avant de coder : lire ce fichier et [REGLES.md](REGLES.md), dire ce qui est compris, ce qui paraît risqué, proposer un plan, puis attendre son « go ».

## But
Donner envie de continuer quand on vient d'aimer une œuvre, sans ajouter de fenêtre ni de bruit.

## Déroulé
1. Une œuvre (film ou livre) passe en « Terminé ». Un seul bandeau s'affiche, allégé.
2. On lui met 4 ou 5 étoiles. L'IA cherche alors une œuvre liée, sans rien afficher.
3. Si elle trouve un lien fort, la cloche apparaît et bouge **une seule fois**. Ni bulle, ni fenêtre.
4. Dans les rappels, une ligne en haut, avec l'étoile de l'IA : « Une idée pour la suite : « Titre » », et dessous d'où elle vient (ex. « À lire, chez toi »).
5. Toucher la ligne ouvre la fiche, avec l'encadré « Pourquoi cette proposition » (il existe déjà).

Antoine a un GIF de ce déroulé (`fin-de-livre.gif`, hors du dépôt) : le lui demander. Il ne montre pas l'étoile de l'IA sur la ligne, décidée après.

## Le bandeau de fin (`public/features/fiche/finished.js`)
| On garde | On enlève |
|---|---|
| un mot de bravo, dans le bandeau | le message de félicitation à part (`cheerFinished`) |
| les étoiles, si l'œuvre n'est pas notée | les amorces pour le coach |
| une ligne « Envie d'en parler ? » | |
| la série, s'il y en a une | |

Les encouragements au début et pendant une œuvre ne changent pas.

## Quelle œuvre
- **Une seule** : dans « À découvrir » (surtout ce qu'on a chez soi), à relire ou à revoir, ou nouvelle. Le lien le plus fort décide.
- **Le lien doit être prouvé** : une impression de la personne citée mot pour mot, ou un thème précis commun aux deux œuvres. « Même genre » ou « même ambiance » ne suffit pas.
- **L'IA a le droit de répondre « rien »**. Sans lien solide, rien ne s'affiche.
- L'appli vérifie que la phrase citée existe et que l'œuvre est dans la liste ou dans un catalogue.
- À regarder avant d'écrire du neuf : `giftLink` (`profil/recap-rules.js`) et `check` (`notifications/revisit-rules.js`) font déjà des vérifications proches.

## Décisions prises
1. Une seule idée à la fois. On peut l'écarter en la glissant.
2. Elle est en haut des rappels.
3. S'il reste une suite à lire ou à voir dans la série, pas d'idée : la suite passe avant.
4. La fenêtre « Revoir et relire » ne s'ouvre pas tant qu'une idée attend dans la cloche.
5. Un import par photo ne lance aucune recherche, même avec une note.
6. L'idée ne disparaît pas quand on l'ouvre : seulement si on l'écarte, si on commence l'œuvre, ou si une autre la remplace.
7. Un réglage permet de la couper (voir plus bas).
8. Le mot de bravo suit le réglage des encouragements (sobre, motivant, aucun).
9. L'idée est gardée avec le compte, pour la retrouver sur tous ses appareils.

## Point ouvert, à trancher avec Antoine
- Une note mise **plus tard** depuis la fiche, pour une œuvre finie depuis un moment, lance-t-elle une recherche ?

## Le réglage
- Réglages, « Coach et IA », à côté de « Revoir et relire », mais séparé de lui : « Une idée pour la suite ».
- Deux choix : « Me la proposer » (au départ) ou « Non merci ».
- Explication : « Après une œuvre notée 4 ou 5, l'IA cherche une œuvre liée dans ta liste et tes impressions sans cadenas. »
- Coupé : rien n'est envoyé à l'IA et l'idée qui attendait disparaît. Le bandeau de fin reste allégé, « Me proposer » marche toujours.
- La notice « Comment Rémanence utilise l'IA » doit en parler, puisque la recherche part toute seule.

## À respecter
- Une impression sous cadenas n'est jamais envoyée à l'IA (`shareable` ou `redact`).
- « Pas intéressé », règle des sagas, aucun spoil : comme pour les autres propositions.
- Une synthèse d'échange n'est pas citée comme une phrase de la personne.
- Si l'IA est en panne, rien ne s'affiche : pas de message d'erreur.

## À ne pas faire
- Pas de propositions à date fixe, pas de notification sur le téléphone.
- Pas de deuxième titre, pas de choix à faire.
- Pas d'idée dans le bandeau de fin.

## À tester
- Note de 3 : aucune recherche. Note de 4 ou 5 : une seule recherche, même si on change la note.
- Aucun lien, phrase inventée ou œuvre introuvable : la cloche n'apparaît pas.
- Suite de série : pas d'idée. Impression sous cadenas : absente de l'envoi.
- Une idée attend : « Revoir et relire » ne s'ouvre pas.
- Import par photo avec une note de 5 : aucune recherche.
- Réglage coupé : rien n'est envoyé, et l'idée en attente disparaît.
- Idée ouverte puis fermée : elle est toujours là ; œuvre commencée : elle n'y est plus.
- Le bandeau : ni félicitation à part, ni amorces ; étoiles absentes si déjà notée.
- Œuvre finie sans impression : le lien ne peut venir que d'un thème.

Les tests simulent l'IA : la qualité des liens se juge en essayant avec de vraies œuvres.

## À la fin
Mettre à jour FONCTIONNALITES.md (fin d'une œuvre, encouragements, rappels, tableau de ce qui part vers Gemini), REGLES.md, la notice sur l'IA, l'aide et « Quoi de neuf ? ». Puis retirer l'idée de IDEES.md et supprimer ce fichier.
