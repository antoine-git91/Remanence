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
