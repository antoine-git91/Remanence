# Règles à préserver

Ce que l'application doit toujours faire. À relire avant de modifier une fonctionnalité.

« Test » indique le fichier de `tests/` qui parcourt la règle. La plupart affichent le résultat sans
le vérifier : après une modification, lire leur sortie. « — » : rien ne la couvre.

## Coach
| Règle | Test |
|---|---|
| Aucun spoil, quel que soit le ton choisi | — (dépend de l'IA) |
| Le coach ne propose pas de conclure au premier message, fait le point après six, et attend après « Continuer » (la consigne le demande ; l'IA peut s'en écarter) | `serveur/coach_consigne_regles` (vérifié) |
| L'interdiction de spoiler ouvre et ferme toute consigne | `serveur/coach_consigne_regles` (vérifié) |
| Une synthèse dit qui a dit quoi et n'ajoute aucune idée | — (dépend de l'IA) |
| La discussion n'est effacée qu'après l'enregistrement de la synthèse | `ecran/coach_synthese` |
| Une synthèse n'est jamais citée comme une note de l'utilisateur dans les propositions | — |
| Une œuvre n'est ajoutée « À découvrir » que si un catalogue la connaît | `ecran/coach_actions` |
| Une réponse coupée est redemandée une fois | `ecran/coach_reponse_coupee` |

## Actions sur une œuvre

Ce que l'application fait aujourd'hui, action par action. À relire avant de toucher au code qui enregistre.
Les tests de ces règles seront écrits avant de regrouper le code (étape 3 de l'architecture).

### Ajouter à « À découvrir »
Depuis : l'ajout, les propositions, l'IA, le coach, le cadeau du bilan, la page d'un auteur ou réalisateur.
- La progression est à 0.
- La raison de la proposition est gardée quand elle vient des propositions, de l'IA, du coach ou du cadeau.
- Depuis le coach, une œuvre inconnue des catalogues est refusée.
- Un titre déjà dans la liste, ajouté par le formulaire, pose la question : mettre à jour l'édition, en ajouter une, ou annuler.
- La date d'ajout est fixée par le serveur et ne change plus.

### Commencer (« En cours »)
| Depuis | Encouragement | La liste suit l'œuvre |
|---|---|---|
| Fiche (mise à jour rapide) | oui | oui |
| « Modifier » ou l'ajout | oui | oui |
| Accueil de « En cours » | oui | reste en place |
| Coach (« En cours ») | non | non |
| Sélection multiple | non | non |

### Terminer
| Depuis | Progression mise au total | Date | Invitation du coach |
|---|---|---|---|
| Fiche (mise à jour rapide) | **oui** | aujourd'hui | oui |
| « Modifier » ou l'ajout | **non** | celle du champ (aujourd'hui proposé) | oui |
| Sélection multiple | **non** | demandée : aujourd'hui ou inconnue | non |
| Import par photo | **non** (reste à 0) | inconnue | non |

- L'invitation du coach ferme la fiche et n'apparaît qu'au passage en « Terminé », pas si l'œuvre l'était déjà.
- Le message de félicitation n'apparaît que si la date de fin a moins de 30 jours.
- Les étoiles de l'invitation n'apparaissent pas si l'œuvre est déjà notée.
- Une œuvre qui quitte « Terminé » perd sa date de fin ; sa note est gardée, seulement masquée.

### Revoir ou relire
- L'œuvre repart dans « À découvrir », progression et note à 0, sans date de fin.
- La fois précédente (date et note) est gardée dans l'historique, 20 au maximum.

### Supprimer
| Depuis | Question posée |
|---|---|
| « Modifier » | « Supprimer « titre » ? » |
| Sélection multiple | « Supprimer N œuvres, avec leurs impressions ? » |

- Dans les deux cas, les impressions et la discussion avec le coach sont effacées avec l'œuvre. C'est définitif.

### Tout enregistrement
- Il met à jour la date de modification, qui sert à l'ordre de la liste et aux relances. Exceptions : « Chez moi », et compléter une image ou un synopsis.
- Ce que l'appli n'envoie pas (historique, éditions, « Chez moi ») est conservé par le serveur.

### Décidé, pas encore en place
Les tableaux ci-dessus décrivent l'appli actuelle. Ces trois points changeront avec l'étape 3.
1. Terminer met la progression au total quel que soit le chemin (la sélection multiple reste sans félicitation ni invitation).
2. La confirmation de suppression, partout, parle des impressions et de la discussion avec le coach.
3. Commencer depuis le coach donne l'encouragement.

