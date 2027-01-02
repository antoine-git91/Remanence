# Une idée pour la suite : la tâche

Rien n'est codé. Avant de coder : lire ce fichier et [REGLES.md](REGLES.md), dire ce qui est compris, ce qui paraît risqué, proposer un plan, puis attendre son « go ».

## But
Donner envie de continuer quand on vient d'aimer une œuvre, sans ajouter de fenêtre ni de bruit.

## Déroulé
1. On termine une œuvre (film ou livre). Un seul bandeau s'affiche, allégé.
2. On lui met 4 ou 5 étoiles (conditions plus bas). L'IA cherche alors une œuvre liée, sans rien afficher.
3. Si elle trouve un lien fort, la cloche apparaît et bouge **une seule fois**. Ni bulle, ni fenêtre.
4. Dans les rappels, une ligne en haut, avec l'étoile de l'IA : « Une idée pour la suite : « Titre » », et dessous d'où elle vient (ex. « À lire, chez toi »).
5. Toucher la ligne ouvre la fiche, avec l'encadré « Pourquoi cette proposition » (il existe déjà).

Le déroulé en images : [fin-de-livre.gif](maquettes/fin-de-livre.gif) (livres et note inventés). Il ne montre pas l'étoile de l'IA sur la ligne, décidée après.

## Quand la cloche s'active
Il faut les trois à la fois :
- c'est la **première note** de l'œuvre (ou la première depuis qu'on l'a relue ou revue) ;
- elle est de **4 ou 5** ;
- l'œuvre est finie depuis **moins de 30 jours** (même limite que le message de félicitation). Il faut au moins le mois de fin : sans date, ou avec l'année seule, rien.

| Situation | Cloche | « Et après ? » dans la fiche |
|---|---|---|
| Finie récemment, première note de 4 ou 5 | oui | oui |
| Ajoutée directement en « Terminé » avec une date récente, notée 4 ou 5 | oui | oui |
| Finie il y a plus de 30 jours, ou sans date, notée 4 ou 5 | non | oui |
| Ajoutée seule par photo (prise ou importée), avec une date récente, notée 4 ou 5 | oui | oui |
| Plusieurs œuvres ajoutées d'un coup par photo, notées 4 ou 5 | non | oui |
| Note modifiée, par exemple de 3 à 4 | non | oui |
| Note sous 4 | non | non |

- Baisser la note ensuite ne retire pas l'idée qui attend.
- L'ajout propose la date du jour : qui remplit sa bibliothèque sans la changer recevra des idées. C'est accepté pour le moment, à revoir à l'usage.
- L'année seule est à écarter exprès : `finishedDay` la place au 1er juillet, ou à aujourd'hui si cette date n'est pas encore passée. Elle semblerait donc récente à tort.

## L'ajout d'une seule œuvre par photo
- Aujourd'hui, l'ajout par photo enregistre toujours une date de fin vide (`public/features/ajout/photo.js`).
- Quand on n'ajoute **qu'une œuvre**, en « Terminé », le champ « Terminé en » qui existe déjà (`public/ui/finished-date.js`) apparaît près de la note, avec la date du jour proposée, comme dans l'ajout normal.
- « Une seule » se compte sur ce qu'on ajoute, pas sur ce que la photo montre : trois livres reconnus et un seul gardé, c'est une seule œuvre.
- Plusieurs œuvres d'un coup : rien ne change, ni champ ni date.

## L'ajout en deux temps pour une œuvre terminée
Pourquoi : « Où en es-tu ? » se voit mal, et la note et la date sont cachées plus bas. Comme la date du jour est proposée d'office, un vieux livre ajouté sans regarder passerait pour fini aujourd'hui, et la cloche s'activerait à tort.

La maquette : [ajout-en-etapes.png](maquettes/ajout-en-etapes.png).

