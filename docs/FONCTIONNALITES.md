# Ce que fait Rémanence

## Navigation
- Deux onglets, **Films** et **Livres**, chacun avec sa couleur.
- Sous-onglets : **À découvrir**, **En cours**, **Terminés**. L’application s’ouvre sur « En cours ».
- En haut : rappels et profil (avec le nom du compte). En bas au milieu, un bouton **+** rond pour ajouter un film ou un livre selon l'onglet ; il est absent de Mes impressions, du profil et des rappels.

## Aide
L'icône « ? » de l'en-tête ouvre le mode d'emploi en rubriques repliables (`#modal-help` dans `index.html` : à mettre à jour avec les fonctionnalités).

## Visite guidée
À la première connexion, quatre écrans (ajouter, suivre, coach, propositions) précèdent la notice sur l'IA ; « Passer » la ferme, l'Aide la rouvre. Captures dans `public/img/`, refaites par `python3 tests/captures_visite.py`.

## Ajouter une œuvre
Le bouton **+** ouvre la recherche, avec à côté « Photo ou image » et « Saisir à la main ». Un résultat choisi ouvre une fiche courte : statut, puis note, date et impression si l'œuvre est terminée, ou page actuelle pour un livre en cours. Le reste (série, édition, image…) est sous « Plus de détails ». En modification (✏️), le formulaire monte dans une seconde fenêtre qui recouvre la fiche, tous les champs visibles ; le geste vers le bas ne ferme que celle du dessus, avec confirmation si un champ a changé.

- **Recherche** : TMDb pour les films (réalisateur, durée, genres), Open Library pour les livres.
- **Photo** : Gemini identifie les œuvres visibles. S'il y en a plusieurs, on choisit lesquelles ajouter et le statut de chacune (avec un raccourci « pour toutes »).
- **ISBN** : retrouve une édition précise d'un livre.
- **Saisie manuelle**, avec sa propre photo comme couverture ou affiche.

Le formulaire change selon qu'il s'agit d'un film ou d'un livre.

## Onglet « En cours » vide
Trois titres de la liste « À découvrir » à commencer d'un toucher (ou, si elle est vide, photo, recherche et propositions), la dernière œuvre terminée et une ancienne impression avec sa couverture, à débattre d'un toucher avec le coach.

## Trier et filtrer
Un seul bouton, sur une ligne présente en haut de chaque liste, même courte. Tri : date d’ajout (défaut hors Terminés) ou titre ; dans Terminés, date de fin (défaut), date d’ajout, titre ou note. Filtres : titre, auteur (livres) ou réalisateur (films), genre, note minimale (terminés), « À commenter » (en cours et terminés : aucune impression). Tri inhabituel et filtres s’affichent en étiquettes qu’on retire d’un toucher. Chaque onglet de chaque univers garde les siens ; ils s’effacent au rechargement.
Le bouton ouvre une fenêtre du bas : le tri, un champ Titre et un champ Auteur (livres) ou Réalisateur (films), chacun avec les propositions de l’onglet, les pastilles, et « Voir les n » qui annonce le résultat. Un glissement vers le bas ou un toucher à côté ferment sans rien appliquer. La date d’ajout est fixée à la création (`addedAt`) ; une œuvre plus ancienne garde celle de sa dernière modification.
Les fenêtres du bas n'ont pas de croix : poignée ou titre à tirer, toucher à côté, ou touche Échap.

## Trouver et compléter un livre
La barre accepte un titre, un auteur, un ISBN ou un code-barres (lisible aussi par photo sur Android). La suppression se fait depuis la modification (✏️). La recherche interroge Open Library et le catalogue de la BnF (données sous Licence ouverte). En modification (✏️), choisir un résultat ne remplit que les champs vides ; la couverture n'est remplacée que sur demande. Si aucun catalogue n'a l'image : photo, adresse d'une image, ou recherche sur le web.