## Consignes données à l'IA
| Usage | Fichier | Synthèses d'échange | Œuvres à ne pas proposer | Détresse |
|---|---|---|---|---|
| Coach | `ia/coach-prompt.js` | gardées ; l'IA n'est prévenue que pour l'œuvre discutée | aucune liste | oui |
| Bouton IA | `ia/ai-rules.js` | gardées, sans avertissement | la bibliothèque | oui |
| Me proposer | `ia/reco.js` | seules les idées de « Tu » comptent | bibliothèque et « Pas intéressé » | — |
| Profil personnalisé | `profil/persona-rules.js` | seules les idées de « Tu » comptent | — | — |
| Bilan et cadeau | `profil/recap.js` | exclues | cadeau : bibliothèque et « Pas intéressé » | — |
| Revoir, relire | `notifications/revisit-rules.js` | exclues | — | — |

### Décidé, pas encore en place : contradictions à corriger
| Sujet | Aujourd'hui | Décidé |
|---|---|---|
| Où j'en étais | « RAPPEL » limite aux notes et aux échanges, « MÉMOIRE » demande un résumé de ce que l'IA sait | D'abord les notes ; l'IA complète de mémoire seulement si on le demande, et le signale |
| Revoir, relire | La consigne traite l'œuvre comme jamais commencée, la recherche du coach comme déjà vue | Déjà lue ou vue, sans supposer qu'on se souvient de tout ; rien au-delà de la page actuelle, sauf si on le demande |
| Synthèses | Envoyées sans avertissement par le bouton IA et avec les notes d'autres œuvres du coach | Toujours signaler qu'elles contiennent les mots du coach |
| « Pas intéressé » | Ignoré par le bouton IA et le coach | Respecté partout |
| Détresse | Une œuvre citée ajoute quand même une carte | Aucune carte, même si un titre est cité |

### Décidé pour l'IA, pas encore en place
Sagas et suites, pour le coach, le bouton IA et « Me proposer » :
- Un tome ou un film de la série est déjà dans la bibliothèque : ne pas proposer les autres (la vue de la série montre ceux qui manquent).
- Rien de la saga : on peut la proposer, avec une seule carte pour le premier volet, en disant que c'est une saga.
- Aucun spoil.

Pour cela, envoyer à l'IA les titres avec leur série quand elle est connue. L'IA reconnaît les sagas d'après ses connaissances : sans garantie, surtout pour les livres peu connus.

## Données
| Règle | Test |
|---|---|
| Un compte ne voit ni ne modifie les données d'un autre | `serveur/comptes_separation`, `serveur/comptes_messages` |
| Compléter un synopsis ou une image n'écrase rien et ne change pas la date de mise à jour | `serveur/comptes_fiche_completee` |
| La restauration ajoute ce qui manque, sans écraser ni supprimer | `serveur/sauvegarde` |
| Les changements groupés n'inventent pas de date de fin | `serveur/sauvegarde`, `ecran/selection_multiple` |
| Une proposition n'est gardée que si un catalogue la connaît | `ecran/coach_et_propositions` |

## Écrans
| Règle | Test |
|---|---|
| Les fenêtres gardent un style neutre, sans la couleur du thème | — (à l'œil) |
| Profil et rappels sont des pages, sans les onglets Films et Livres | `ecran/profil_et_bilans` |
| À la fin d'une œuvre, les étoiles enregistrent la note et n'apparaissent pas si elle existe déjà | `ecran/notes` (vérifié) |
| Les encouragements ne contiennent aucun chiffre | `ecran/preferences_et_encouragements` |
| Ajouter se fait dans l'onglet ouvert | `ecran/bouton_ajouter` |
| L'ajout commence par la recherche ; photo et saisie à la main sont à côté | `ecran/ajout` (vérifié) |
| On ne note qu'une œuvre terminée ; une note ancienne est gardée mais masquée | `ecran/fiche`, `ecran/notes` (vérifié) |
| La mise à jour rapide est visible sans faire défiler | `ecran/fiche` (vérifié) |
| La suppression (œuvre, impression) demande confirmation | `ecran/selection_multiple` (œuvres) |
| Aucune erreur JavaScript | tous les tests d'écran |

## Secrets
Les clés et mots de passe restent dans les secrets Cloudflare, jamais dans le dépôt.

## Profil de lecteur
- Aucun qualificatif sous 5 œuvres terminées ; chacun est justifié par un chiffre, sans IA (`serveur/profil_lecteur`).

## Bilan de période
- La synthèse reprend les mots de l'utilisateur ; les synthèses d'échange avec le coach en sont exclues (`serveur/bilan_periode`).
- Le cadeau cite une note vérifiée ou un thème, jamais une œuvre déjà connue ou invérifiable (`ecran/bilan_periode`).

## Vie privée
- Toute lecture d'impressions destinée à l'IA passe par `shareable` ou `redact` (`public/features/ia/ai-notes.js`) (`ecran/cadenas`, `serveur/cadenas`).

## Connexion
- Sans session, aucune route ni aucun fichier de l'application n'est servi, hors la liste `PUBLIC`.
- Le mot de passe n'est ni enregistré dans le navigateur par l'application, ni écrit dans une adresse.
- Supprimer un compte ou renouveler son mot de passe ferme ses sessions et oublie ses appareils abonnés.