1. **L'œuvre.** « Où en es-tu ? » juste sous le titre, en plus gros, puis « Je l'ai chez moi », puis le résumé. « À découvrir » et « En cours » s'ajoutent directement. Avec « Terminé », le bouton devient « Suivant ».
2. **« Ta lecture »** (ou « Ton film ») : « Terminé en », « Ta note », « Ton impression », puis « Ajouter ».

- **« Passer »** ajoute l'œuvre en « Terminé » sans note et **sans date**, jamais avec la date du jour. Il disparaît dès que quelque chose est rempli.
- Après « Passer », le bandeau de fin ne s'affiche pas : il redemanderait la note.
- Si une note a été mise pendant l'ajout, le bandeau de fin ne montre pas les étoiles.
- La flèche ramène à l'œuvre sans perdre les réponses.
- « Modifier » ne change pas : tous les champs sur un seul écran.

## Le bouton « Et après ? »
- Dans la fiche d'une œuvre terminée dont la note enregistrée est de 4 ou 5. Pas dans le bandeau de fin.
- Rien ne part vers l'IA tant qu'on ne le touche pas. Il part de cette œuvre, alors que « Me proposer » part de toute la liste.
- L'idée s'ouvre directement, sans passer par la cloche. Mêmes règles de choix et de preuve.
- Sans lien fort, il le dit : « Rien d'évident cette fois ».
- Si l'idée trouvée pour cette œuvre attend encore dans la cloche, il la montre sans nouvelle recherche.
- S'il reste une suite à lire ou à voir dans la série, il mène à la suite, sans IA.
- Il reste visible même si le réglage est coupé, puisqu'il ne cherche qu'à la demande.

## Le bandeau de fin (`public/features/fiche/finished.js`)
| On garde | On enlève |
|---|---|
| un mot de bravo, dans le bandeau | le message de félicitation à part (`cheerFinished`) |
| les étoiles, si l'œuvre n'est pas notée | les amorces pour le coach |
| une ligne « Envie d'en parler ? », ou « Discuter de mon impression » si on vient d'en écrire une | |
| la série, s'il y en a une | |

Les encouragements au début et pendant une œuvre ne changent pas.