## Sélection multiple
Un appui long (ou un clic droit) sur une carte active la sélection : cocher, « Tout cocher », changer le statut ou supprimer en une fois.

## Recherche à plusieurs critères
La fenêtre de recherche montre un champ ; les autres critères sont sous « Plus de critères ». Films : titre, réalisateur, acteur, année. Livres : titre, auteur ou mots-clés, édition, année, ISBN (avec scan). Avec une édition, la BnF et Google Books sont interrogés ; s'ils n'ont rien, d'autres éditions sont proposées et c'est dit.

Google Books complète les autres catalogues quand la clé `GOOGLE_BOOKS_API_KEY` est configurée (secret Cloudflare) ; sans elle, il est ignoré.

**Couverture manquante** : l'app essaie l'image de l'ISBN (Open Library), puis celle d'une autre édition du même titre et auteur, en le signalant. « Coller la couverture » reprend une image ou une adresse copiée.

**Films sans synopsis ou sans affiche** : à l'ouverture de la fiche, à l'ajout et à l'import photo, l'app prend le synopsis anglais de TMDb et le traduit (mention ajoutée), et une affiche d'une autre langue. Rien n'est inventé : sans synopsis chez TMDb, le champ reste vide.

**Note** : sur la fiche, dans le formulaire et, pour chaque œuvre terminée, à l'import de plusieurs œuvres par photo.

**Fin d'une œuvre** : un bandeau dans la page propose une note en un toucher (si elle n'est pas déjà notée), trois amorces pour le coach et, pour une série, d'y aller. Le message suit la date de fin (à chaud, quelques jours, des mois, des années, date inconnue), et le coach en tient compte. Pendant qu'il répond, « Je réfléchis » s'affiche.

