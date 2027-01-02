# Ce que fait Rémanence

Ce document décrit l'application telle qu'elle est. Il change en même temps qu'elle.
Les règles à ne pas casser sont dans [REGLES.md](REGLES.md).

## Navigation
- En bas : **Films**, **Livres** et **Profil** sur des cases égales, le **+** rond au milieu, **IA** à part à droite. Chaque icône (sauf l'IA) s'anime quand on arrive chez elle.
- En haut : le titre (« Films » ou « Livres »), qui part avec le défilement, puis **À découvrir, En cours, Terminés** sur toute la largeur. L'application s'ouvre sur Films, « En cours ». Glisser sur la liste passe d'un état à l'autre.
- La cloche n'apparaît, au-dessus d'IA, que si un rappel attend.
- Profil, Réglages, Mes impressions et Rappels sont des pages, sans les onglets. Le **+** y est aspiré dans un point qui garde sa place. Réglages, Mes impressions et Rappels ont un bouton « Retour » ; la touche retour du téléphone ferme aussi la page.
- Les fenêtres montent du bas et n'ont pas de croix : poignée ou titre à tirer, toucher à côté, ou touche Échap. Exceptions : « Propositions du coach » a une croix ; la bande-annonce, la visite, le bilan et l'image en grand ont leur propre forme.
- Avant une action qui efface ou qui fait perdre une saisie, une petite fenêtre pose la question ; son bouton nomme l'action (« Supprimer », « Abandonner »…).

## Ouverture et première visite
- Au lancement et au rechargement, le R s'assemble et reste jusqu'à l'arrivée des œuvres (1,5 s au moins). Après la connexion, la caméra, le livre et le crayon passent en entier (2,5 s au moins). Rien ne bouge si le téléphone demande moins d'animations.
- À la première connexion, une **bienvenue** dit à quoi sert l'IA (en parler, trouver quoi découvrir, reconnaître une photo), puis l'essentiel (Gemini et ses erreurs, cadenas, rien de personnel, pas d'avis médical ni psychologique, 3114 et 112), ces deux numéros restant en vue au-dessus du bouton. Elle ne se ferme que par « J'ai compris ».
- Puis **« Une petite visite ? »** : « Plus tard » (ou la fenêtre baissée) ou « Voir la visite ». Quatre écrans (ajouter, suivre, coach, propositions), l'image à part dans un téléphone, avec « Quitter », « Précédent » et « Suivant ». Chaque écran montre le geste en boucle (10 à 15 s), avec le même livre du début à la fin : l'ajouter, écrire une impression, en parler au coach, recevoir des propositions. Une image fixe s'affiche d'abord, et reste si l'appareil demande moins d'animations. Images dans `public/img/`, refaites par `python3 tests/animations_visite.py` : à relancer quand un de ces écrans change.
- Un compte qui avait déjà vu la visite et la notice ne voit ni l'une ni l'autre fenêtre. S'il n'en avait vu qu'une partie, il les voit.
- « Quoi de neuf ? » : une fois par version et par compte (réglage `news_seen`), jamais pour un nouveau compte. La liste est dans `public/features/app/news-list.js` : ajouter une version en tête à chaque changement visible.

### Le questionnaire de démarrage
- Un bandeau **« Pour commencer »** au-dessus des trois états, en films comme en livres, tant qu'il y a moins de 5 œuvres terminées, que le questionnaire n'a pas été fait jusqu'au bout et que le bandeau n'a pas été fermé. Tout le bandeau se touche pour commencer ; il annonce « Tes goûts en 5 questions, et des idées à voir et à lire ! ». Ses quatre icônes bougent quelques secondes, une fois à l'ouverture de l'appli, sauf si le téléphone demande moins d'animations. Le questionnaire reste dans l'aide, pour tout le monde.
- Cinq étapes : films, livres ou les deux (un bouton par ligne, sous une phrase qui dit ce qui va se passer) ; cinq genres au plus, un genre précis remplaçant son grand genre (tous affichés d'un coup, le grand genre en titre, « Tout » pour la famille entière ou ses genres précis ; le dernier coché est repéré ; une phrase sous le titre dit ce qu'il reste à choisir ; passer sans genre demande confirmation ; à l'IA, un genre précis part avec son grand genre) ; quelques mots à l'IA (facultatif) ; les œuvres aimées parmi des couvertures, par blocs de 24 (des cartes vides en pointillés se remplissent une à une, dans l'ordre d'arrivée ; les triangles de l'appli marquent la prochaine), le bloc suivant cherché quand on arrive en bas de liste, jusqu'à 72, avec sous le titre un repère de cinq (sans minimum), chacune avec sous l'image son titre et son genre quand il est connu ; les ajouter ou non dans « Terminés », sans date ni note, « J'ai aimé » restant avec l'œuvre.
- Les livres proposés par l'IA, ici et par « Me proposer », ne sont retenus qu'avec une édition française (BnF ou Google Books), sauf si la personne demande la version originale ou une autre langue.
- Sur les adresses de test seulement, l'aide a « Refaire depuis le début (test) » (à retirer).
- Puis trois propositions, ou trois films et trois livres avec « Les deux ». 
- Les genres et le texte sont gardés avec le compte après l'étape 3 (pas dans la sauvegarde) et servent à chaque demande de « Me proposer », après les impressions et les notes. Refaire le questionnaire les remplace.
- Quand un écran du questionnaire continue plus bas, une petite flèche le dit ; la toucher fait descendre.
- Une flèche ramène à la question précédente ; les réponses et les couvertures sont gardées.
- Liste vide : « Me proposer » ouvre le questionnaire, ou, s'il est fait et qu'il reste des réponses, propose d'après elles.
- La première question ne se passe pas. Ensuite, « Passer » ne passe que l'étape.
- Quitter en route (fenêtre baissée, retour) demande confirmation. Les réponses sont gardées sur le téléphone, pour le compte, jusqu'à la fin : on reprend où l'on s'était arrêté, même après avoir fermé l'appli ou si l'IA n'a pas répondu.
- À la fin, tant que rien n'est choisi : « Aucune ne me tente » (rien n'est gardé) ou « Je verrai plus tard » (gardées dans « Me proposer », comme en baissant la fenêtre). Dès un choix : « Terminer », les autres restent dans « Me proposer ».
- Les films viennent des mieux notés de TMDb, par genre et par époque ; les livres sont cités par l'IA puis retrouvés dans les catalogues. Rien n'est envoyé à l'IA avant la fin de l'étape 3.

## Listes

### Trier et filtrer
Un seul bouton, en haut de chaque liste, même courte. Il ouvre une fenêtre du bas : le tri, un champ Titre, un champ Auteur (livres) ou Réalisateur (films) avec les propositions de l'onglet, des pastilles, et « Voir les n » qui annonce le résultat. Fermer sans ce bouton n'applique rien.
- Tri : date d'ajout ou titre ; dans Terminés, date de fin (défaut), date d'ajout, titre ou note.
- Filtres : titre, auteur ou réalisateur, genre, note minimale (Terminés), « À commenter » (En cours et Terminés : aucune impression).
- Tri inhabituel et filtres s'affichent en étiquettes qu'on retire d'un toucher. Chaque onglet garde les siens jusqu'au rechargement.

### Chez moi / À avoir
- « Je l'ai chez moi » se coche à l'ajout, avec le crayon d'une fiche ou par sélection multiple ; à l'import par photo, la case est cochée d'avance.
- Dès qu'une œuvre à découvrir est cochée : sélecteur « Tout, Chez moi, À avoir » à côté du tri. Dans « Tout », une maison sur ce qu'on a, un panier sur ce qu'on n'a pas ; sous « À avoir », le panier seul.

### Cartes
- Une œuvre terminée sans impression porte une bulle en pointillé.
- Une œuvre à plusieurs éditions porte une pastille.

### « En cours » vide
Trois titres de « À découvrir » à commencer d'un toucher (ou, si la liste est vide, photo, recherche et propositions), la dernière œuvre terminée et une ancienne impression à débattre avec le coach.

### Sélection multiple
Un appui long (ou un clic droit) sur une carte active la sélection : « Tout cocher », changer le statut, « Chez moi », « Même série », « Même livre » ou « Même film » (fusion), « Supprimer ».

## Ajouter une œuvre
Le **+** ouvre la recherche, dans l'onglet ouvert, avec « Photo ou image » et « Saisir à la main » à côté. Un résultat choisi ouvre une fiche courte, avec « Où en es-tu ? » juste sous le titre. « À découvrir » et « En cours » (avec la page actuelle pour un livre) s'ajoutent directement. « Terminé » se fait en deux temps : « Suivant » mène à « Ta lecture » ou « Ton film », avec la date (aujourd'hui proposé), la note et l'impression. « Passer » ajoute sans note ni date, et disparaît dès qu'on a rempli quelque chose ; la flèche ramène à l'œuvre sans perdre les réponses. Le reste est sous « Plus de détails ». Fermer une fiche commencée demande confirmation ; refermer la recherche rouverte depuis la fiche y ramène.
Illustrateur et coloriste n'apparaissent que pour une BD, un manga ou des comics ; l'auteur s'appelle alors scénariste.

### Recherche
- La fenêtre montre un champ ; le reste est sous « Plus de critères ». Films : titre, réalisateur, acteur, année. Livres : titre, auteur ou mots-clés, édition, année, ISBN.
- Films : TMDb. Livres : Open Library, la BnF (Licence ouverte) et Google Books quand la clé `GOOGLE_BOOKS_API_KEY` est configurée. Avec une édition précisée, seules la BnF et Google Books sont interrogés ; s'ils n'ont rien, d'autres éditions sont proposées et c'est dit.
- Un ISBN se tape ou se lit sur le code-barres (sur les téléphones qui savent le lire).
- Une ligne par livre (même titre et même auteur), ses éditions côte à côte ; au moindre doute, deux lignes. Les films ne sont pas regroupés.
- La recherche signale « Déjà dans ta liste » ; une loupe agrandit une vignette sans la choisir.

### Par photo
- L'IA (Gemini) identifie les œuvres visibles. S'il y en a plusieurs, on choisit lesquelles ajouter et le statut de chacune (ou « pour toutes »), avec la note pour une œuvre terminée. Si une seule œuvre est gardée, en « Terminé », « Terminé en » est demandé aussi, avec la date du jour proposée ; à plusieurs, aucune date.
- Choix automatique seulement si le titre et l'auteur concordent. « Voir les n éditions » ouvre une grille numérotée.
- Un bandeau montre l'avancement et les œuvres trouvées, sans bloquer l'appli ; « Voir » mène aux œuvres ajoutées. Fermer ou recharger la page interrompt l'import.

### Résultat choisi dans un catalogue
- La fenêtre montre la couverture, les auteurs, l'édition, les pages et le résumé ; ces informations ne se modifient qu'après l'ajout, au crayon sur la fiche. Sans image, la toucher ouvre les champs. Le nombre de pages n'est demandé que s'il manque à une lecture en cours.
- À découvrir : « Ce qu'il faut savoir » (gardé avec l'œuvre si on l'ajoute) et « Coach », qui demande à la fenêtre IA si l'œuvre est pour soi, en lui donnant la fiche (genre, série, résumé, « Ce qu'il faut savoir ») et le début d'un article de Wikipédia, avec la consigne de ne rien dévoiler ; puces propres à cette question. Rien de cette discussion n'est enregistré.
- « ← » ou la fenêtre baissée rendent la liste des résultats telle quelle ; une confirmation n'est demandée que si l'on a saisi quelque chose.

### Livre introuvable
Photographier la couverture et/ou la 4ᵉ de couverture : l'IA relève titre, auteur, éditeur et ISBN, et résume la 4ᵉ sans spoil. La fiche est à relire avant d'enregistrer.

### Œuvre déjà dans la liste
Même titre et auteur (et même année pour un film) : « Mettre à jour l'édition », « Ajouter cette édition » ou annuler. Impressions, note, dates et statut restent uniques.

### Couvertures, affiches et synopsis
- Sans image (ou si elle ne charge pas), l'icône film ou livre s'affiche, partout pareil.
- Couverture manquante : l'image de l'ISBN, puis celle d'une autre édition du même titre et auteur, en le signalant. Sinon : sa propre photo, « Coller la couverture » (image ou adresse) ou recherche sur le web.
- Film sans synopsis ou sans affiche : à l'ouverture de la fiche, à l'ajout et à l'import, l'appli traduit le synopsis anglais de TMDb (mention ajoutée) et prend une affiche d'une autre langue. Rien n'est inventé.

## La fiche
Elle monte du bas. Couverture à gauche (la toucher l'agrandit), titre et auteur ou réalisateur à droite, crayon dans le coin. La source ne s'affiche que s'il y a une page en ligne.
- Le texte de l'œuvre est titré « Résumé » (livre) ou « Synopsis » (film), limité à quatre lignes avec « Voir plus ». Les informations sont sur deux colonnes, avec un tiret quand l'une manque.
- Pour une œuvre venue d'une proposition, « Pourquoi cette proposition » suit dans un encadré.
- Sur une œuvre à découvrir, sous le texte : « Ce qu'il faut savoir » ouvre l'écran « À savoir » (de quoi ça parle, le ton et le public, un peu de contexte, pour bien entrer dedans ; une rubrique incertaine est absente). L'IA l'écrit à la première ouverture à partir de la fiche et du début d'un article de Wikipédia, avec la consigne de ne rien dévoiler ; le texte est gardé avec l'œuvre, et réécrit si le titre ou l'auteur sont corrigés.
- Toujours visibles en bas : le statut en un toucher, puis la page (livre en cours) ou la note sur 5 (œuvre terminée). « Mettre à jour » n'apparaît que s'il y a un changement. De « À découvrir » à « Terminé », il ouvre « Ta lecture » ou « Ton film », comme à l'ajout (date, note, impression, ou « Passer ») ; d'« En cours » à « Terminé », la date du jour est mise sans rien demander.
- En dessous : « Coach », avec une ligne selon l'avancée (« Une question avant de te lancer ? », « Besoin d’en parler ? », « Débattre de l’œuvre »), et, pour une œuvre commencée, « Mes impressions ». Ils prennent la place de la fiche dans la même fenêtre ; « ← » ou la touche retour y ramène.
- Une œuvre à avoir affiche « Je l'ai maintenant » : un toucher la range chez soi.
- Plusieurs éditions : toucher une couverture pour l'afficher, ou la retirer.

### Modifier
Le crayon ouvre le formulaire dans une seconde fenêtre qui recouvre la fiche, tous les champs visibles. Le geste vers le bas ne ferme que celle du dessus, avec confirmation si un champ a changé. « Page actuelle » seulement pour une œuvre en cours ; les impressions s'écrivent depuis la fiche. La suppression se fait ici. Choisir un résultat de recherche ne remplit que les champs vides ; la couverture n'est remplacée que sur demande.

### Impressions
Des notes datées, à débattre avec le coach. « Garder pour moi » (cadenas) : l'impression n'est jamais envoyée à l'IA ; elle se reconnaît à ses rayures et à son cadenas plein. Dans un livre, « Photographier une citation » recopie le passage, à relire avant d'ajouter.
« Mes impressions », depuis le profil, les réunit toutes par univers.

## Fin d'une œuvre
- Depuis la fiche ou le formulaire, un seul bandeau : un mot de bravo (œuvre finie depuis moins de 30 jours, selon le réglage des encouragements), une note en un toucher (si l'œuvre n'est pas notée), « Envie d'en parler ? » (ou, si une impression vient d'être écrite dans le formulaire, « Discuter de mon impression ») et, pour une série, d'aller à la suite. Rien après « Passer ». Le détail selon le chemin est dans [REGLES.md](REGLES.md).
- La date « Terminé en » est modifiable : mois facultatif et année ; le jour n'est gardé que si l'appli date elle-même. Les imports n'en inventent pas ; un changement groupé demande « Terminées aujourd'hui ? ».

## Encouragements
Un message animé, sans chiffres, au début d'une œuvre, à la reprise après deux semaines, au quart, à la moitié, vers la fin, après 100 pages d'un coup. À la fin, le mot est dans le bandeau. Réglables (sobre, motivant, aucun).

## Coach
Une IA (Gemini) qui parle comme un ami de lecture ou de cinéma. L'œuvre est le centre, mais la conversation peut s'élargir à tout ce qui touche aux films et aux livres.
- Ton au choix : complice, contradicteur, à l'écoute. Il a pour consigne de ne rien dévoiler au-delà de la progression ; aucune consigne ne le garantit à 100 %.
- Il répond au ton du message : simplement à une question, avec élan à un enthousiasme, avec quelques mots d'accueil à une déception ou une gêne (le coach comme le bouton IA).
- À une question précise, une réponse courte sans relance ; une question en retour quand on partage un ressenti. Il a pour consigne de vérifier les suites et les influences, et de ne citer aucune œuvre sans dire le lien.
- Des suggestions au-dessus de la saisie, selon le statut : à découvrir, « Donne-moi envie » et « C'est pour moi ? » ; en cours, où j'en étais et envie de reprendre ; en cours ou terminée, je bloque et débattre. Toujours : éclaircir une idée, relier à mes autres œuvres, quoi découvrir.
- Un fil vide rappelle la règle sur les spoils (à découvrir : la suite n'est pas racontée ; en cours : arrêt là où on en est).
- « Où j'en étais ? » part des notes et des échanges. S'il manque des souvenirs et qu'on le demande, il résume (tout si l'œuvre est terminée, jusqu'où on en est sinon) en signalant ce qui vient de sa mémoire.
- Une œuvre qu'on relit ou revoit est traitée comme déjà connue : rien au-delà de la page actuelle, sauf si on le demande.
- Quand il lui manque un fait, il consulte Wikipédia, TMDb ou les catalogues de livres, le dit et cite la source. Pour une histoire non finie, seul le début de l'article est lu.
- Les titres cités sont soulignés : un toucher ouvre la carte. Ses propositions sont réunies sous le fil, numérotées, dans une fenêtre du bas.
- Après une réponse, ta question reste en haut : la réponse se lit depuis son début (coach comme bouton IA).
- « Garder dans mes impressions » sous tes messages ; le texte du coach n'y entre que par une synthèse.
- Quand l'objectif de l'échange est atteint, ou via « Synthétiser » : une synthèse disant qui a dit quoi, corrigeable, puis enregistrée dans les impressions ; la discussion est alors effacée.
- « Relancer » refait la dernière réponse ; une réponse coupée est redemandée une fois.

## Bouton IA
Une conversation libre sur les films, les livres et tout ce qui les entoure, sans spoil ; elle suit les relances (« comment ça ? », « dis-m'en plus »). Seules les œuvres retrouvées dans un catalogue (ou déjà dans la liste) sont montrées ; un titre écarté est nommé, avec son année. Quand le message cite une œuvre absente de la liste, elle est cherchée dans les catalogues : s'il y en a plusieurs de ce titre, « Tu parles duquel ? » ; si l'IA la connaît mal (récente, autre année), elle reçoit sa fiche avant de répondre. Sous le fil, « Propositions (n) » réunit les œuvres de la conversation qui ne sont dans aucune liste ; elle s'efface avec la conversation. La fin d'une histoire n'est discutée que pour une œuvre terminée, et à la demande. Quand on parle d'une œuvre de la liste, un bouton propose de continuer avec son coach, message prérempli. La conversation n'est pas enregistrée.

Appareil photo à côté de la saisie, pour prendre une photo ou importer une image : une couverture ou une affiche est lue, puis retrouvée dans les catalogues ; l'IA dit si l'œuvre est pour soi, avec sa carte pour l'ajouter. Dans le doute, elle demande « C'est lequel ? ». La photo n'est pas enregistrée.

## Propositions
- **Me proposer**, première case de « À découvrir » : jusqu'à trois œuvres, vérifiées dans TMDb ou les catalogues de livres, chacune avec sa raison et l'œuvre ou la note sur laquelle elle s'appuie. Sans impression, c'est l'histoire des œuvres qui compte, pas seulement le genre.
- Elles restent sur l'appareil, pour le compte, jusqu'à la demande suivante. « Pas intéressé » est mémorisé.
- Toucher une proposition (« Me proposer », questionnaire, coach, bouton IA) ouvre son aperçu, avec les mêmes actions que sa carte (À découvrir, En cours, Déjà vu ou lu, Me le procurer, Pas intéressé, bande-annonce, selon d'où elle vient). « Ce qu'il faut savoir » y est proposé : écrit au toucher seulement, et gardé avec l'œuvre si on l'ajoute.
- Le coach, l'IA et « Me proposer » utilisent la même carte.
- Une proposition ajoutée l'indique un instant, puis sa carte s'en va (discussion IA, « Propositions », « Me proposer »). Dans la liste, l'œuvre arrivée s'éclaire brièvement, une fois les fenêtres fermées.
- « C'est celui-ci » : les autres cartes s'en vont, celle choisie remonte et s'éclaire avec la réponse. Avec « animations réduites » sur l'appareil, rien ne bouge.

Pour le coach, le bouton IA et « Me proposer » : pas d'autre volet d'une série qu'on a déjà (une saga nouvelle est proposée par son premier volet), et rien de ce qu'on a marqué « Pas intéressé ».

## Bandes-annonces et achat
- « Bande-annonce » (TMDb) pour un film, lue dans l'appli par youtube-nocookie, chargée seulement à l'ouverture.
- « Se le procurer » : librairies indépendantes, Fnac, Amazon, Momox Shop (occasion), sans prix ni affiliation. Pour un film, les offres de streaming, location et achat en France (TMDb, données JustWatch).

## Séries et sagas
- Deux tomes ou films d'une même série dans un onglet forment une pile ; un tome seul affiche le nom de la série et son numéro. Si d'autres sont dans un autre onglet, la pile l'indique.
- La vue de la série montre tous les volets, leur statut et ceux qui manquent. Toucher un volet manquant lance la recherche (même édition pour un livre, même format pour un film).
- Regrouper : « Même série » dans la sélection multiple, ou le champ « Série » de la fiche. Quand des titres se suivent, un rappel le propose (sans IA). La saga d'un film vient de TMDb.
- Depuis la vue de la série, fermer une fiche y ramène (« Retour à la série »).

## Fusionner deux fiches
Appui long, cocher au moins deux fiches, « Même livre » ou « Même film », choisir celle à garder. Impressions, échanges, dates et éditions sont réunis ; irréversible.

## Auteurs et réalisateurs
Toucher leur nom (profil, fiche) ouvre leurs autres œuvres, à ajouter à découvrir : TMDb pour les films réalisés, BnF puis Open Library pour les livres.

## Revoir et relire
- Une fenêtre propose une œuvre terminée il y a plus d'un an, liée à une impression récente (thème, auteur ou réalisateur). Livre et film peuvent se répondre.
- Deuxième chance : œuvre notée 1 ou 2 il y a plus de deux ans, si une œuvre liée a depuis été notée 4 ou 5. Au plus une sur cinq.
- Après une nouvelle impression, ou à l'ouverture si rien n'a été terminé depuis trois semaines. Au plus une par semaine, à partir de 10 œuvres commentées. L'IA choisit ; l'appli vérifie et n'affiche que des textes d'origine. Coupée dans Réglages, « Coach et IA ».
- L'œuvre repart dans « À découvrir » ; la date et la note précédentes sont gardées.

## Profil
En haut à droite, en icônes : l'aide et les réglages. Puis le compte, « Mes impressions » et deux onglets ; Films précède Livres.
- **Portrait** (ce que j'aime) : Mon profil Rémanence, genres des œuvres terminées, auteurs ou réalisateurs.
- **Bilan** (ce que j'ai lu et vu) : trois chiffres, douze derniers mois, une carte par année, bilan de période. Graphiques à partir de 5 œuvres terminées par univers. Sans IA, sauf le bilan de période.

### Mon profil Rémanence
- Sans profil personnalisé : une ligne calculée sans IA, l'avancement vers le seuil et le bouton.
- Personnalisé, à la demande : à partir de 10 œuvres terminées ayant chacune une impression d'au moins 80 signes, écrite par la personne (ni verrouillée, ni synthèse). L'IA reçoit les chiffres de la bibliothèque, au plus 40 œuvres et 30 impressions (`persona-rules.js`).
- « Pourquoi ce profil ? » montre les œuvres derrière chaque phrase ; une phrase sans œuvre connue est retirée. « Mettre à jour » après 5 nouvelles œuvres terminées ; « Désactiver » efface le texte.
- Quand il devient possible : un bandeau une fois, puis un rappel dans la cloche.

### Bilan de période
Tous les 3, 6 (par défaut) ou 12 mois, ou jamais, une fenêtre félicite à l'ouverture : œuvres terminées, résumé par l'IA des impressions de la période (à partir de 3), « Trouver ma prochaine œuvre » et un cadeau. La première apparaît dès 3 œuvres terminées dans la période, les suivantes à partir de 2. « Revoir mon bilan de la période » est dans l'onglet Bilan.
Le cadeau est une seule œuvre, un pas à côté des habitudes, liée à une impression citée mot pour mot ou à un thème. Sans idée vérifiable, il n'apparaît pas.

## Réglages
- Rappels et notifications.
- Affichage : sombre (par défaut), clair ou automatique, pour cet appareil. La page de connexion reste sombre.
- Coach et IA : ton du coach, « Revoir et relire », « Comment l'appli utilise l'IA ».
- Messages et bilans : encouragements, fréquence du bilan.
- Comptes (propriétaire), Mes données, Se déconnecter.

## Aide
L'icône « ? », en haut à droite du profil, ouvre le mode d'emploi (`#modal-help` dans `index.html`, à tenir à jour), avec la visite guidée, le questionnaire de goûts et les nouveautés.

## Rappels et relances
Deux choses différentes.
- **Rappels dans l'appli** (la cloche) : toute œuvre « En cours », film ou livre, sans mise à jour depuis plus de 7 jours ; une série à regrouper ; le portrait prêt ; la notice sur l'IA tant qu'elle n'est pas lue (elle ne s'écarte pas). Glissé de côté, un rappel est écarté (avec « Annuler ») : une œuvre revient une semaine plus tard, une série seulement si elle grandit, le portrait à sa prochaine nouveauté.
- **Relances du coach** (notification sur le téléphone) : les livres seulement. Vers 19 h (heure de Paris), une par soir ; une par livre et par semaine, deux au maximum sans réponse. Phrases fixes, sans IA.
- Activation : la cloche puis la roue « Relances », sur chaque appareil. Sur iPhone, ajouter d'abord l'appli à l'écran d'accueil.
- Pour essayer une nouveauté des notifications : ajouter un ou deux rappels marqués « Essai », sans écriture en base.

## Sauvegarde
Réglages, « Mes données » : « Sauvegarder » télécharge un fichier (œuvres, impressions, discussions) ; « Restaurer » ajoute ce qui manque, sans écraser ni supprimer.

## Connexion et comptes
- Identifiant et mot de passe ; la session dure 30 jours sur l'appareil. « Se déconnecter » (en bas des Réglages) coupe aussi les notifications de cet appareil. Après 8 essais ratés, l'adresse attend 15 minutes.
- Le propriétaire (secret `APP_PASSWORD`) crée des comptes dans Réglages, « Comptes » ; le mot de passe généré n'est affiché qu'une fois. Chaque compte a ses données, sa sauvegarde et ses notifications. Les clés des services sont partagées.

## L'IA, les données et la vie privée
L'accès est protégé par une connexion. Les données sont dans une base Cloudflare D1.

| Usage | Ce qui part vers Gemini |
|---|---|
| Coach | l'œuvre (titre, résumé, genre, édition, longueur, série, « Ce qu'il faut savoir », progression), les titres et séries de la bibliothèque, les « Pas intéressé », les messages, les impressions sans cadenas de cette œuvre et d'autres, le jour et l'heure pendant une lecture |
| Bouton IA | la demande, les « Pas intéressé », la liste des œuvres avec séries, notes et impressions sans cadenas |
| Me proposer | la liste des œuvres, « J'ai aimé », les impressions sans cadenas, les genres et le texte du questionnaire |
| Cadeau | la liste des œuvres, les impressions sans cadenas |
| Questionnaire de démarrage | les genres, le texte saisi, les titres aimés et les titres à ne pas proposer |
| Profil personnalisé, bilan, revoir | une sélection d'œuvres et d'impressions sans cadenas |
| Ce qu'il faut savoir | le titre, l'auteur ou réalisateur, l'année, le genre, le résumé et le début d'un article de Wikipédia |
| « Est-il pour toi ? » avant l'ajout | comme le bouton IA, plus la fiche de l'œuvre et le début d'un article de Wikipédia |
| Photo, citation, livre introuvable, photo dans la fenêtre IA | la photo |
| Synopsis anglais | le texte à traduire |

- TMDb, Open Library, la BnF, Google Books et Wikipédia reçoivent les recherches (un titre ou un nom).
- La notice « Comment Rémanence utilise l'IA » attend dans la cloche jusqu'à ce qu'on touche « J'ai compris », et reste dans les Réglages. Elle ne s'ouvre pas d'elle-même.
- Le cadenas retire aussi, avant l'envoi, les citations d'une impression verrouillée présentes dans les anciens échanges. Il ne rappelle pas ce qui a déjà été envoyé.

## Pas encore fait
- Reprendre tout le cadrage de l'IA (coach, bouton IA, propositions), une fois le rangement du code terminé.
- Propositions hebdomadaires automatiques.