## Quelle œuvre
- **Une seule** : dans « À découvrir » (surtout ce qu'on a chez soi), à relire ou à revoir, ou nouvelle. Le lien le plus fort décide.
- **Le lien doit être prouvé** : une impression de la personne citée mot pour mot, ou un thème précis commun aux deux œuvres. « Même genre » ou « même ambiance » ne suffit pas.
- **L'IA a le droit de répondre « rien »**. Sans lien solide, rien ne s'affiche dans la cloche.
- L'appli vérifie que la phrase citée existe et que l'œuvre est dans la liste ou dans un catalogue.
- À regarder avant d'écrire du neuf : `giftLink` (`profil/recap-rules.js`) et `check` (`notifications/revisit-rules.js`) font déjà des vérifications proches.

## Décisions prises
1. Une seule idée à la fois. On peut l'écarter en la glissant.
2. Elle est en haut des rappels.
3. S'il reste une suite à lire ou à voir dans la série, pas d'idée : la suite passe avant.
4. La fenêtre « Revoir et relire » ne s'ouvre pas tant qu'une idée attend dans la cloche.
5. Plusieurs œuvres ajoutées d'un coup par photo ne lancent aucune recherche. Une seule suit la règle normale.
6. L'idée ne disparaît pas quand on l'ouvre : seulement si on l'écarte, si on commence l'œuvre, ou si une autre la remplace.
7. Un réglage permet de la couper (voir plus bas).
8. Le mot de bravo suit le réglage des encouragements (sobre, motivant, aucun).
9. L'idée est gardée avec le compte, pour la retrouver sur tous ses appareils.

## Le réglage
- Réglages, « Coach et IA », à côté de « Revoir et relire », mais séparé de lui : « Une idée pour la suite ».
- Deux choix : « Me la proposer » (au départ) ou « Non merci ».
- Explication : « Quand tu viens de finir une œuvre et que tu la notes 4 ou 5, l'IA cherche une œuvre liée dans ta liste et tes impressions sans cadenas. »
- Coupé : aucune recherche automatique, et l'idée qui attendait disparaît. Le bandeau de fin reste allégé, « Et après ? » et « Me proposer » marchent toujours.
- La notice « Comment Rémanence utilise l'IA » doit en parler, puisque la recherche part toute seule.

## À respecter
- Une impression sous cadenas n'est jamais envoyée à l'IA (`shareable` ou `redact`).
- « Pas intéressé », règle des sagas, aucun spoil : comme pour les autres propositions.
- Une synthèse d'échange n'est pas citée comme une phrase de la personne.
- Si l'IA est en panne pendant la recherche automatique, rien ne s'affiche. Après « Et après ? », un message le dit.

## À ne pas faire
- Pas de propositions à date fixe, pas de notification sur le téléphone.
- Pas de deuxième titre, pas de choix à faire.
- Pas d'idée dans le bandeau de fin.

## Points ouverts
Proposés le 2 janvier 2027, à trancher avec Antoine avant les étapes 2 et 3.
- **Le nom « Et après ? »** existe déjà dans le coach (propositions à partir de la discussion). En trouver un autre.
- **Idée absente de la liste** : elle n'a pas de fiche. Proposé : l'aperçu de « Me proposer », avec « À découvrir » et « Pas intéressé », qui retirent l'idée de la cloche.
- **Œuvre à relire ou à revoir** : l'encadré « Pourquoi cette proposition » n'existe que pour « À découvrir ». Proposé : le montrer aussi ici, sans effacer une raison déjà gardée.
- **La notice sur l'IA** est en haut des rappels. Proposé : l'idée juste en dessous.
- **Un thème ne se vérifie pas** par l'appli, contrairement à une phrase citée. Proposé : demander un thème précis, montré dans les deux œuvres, et refuser les mots vagues.

## Étapes
1. L'ajout en deux temps, le bandeau allégé, la date pour une seule photo. Sans IA.
2. « Et après ? » dans la fiche : la recherche et ses vérifications.
3. La cloche, le réglage et la notice.

## À tester
- Ajout terminé : « Suivant », puis « Ajouter » ; « Passer » donne ni note ni date, et pas de bandeau ; « Passer » absent après une saisie ; la flèche garde les réponses ; « À découvrir » et « En cours » sans étape en plus.
- Chaque ligne du tableau « Quand la cloche s'active ».
- Note baissée après coup : l'idée reste.
- Date avec l'année seule : la cloche ne s'active pas.
- Photo : le champ « Terminé en » apparaît pour une seule œuvre gardée, disparaît dès qu'on en coche une deuxième ; plusieurs œuvres gardent une date vide.
- « Et après ? » : aucune recherche sans le toucher ; réponse claire sans lien ; idée déjà trouvée réutilisée ; suite de série ouverte sans IA ; visible réglage coupé.
- Aucun lien, phrase inventée ou œuvre introuvable : la cloche n'apparaît pas.
- Suite de série : pas d'idée. Impression sous cadenas : absente de l'envoi.
- Une idée attend : « Revoir et relire » ne s'ouvre pas.
- Réglage coupé : aucune recherche automatique, et l'idée en attente disparaît.
- Idée ouverte puis fermée : elle est toujours là ; œuvre commencée : elle n'y est plus.
- Le bandeau : ni félicitation à part, ni amorces ; étoiles absentes si déjà notée.
- Œuvre finie sans impression : le lien ne peut venir que d'un thème.

Les tests simulent l'IA : la qualité des liens se juge en essayant avec de vraies œuvres.

## À la fin
Mettre à jour FONCTIONNALITES.md (ajout par photo, fin d'une œuvre, encouragements, rappels, tableau de ce qui part vers Gemini), REGLES.md (dont « Import par photo : date inconnue »), la notice sur l'IA, l'aide et « Quoi de neuf ? ». Puis retirer l'idée de IDEES.md et supprimer ce fichier et son GIF.
