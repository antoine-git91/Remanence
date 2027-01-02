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
| Question précise : réponse courte sans relance ; suites et influences vérifiées ; aucun titre sans lien (la consigne le demande) | `serveur/coach_consigne_regles` (vérifié) |
| Après un ajout avec impression, le bandeau de fin propose de la discuter | `ecran/fin_impression` (vérifié) |
| La réponse suit le ton du message ; un mot d'accueil seulement quand il y a de quoi (la consigne le demande) | `serveur/coach_consigne_regles` (vérifié) |
| Une synthèse dit qui a dit quoi et n'ajoute aucune idée | — (dépend de l'IA) |
| La discussion n'est effacée qu'après l'enregistrement de la synthèse | `ecran/coach_synthese` |
| Une synthèse n'est jamais citée comme une note de l'utilisateur dans les propositions | — |
| Une œuvre n'est ajoutée « À découvrir » que si un catalogue la connaît | `ecran/coach_actions` |
| Une réponse coupée est redemandée une fois | `ecran/coach_reponse_coupee` |

## Ce qu'il faut savoir
| Règle | Test |
|---|---|
| Proposé seulement sur une œuvre à découvrir ou une œuvre proposée | `ecran/a_savoir` (vérifié), `ecran/coach_et_propositions` |
| Sur une proposition, rien n'est demandé à l'IA avant le toucher | `ecran/coach_et_propositions` |
| Aucun spoil dans le texte écrit par l'IA | — (dépend de l'IA) |
| Ni impressions ni bibliothèque ne sont envoyées | `ecran/a_savoir` (vérifié) |
| Écrit une fois puis gardé ; un enregistrement de l'œuvre ne l'efface pas | `serveur/a_savoir`, `ecran/a_savoir` (vérifié) |

## Ajouter une œuvre
| Règle | Test |
|---|---|
| Un résultat de catalogue ne se modifie pas avant l'ajout | `ecran/ajout_fiche` (vérifié) |
| De « À découvrir » à « Terminé » depuis la fiche, la date, la note et l'impression sont demandées ; pas depuis « En cours » | `ecran/ajout_deux_temps` (vérifié) |
| « Terminé » s'ajoute en deux temps ; « Passer » n'enregistre ni note ni date, et n'apparaît plus après une saisie ; un double toucher sur « Suivant » n'ajoute rien | `ecran/ajout_deux_temps` (vérifié) |
| La liste des résultats est rendue au retour ; confirmation seulement après une saisie | `ecran/ajout_fiche` (vérifié) |
| La discussion « est-ce pour moi ? » n'est pas enregistrée et ne repropose pas l'œuvre | `ecran/ajout_fiche` (vérifié) |

## Actions sur une œuvre

Ce que l'application fait aujourd'hui, action par action. À relire avant de toucher au code qui enregistre.
Elles sont appliquées dans `js/actions/works.js` (`serveur/actions`).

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
| Coach (« En cours ») | oui | non |
| Sélection multiple | non | non |