**Actions dans la discussion** : « Garder dans mes impressions » sous tes messages (le texte du coach n'entre dans les impressions que par une synthèse), « À découvrir » quand le coach propose une œuvre, ajoutée seulement si un catalogue la connaît. En cours de lecture, le coach cherche à redonner envie sans rien révéler.

**Reprise et liens** : « Où j'en étais ? » rappelle le fil à partir des notes et des échanges ; le coach peut relier ce qu'on dit à des notes sur d'autres œuvres (« Relier à mes autres œuvres »). Une réponse coupée est redemandée une fois ; « Relancer » refait la dernière.

**Données envoyées à Google (Gemini)** : messages du coach, impressions et photos. L'app rappelle de ne jamais y mettre de données personnelles.

**Séries réparties** : un tome dont d'autres volumes sont dans un autre onglet apparaît en pile, avec leur répartition. La série ouverte met en avant ceux de l'onglet et estompe les autres.

**Coach sur téléphone** : dans la fenêtre de la fiche, discussion au centre, suggestions sur une ligne à faire défiler, saisie en bas qui grandit avec le texte.

**Conclure** : quand l'objectif de l'échange est atteint (il dépend du raccourci utilisé), à partir du deuxième message ; après six messages le coach fait le point, et après « Continuer » il attend avant de reproposer. Alors, ou via « Synthétiser », une synthèse fidèle disant qui a dit quoi est proposée, corrigeable, puis enregistrée dans les impressions ; la discussion est alors effacée. Il tient compte de l'heure et ne propose un objectif de lecture que de temps en temps.

**Encouragements** : un message animé en haut de l'écran au début d'une œuvre, à la reprise après deux semaines, au quart, à la moitié, vers la fin, après une grosse avancée (100 pages) et à la fin. Sans chiffres ; il disparaît seul, et la fiche se ferme pour le laisser voir.

**Profil** : deux onglets, « Portrait » et « Bilan » (voir plus bas). Les réglages (préférences, comptes, mes données) ont leur page.

**Préférences** : ton des encouragements (sobre, motivant, aucun) et ton du coach (complice, contradicteur, à l'écoute), enregistrés sur le compte.

**En secours**, pour un livre introuvable : photographier la couverture et/ou la 4ᵉ de couverture. L'IA relève titre, auteur, éditeur et ISBN, et résume la 4ᵉ sans spoil ; la photo de couverture sert d'image s'il n'y en a pas. La fiche est à relire avant d'enregistrer.

## Séries et sagas
Un volet manquant lance la recherche : même édition que le tome précédent pour un livre ; pour un film, le volet de la saga TMDb et le même format.
Deux tomes ou plus d'une même série dans un onglet forment une pile ; un tome seul affiche « 📚 Série · n° ». La vue de la série montre tous les tomes, leur statut et ceux qui manquent. Regroupement : depuis la sélection multiple, ou par le champ « Série » de la fiche. « 📚 Repérer les séries » (Terminés et À découvrir) demande à Gemini de proposer des regroupements, à vérifier un par un. Pour un film ajouté par la recherche ou la photo, la saga vient de TMDb. Une fiche ouverte depuis la vue de la série y ramène à la fermeture (bouton « ← Retour à la série »).

## Citations photographiées
Dans les impressions d'un livre, « 📷 Photographier une citation » : Gemini recopie le passage surligné (ou le paragraphe principal) ; tu le relis avant de l'ajouter.

## Bilan annuel
Dans l'onglet Bilan, une carte par année et par univers (films ou livres) : nombre terminé, pages ou minutes, genres, coups de cœur et impressions. La date « Terminé en » est enregistrée au passage en Terminé et modifiable. Les imports n'en inventent pas, et un changement groupé demande « Terminées aujourd'hui ? » : sans réponse datée, les œuvres sont listées « Sans date ».

## Sauvegarde
Dans le profil : « Sauvegarder » télécharge un fichier (œuvres, impressions, discussions) ; « Restaurer » ajoute ce qui manque, sans écraser ni supprimer.

## Auteurs et réalisateurs
Leur nom (profil, fiche) ouvre la liste de leurs autres œuvres, à ajouter à découvrir : TMDb pour les films réalisés, BnF puis Open Library pour les livres.

## Pages
Profil et rappels sont des pages, sans les onglets ; « ← Retour » ou la touche retour du téléphone les ferme.

## Pourquoi cette proposition
Sans impression sur une œuvre, c'est son histoire qui compte (résumé enregistré, ou ce que Gemini en sait), pas seulement son genre. Chaque proposition donne sa raison et l'œuvre ou la note sur laquelle elle s'appuie ; une citation n'est affichée que si elle figure vraiment dans tes impressions. La raison reste sur la fiche après l'ajout. Seules les données du compte connecté sont utilisées.

## Fiche d'ajout
Une œuvre enregistrée en « Terminé » peut recevoir une impression tout de suite ; « Déjà vu / Déjà lu » sur une proposition ouvre la fiche ainsi. Illustrateur et coloriste n'apparaissent que pour une BD, un manga ou des comics (case cochée d'office quand les données le disent) ; l'auteur s'appelle alors scénariste.

## La fiche

Elle monte du bas et se ferme en la tirant vers le bas, en touchant à côté ou avec la touche retour. La couverture est à gauche, le titre et l'auteur (ou le réalisateur) à sa droite, le crayon dans le coin. La source ne s'affiche que s'il y a une fiche en ligne à ouvrir. Le statut est une seule barre au bas de la fiche ; en dessous, à part, « Coach » et, pour une œuvre commencée, « Mes impressions ». Ces deux écrans prennent la place de la fiche dans la même fenêtre ; « ← » ou la touche retour y ramène. Une œuvre à avoir affiche « Je l'ai maintenant » : un toucher la range chez soi, avec une courte animation (aucune si le téléphone réduit les animations). Sinon « Je l'ai chez moi » se règle avec le crayon.

En bas, toujours visible : le statut en un toucher, puis la page (livre en cours) ou la note (œuvre terminée). « Mettre à jour » n'apparaît que s'il y a un changement ; terminer un livre place la page à la fin. Le résumé est limité à quatre lignes, avec « Voir plus ». On ne note qu'une œuvre terminée.
Le texte de l'œuvre est titré « Résumé » (livre) ou « Synopsis » (film). Pour une œuvre venue d'une proposition, « Pourquoi cette proposition » suit dans un encadré à part. Toucher la couverture ou l'affiche l'affiche en grand. Les boutons qui font appel à l'IA pour proposer (« Me proposer ») ont un contour multicolore.

## Se le procurer
Sur une œuvre à découvrir, une proposition, une œuvre d'un auteur ou un volet manquant : liens de recherche (librairies indépendantes, Fnac et Amazon ; occasion chez Momox Shop), sans prix ni affiliation. Pour un film, les offres de streaming, location et achat en France (TMDb, données JustWatch).

## Connexion
Une page de connexion demande l'identifiant et le mot de passe ; la session dure 30 jours sur l'appareil. « Se déconnecter » (en bas de la page Réglages, ouverte depuis Mon profil, avec confirmation) ferme la session et coupe les notifications de cet appareil. Après 8 essais ratés, l'adresse doit attendre 15 minutes.

## Bilan de période
Tous les 3, 6 (par défaut) ou 12 mois, ou jamais (Réglages), une fenêtre félicite à l'ouverture : œuvres terminées, synthèse par l'IA des impressions de la période (à partir de 3, consultables), « Trouver ma prochaine œuvre » et un cadeau. La première apparaît dès 3 œuvres terminées dans la période, les suivantes à partir de 2. « Revoir mon bilan de la période » est dans le profil.

Le cadeau est une seule œuvre, un pas à côté des habitudes, liée à une impression citée mot pour mot ou à un thème d'une œuvre terminée. Sans idée vérifiable, il n'apparaît pas. S'il est accepté, le bilan suivant le salue.

## L'IA et la vie privée
- « Garder pour moi » (case à l'ajout, cadenas sur chaque impression) : l'impression n'est jamais envoyée à l'IA (propositions, coach, bilan, cadeau), ni proposée au débat ; les citations qu'en contiendraient d'anciens échanges sont retirées avant envoi.
- La notice « Comment Rémanence utilise l'IA » s'affiche à la première ouverture, puis depuis les Réglages.

## Ajout par photo, éditions et doublons
- Recherche de livres et import par photo : une ligne par livre (même titre et même auteur), ses éditions côte à côte. Au moindre doute (titre ou auteur différent), deux lignes. Les films ne sont pas regroupés.
- Photo : choix automatique seulement si le titre et l'auteur concordent. Choisir un autre livre reprend son titre et son auteur. Un refus d'un catalogue est affiché.
- Œuvre déjà dans la liste (même titre et auteur, même année pour un film) : « Mettre à jour l'édition », « Ajouter cette édition » ou annuler. Impressions, note, dates et statut restent uniques.
- Fusion : appui long, cocher au moins deux fiches, « Même livre » (ou film), choisir celle à garder. Impressions, échanges, dates et éditions sont réunis ; irréversible.
- Plusieurs éditions : pastille sur la carte ; dans la fiche, toucher une couverture pour l'afficher, ou la retirer.

## Bandes-annonces et zoom
- Films proposés, à découvrir, d'un réalisateur ou en cours d'ajout : « Bande-annonce » (TMDb), lue dans l'appli par youtube-nocookie, chargée seulement à l'ouverture. VF si TMDb l'indique, sinon la version est précisée.
- Loupe sur les vignettes (recherche, propositions, éditions) : agrandit sans choisir. La recherche signale « Déjà dans ta liste ».

## Revoir et relire
- Une fenêtre propose une œuvre terminée il y a plus d'un an, liée à une impression récente (thème, auteur ou réalisateur). Livre et film peuvent se répondre. Elle affiche le lien et les impressions d'origine.
- Deuxième chance : œuvre notée 1 ou 2 il y a plus de deux ans, si une œuvre liée a depuis été notée 4 ou 5. Au plus une sur cinq.
- Quand : après une nouvelle impression, ou à l'ouverture si rien n'a été terminé depuis trois semaines. Au plus une par semaine, à partir de 10 œuvres commentées. L'IA choisit ; l'appli vérifie et n'affiche que des textes d'origine. Impressions verrouillées et synthèses exclues. Réglable dans « Coach et IA ».
- « Ajouter à revoir/relire » : la date et la note précédentes sont gardées (bilans compris) et l'œuvre repart dans À découvrir.

## Écran et identité
- En bas : Films, Livres, Profil, et le bouton + à part. En haut : le titre et la cloche. L'aide est dans le profil.
- Logo : un R en triangles. Ouverture animée au lancement ; la page de connexion (toujours sombre) enchaîne caméra, livre, crayon et R ; les attentes les font tourner, comme le chargement de la liste. Rien ne bouge si le téléphone demande moins d'animations.

## Thème
Réglages, « Affichage » : sombre (par défaut), clair ou automatique. Le choix reste sur l'appareil. La page de connexion reste sombre.

## Portrait et Bilan
La page profil a deux onglets, sous le nom du compte et « Réglages ». Films précède Livres ; la couleur suit ce choix.
- **Portrait** (ce que j'aime) : profil Rémanence, genres des œuvres terminées (nombre et note moyenne), auteurs ou réalisateurs.
- **Bilan** (ce que j'ai lu et vu) : trois chiffres, œuvres terminées sur douze mois, années, bilan de période. Graphiques à partir de 5 œuvres terminées par univers.
- Date de fin : mois (facultatif) et année ; le jour n'est gardé que lorsque l'appli date elle-même. En sélection multiple, « Terminées aujourd'hui ? » est demandé.
- Portrait prêt (10 œuvres commentées) : un bandeau une fois, puis un rappel dans la cloche ; coupé si le profil est désactivé.

## Mon profil Rémanence
En tête de l'onglet Portrait. Sans profil personnalisé : une ligne calculée sans IA, puis, dans la même carte, l'avancement vers le seuil et le bouton (grisé tant qu'il n'est pas atteint), les explications sous « En savoir plus ». Une fois généré, le portrait remplace la carte. « Pourquoi ce profil ? » montre les œuvres derrière chaque phrase de l'IA ; une œuvre absente de la bibliothèque est écartée, une phrase sans œuvre retirée. « Connaître mon profil personnalisé » s'active avec 10 œuvres terminées ayant chacune une impression d'au moins 80 signes, écrite par la personne (ni verrouillée, ni synthèse du coach). L'IA reçoit les chiffres de toute la bibliothèque, au plus 40 œuvres et 30 impressions choisies par règles (`persona-rules.js`), et rend un titre et quelques phrases sur ses goûts. « Mettre à jour » apparaît après 5 nouvelles œuvres terminées ; « Désactiver » efface le texte.

## Comptes
Le propriétaire (mot de passe du secret `APP_PASSWORD`) crée des comptes dans Mon profil → Comptes ; le mot de passe généré n'est affiché qu'une fois. Chaque compte a sa bibliothèque, ses impressions, ses discussions, ses refus, sa sauvegarde et ses notifications. Supprimer un compte efface ses données. Les clés TMDb et Gemini sont partagées.

## Fiche et modification

- **Modifier** (crayon) : dans la même fenêtre que la fiche. « Annuler », fenêtre baissée ou retour du téléphone ramènent à la fiche ; une confirmation n'est demandée que si quelque chose a changé.
- **Données :** sur deux colonnes, avec un tiret quand l'une manque.

## Relances du coach
- **Fin d'une œuvre :** quand un film ou un livre passe en « Terminé », un bandeau propose d'en parler avec le coach.
- **Livre à l'arrêt :** sans mise à jour depuis 7 jours, le coach pose une question vers 19 h (heure de Paris). Une seule relance par soir, une par livre et par semaine, deux au maximum sans réponse.
- **Activation :** 🔔 puis la roue « Relances », sur chaque appareil (une ligne le propose aussi tant que ce n'est pas fait). « Envoyer un essai » envoie une notification. Sur iPhone, ajouter d'abord l'app à l'écran d'accueil.
- **Notifications :** une ligne chacune. Glissée de côté, elle est écartée (avec « Annuler ») : un livre revient une semaine plus tard, une série ne revient que si elle grandit, le portrait à sa prochaine nouveauté. Une série ouvre une fenêtre avec ses titres.
- **Me proposer :** les propositions montent du bas et restent sur l'appareil, pour le compte, jusqu'à la prochaine demande ; la case les montre en éventail.
- Les messages de relance sont des phrases fixes (pas d'IA, donc pas de risque de spoil) ; la discussion qui suit passe par Gemini.

## Suivi de l'import par photo
Un bandeau affiche la photo, l'avancement et les œuvres trouvées, sans bloquer l'app. À la fin, « Voir » mène aux œuvres ajoutées. Fermer ou recharger la page interrompt l'import.

## Fiche d'une œuvre
Une œuvre « À découvrir » n'a ni note ni onglet Impressions : ils apparaissent quand elle passe « En cours » ou « Terminé ». Changer le statut la déplace dans le sous-onglet correspondant.

- **Fiche technique** : miniature, informations, statut, progression, note sur 5. Le stylo ouvre la modification (Valider ou Annuler).
- **Impressions** : notes datées, à débattre avec le coach.
- **Coach** : débat court à partir des impressions, pour éclaircir une idée ou débloquer une lecture. Il parle comme un ami de lecture : chaleureux, critique sans être dur, sans flatterie.

Le coach a pour consigne de ne rien révéler au-delà de la progression enregistrée. Aucune consigne ne le garantit à 100 %.

## Découvrir et faire le point
- **Me proposer** (dans À découvrir) : jusqu'à trois propositions reliées à ses impressions et notes, vérifiées dans TMDb ou Open Library. « Pas intéressé » est mémorisé.
- **Mes impressions** : toutes les impressions d'un univers ; toucher une impression ouvre la fiche de l'œuvre.
- **Profil** : onglet Bilan (note moyenne, volume lu ou vu, mois par mois) et onglet Portrait (genres, auteurs et réalisateurs).

## Rappels
Une œuvre « En cours » sans mise à jour depuis plus de 7 jours est signalée à l'ouverture de l'application.

## Pas encore fait
- Propositions hebdomadaires automatiques.

## Données et services
L'accès est protégé par une connexion. Les données sont dans une base Cloudflare D1. Gemini reçoit les questions au coach, les impressions, les photos à identifier et, pour les propositions, la liste des œuvres. TMDb et Open Library reçoivent les recherches.

## Bouton IA et propositions

- **Bouton « IA »** (à part du menu, à gauche du « + ») : ouvre une fenêtre disposée comme le coach, demandes libres, films et livres seulement, sans spoil. Seules les œuvres retrouvées
  dans un catalogue sont montrées. Une discussion sur une œuvre de la liste renvoie vers son coach, message prérempli.
  La conversation n'est pas enregistrée. Chaque demande est un appel à Gemini.
- **Propositions du coach** : toutes celles de la discussion, films et livres, dans une fenêtre en bas, numérotées.
  Aucun bouton sous les réponses ; un point signale les nouvelles.
- **Même carte** pour le coach, l'IA et « Me proposer ».
- **Retour** : seuls les Réglages ont un bouton, vers le profil. Ailleurs, on passe par le menu.
- **Notifications** : datées, et toute la ligne se touche.

## Choisir l'édition à l'import

Un bouton « Voir les n éditions » ouvre une fenêtre en grille, numérotée. Les recherches de couverture affichent une animation.

Au lancement et au rechargement, le R s'assemble et reste jusqu'à l'arrivée des œuvres (1,5 s au moins).
Après la connexion, ce sont la caméra, le livre et le crayon, en entier (2,5 s au moins).

## Coach : mémoire, recherche, œuvres citées
- S'il te manque des souvenirs, le coach résume sans se faire prier : tout si l'œuvre est terminée, jusqu'où tu en es sinon.
- Ce que tu racontes toi-même, il peut en discuter ; une hypothèse n'est ni confirmée ni démentie.
- Quand il lui manque un fait, il consulte Wikipédia (français puis anglais), TMDb ou les catalogues de livres, le dit pendant l'attente et cite la source. Pour une histoire que tu n'as pas finie, seul le début de l'article est lu.
- Les titres cités sont en couleur et soulignés : un toucher ouvre la carte (À découvrir, En cours, Déjà vu ou lu, bande-annonce).

## Chez moi / À avoir
- « Je l'ai chez moi » se coche sur la fiche, dans le formulaire d'ajout ou par sélection multiple ; à l'import par photo, la case est cochée d'avance.
- Dès qu’une œuvre à découvrir est cochée : sélecteur « Tout, Chez moi, À avoir » à côté du bouton de tri. Dans « Tout », une maison sur ce qu’on a, un panier sur ce qu’on n’a pas ; sous « À avoir », le panier seul. Ce qu’on a n’affiche plus « Se le procurer ».
- Une œuvre terminée sans impression porte une bulle en pointillé (elle remplace le coin plié).

## Barre du bas
- Films, Livres et Profil en icônes, sur des cases égales ; le « + », rond, au milieu de l’écran ; l’IA à part, à droite. Chaque icône (sauf l’IA) s’anime quand on arrive chez elle. Sur les pages sans ajout, le « + » est aspiré dans un point qui garde sa place.

## En-tête et nouveautés
- En haut : le titre (« Films » ou « Livres »), qui part avec le défilement, puis « À découvrir, En cours, Terminés » sur toute la largeur. Glisser sur la liste passe de l’un à l’autre, le repère suit le doigt.
- La cloche n'apparaît, au-dessus d'« IA », que si un rappel attend ; les rappels s'ouvrent aussi depuis les réglages.
- « Me proposer » est la première case de « À découvrir ». « Mes impressions » s'ouvre depuis le profil.
- Quand des titres sans série se suivent, un rappel dans la cloche propose de les regrouper (sans IA), toutes catégories confondues.
- Modifier une fiche : une fenêtre du bas, couverture à côté du titre, « Chercher » dessous. « Page actuelle » seulement pour une œuvre en cours ; les impressions s'écrivent depuis la fiche.
- En changeant d'onglet, la barre « Tout · Chez moi · À avoir » se replie ou se déplie.
- Une impression gardée pour soi se reconnaît à ses rayures, à « Gardée pour moi » en tête et à son cadenas plein. Un long portrait tient en quatre lignes, avec « Voir plus ».
- « Demander à l’IA » : une fenêtre du bas, haute, avec sa poignée ; le trait du haut, le signe et les suggestions portent les couleurs de l’IA. Le coach suit le même style dans la fiche, avec un accueil quand le fil est vide et « Coach » au-dessus de ses réponses.
- « Quoi de neuf ? » : une fois par version et par compte (réglage `news_seen`), jamais pour un nouveau compte ; revoir depuis l'Aide. La liste est dans `public/features/app/news-list.js` : ajouter une version en tête à chaque changement visible.
- Toucher une proposition ouvre son aperçu, sur le modèle de la fiche : « À découvrir », puis « Déjà vu ou lu », « Me le procurer », « Pas intéressé » (et la bande-annonce d’un film). Rien n’est ajouté avant d’avoir choisi.
- Nouveauté sur les notifications : ajouter un ou deux rappels d’essai, marqués « Essai » et sans écriture en base, pour pouvoir la manipuler.