### Terminer
| Depuis | Progression mise au total | Date | Invitation du coach |
|---|---|---|---|
| Fiche, depuis « En cours » | oui | aujourd'hui | oui |
| Fiche, depuis « À découvrir » | oui | celle du champ (aujourd'hui proposé) | oui |
| « Modifier » ou l'ajout | oui | celle du champ (aujourd'hui proposé) | oui |
| Ajout ou fiche, « Passer » | oui | inconnue | non |
| Sélection multiple | oui | demandée : aujourd'hui ou inconnue | non |
| Photo, une seule œuvre gardée | oui | celle du champ (aujourd'hui proposé) | non |
| Photo, plusieurs œuvres | oui | inconnue | non |

- L'invitation du coach ferme la fiche et n'apparaît qu'au passage en « Terminé », pas si l'œuvre l'était déjà.
- Un seul message à la fin : le mot de bravo est dans le bandeau, et seulement si la date de fin a moins de 30 jours (`ecran/fin_invitation`, vérifié).
- Les étoiles de l'invitation n'apparaissent pas si l'œuvre est déjà notée.
- Une œuvre qui quitte « Terminé » perd sa date de fin ; sa note est gardée, seulement masquée.
- La progression est mise au total quel que soit le chemin (`js/actions/works.js`) ; `ecran/terminer` le vérifie (vérifié).

### Revoir ou relire
- L'œuvre repart dans « À découvrir », progression et note à 0, sans date de fin.
- La fois précédente (date et note) est gardée dans l'historique, 20 au maximum.

### Supprimer
| Depuis | Question posée |
|---|---|
| « Modifier » | « Supprimer « titre », avec ses impressions et la discussion avec le coach ? » |
| Sélection multiple | « Supprimer N œuvres, avec leurs impressions et les discussions avec le coach ? » |

- Dans les deux cas, les impressions et la discussion avec le coach sont effacées avec l'œuvre. C'est définitif.

### Tout enregistrement
- Il met à jour la date de modification, qui sert à l'ordre de la liste et aux relances. Exceptions : « Chez moi », et compléter une image ou un synopsis.
- Ce que l'appli n'envoie pas (historique, éditions, « Chez moi ») est conservé par le serveur.

## Consignes données à l'IA
| Usage | Fichier | Synthèses d'échange | « Pas intéressé » | Sagas | Détresse |
|---|---|---|---|---|---|
| Coach | `ia/coach-prompt.js` | gardées, avec avertissement | respecté | oui | oui |
| Bouton IA | `ia/ai-rules.js` | gardées, avec avertissement | respecté | oui | oui |
| Me proposer | `ia/reco.js` | seules les idées de « Tu » comptent | respecté | oui | — |
| Profil personnalisé | `profil/persona-rules.js` | seules les idées de « Tu » comptent | — | — | — |
| Bilan et cadeau | `profil/recap.js` | exclues | cadeau : respecté | — | — |
| Revoir, relire | `notifications/revisit-rules.js` | exclues | — | — | — |

Les règles communes sont dans `ia/shared-rules.js`. Les tests vérifient ce qui est envoyé à l'IA, pas ce qu'elle répond.

| Règle | Test |
|---|---|
| Bouton IA : la fin n'est discutée que pour une œuvre déjà finie, à la demande | `serveur/ia` (consigne) |
| Le bouton IA et le coach discutent de tout ce qui touche aux films et aux livres ; une relance poursuit la conversation | `serveur/ia` (consigne) |
| En détresse : aucune carte d'œuvre, même si un titre est cité | `serveur/coach_consigne_regles` |
| Sagas : aucun autre volet d'une série déjà dans la bibliothèque ; d'une saga inconnue, le premier volet seulement | `serveur/coach_consigne_regles`, `serveur/ia` |
| « Pas intéressé » : jamais proposé, sauf si la personne la nomme elle-même | `serveur/coach_consigne_regles`, `serveur/ia` |
| Où j'en étais : d'abord les notes ; la mémoire de l'IA seulement sur demande, et signalée | `serveur/coach_consigne_regles` |
| Relecture : œuvre déjà connue ; rien au-delà de la page actuelle, sauf sur demande | `serveur/coach_consigne_regles` |
| Une synthèse envoyée à l'IA est signalée comme contenant les mots du coach | `serveur/coach_consigne_regles`, `serveur/ia` |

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
| Une question avant d'agir passe par `ui/ask.js`, jamais par une boîte du navigateur | `ecran/reglages_style` |
| Une fiche commencée ne se ferme pas sans question | `ecran/ajout` |
| Aucune erreur JavaScript | tous les tests d'écran |

## Secrets
Les clés et mots de passe restent dans les secrets Cloudflare, jamais dans le dépôt.

## Profil de lecteur
- Aucun qualificatif sous 5 œuvres terminées ; chacun est justifié par un chiffre, sans IA (`serveur/profil_lecteur`).

## Bilan de période
- La synthèse reprend les mots de l'utilisateur ; les synthèses d'échange avec le coach en sont exclues (`serveur/bilan_periode`).
- Le cadeau cite une note vérifiée ou un thème, jamais une œuvre déjà connue ou invérifiable (`ecran/bilan_periode`).

## Vie privée
- Un nouveau compte voit la bienvenue (l'essentiel sur l'IA) avant que quoi que ce soit parte vers l'IA ; elle ne se ferme que par son bouton (`ecran/visite`).
- Toute lecture d'impressions destinée à l'IA passe par `shareable` ou `redact` (`public/features/ia/ai-notes.js`) (`ecran/cadenas`, `serveur/cadenas`).

## Questionnaire de démarrage
- Aucun envoi à l'IA avant la fin de l'étape 3 ; le texte saisi est une donnée, jamais une consigne (`ecran/questionnaire`).
- Le questionnaire ne choisit pas entre films et livres à la place de la personne ; quitter en route ne perd pas ses réponses (`ecran/questionnaire`).
- Les genres et le texte gardés avec le compte sont des données pour l'IA, et sont supprimés avec lui (`serveur/jai_aime`, `ecran/questionnaire`).
- Des propositions en place ne sont pas effacées par une demande qui échoue (`ecran/questionnaire`).
- Les numéros d'urgence de la bienvenue se voient sans faire défiler (`ecran/visite`).
- La visite montre une image fixe, puis l'animation une fois chargée ; rien ne bouge si l'appareil demande moins d'animations, et l'écran montré tient en entier sur un petit téléphone (`ecran/visite`).
- Les œuvres ajoutées vont dans « Terminés », sans date ni note, avec « J'ai aimé » ; refusées, elles n'entrent pas dans la liste (`ecran/questionnaire`, `serveur/preferences`).

## Connexion
- Sans session, aucune route ni aucun fichier de l'application n'est servi, hors la liste `PUBLIC`.
- Le mot de passe n'est ni enregistré dans le navigateur par l'application, ni écrit dans une adresse.
- Supprimer un compte ou renouveler son mot de passe ferme ses sessions et oublie ses appareils abonnés.
