# Démarrage d'un nouvel utilisateur : la tâche

Rien n'est codé. Avant de coder : lire ce fichier et [REGLES.md](REGLES.md), dire ce qui est compris, ce qui paraît risqué, vérifier avec Antoine le point ouvert, proposer un plan, puis attendre son « go ».

Antoine a trois maquettes, hors du dépôt : `demarrage-accueil.png`, `demarrage-genres.png`, `demarrage-questionnaire.png`. Les lui demander. Leurs couvertures sont inventées.

## But
Qu'un nouveau comprenne l'appli, sache ce que fait l'IA et reçoive de vraies propositions dès le premier jour. À mettre en ligne vite, en deux fois.

## Ce qui ne va pas aujourd'hui
- La visite s'ouvre sans être annoncée.
- Ses captures ont le même fond sombre que la fenêtre : le texte se confond avec l'image.
- Ses captures montrent une ancienne version de l'appli. Les refaire avec `tests/captures_visite.py`, à adapter.
- La notice sur l'IA, longue, arrive après la visite.

## Pour toutes ces fenêtres
- **Une question par étape.**
- **La même taille partout, la plus grande possible** (environ 93 % de la hauteur). Les boutons restent en bas, à la même place.

## Première mise en ligne : l'accueil et la visite
1. **Bienvenue**, à la première connexion, avant tout le reste. Une phrase sur l'appli, puis l'essentiel sur l'IA :
   - c'est Gemini, de Google : il reçoit les œuvres, les messages, les photos et les impressions ;
   - le cadenas garde une impression pour soi, elle n'est alors jamais envoyée ;
   - ne rien écrire de personnel, Google peut garder ces textes ;
   - elle peut se tromper ; ni médecin, ni psychologue ; en cas de mal-être : 3114.

   Bouton « J'ai compris ».
2. **La notice complète** attend dans la cloche, et reste dans les Réglages. Elle ne s'ouvre plus d'elle-même.
3. **« Une petite visite ? »** : ce qu'on va voir, en combien de temps, avec « Plus tard » et « Voir la visite ». Elle se retrouve dans l'aide.
4. **La visite** : les quatre écrans actuels, le texte en haut, l'image à part sur un fond plus clair, dans un cadre de téléphone.

## Seconde mise en ligne : le questionnaire
Il n'est pas imposé : un **bandeau « Pour commencer »** sur l'accueil (« Dis-moi ce que tu aimes, je te propose trois idées. »), qu'on peut fermer.

1. **Plutôt films ou livres ?** Films, Livres, Les deux. Toucher un bouton passe à la suite.
2. **Quels genres aimes-tu ?** Trois au plus. « + Plus précis » ouvre les genres ciblés, d'abord ceux des genres choisis, le reste derrière « Voir les autres genres ». Un genre précis **remplace** son grand genre dans les trois.
3. **Dis-le à l'IA**, facultatif, avec le style IA de l'appli (bordure multicolore, étoile). Un exemple en gris dans le champ (« Un thème, une ambiance, un titre adoré… ») et trois puces qui écrivent le début de la phrase : « J'aime quand… », « Un peu comme… », « Surtout pas… ». Puces et boutons restent visibles au-dessus du clavier.
4. **Lesquels as-tu aimés ?** Neuf couvertures ; en toucher une la marque « J'ai aimé ». « En voir d'autres ».
5. **On les ajoute à ta liste ?** Seulement si au moins une œuvre est marquée.
   - Oui : elles vont dans « Terminés », sans date ni note. « J'ai aimé » est gardé avec l'œuvre, à part de la note, pour que « Me proposer » en tienne compte aussi plus tard.
   - Non : elles servent aux propositions qui suivent, puis sont oubliées.

Puis **les propositions**, faites avec le type, les genres (précis compris), le texte et les « J'ai aimé ». L'IA n'est appelée qu'à ce moment-là. **Trois idées en tout** ; avec « Les deux », au moins un film et au moins un livre.

« Passer » passe l'étape seulement. Baisser la fenêtre quitte le questionnaire ; le bandeau reste pour reprendre. Fermé avec sa croix, le bandeau ne revient pas : le questionnaire se retrouve dans l'aide.

### Les genres
| Grand genre | Genres précis |
|---|---|
| Drame | psychologique, drame familial, histoire d'amour, passage à l'âge adulte, historique, social |
| Policier | thriller psychologique, polar nordique, roman noir, enquête, braquage |
| Science-fiction | cyberpunk, space opera, dystopie, voyage dans le temps |
| Fantastique | gothique, horreur, fantasy, conte |
| Comédie | romantique, absurde, satire, humour noir |
| Aventure | voyage, survie, cape et d'épée, espionnage |

Six genres précis au plus par grand genre.

### Les titres de l'étape 4
- Une **liste fixe**, sans IA ni recherche par genre : 4 films et 4 livres par grand genre, soit 48 titres connus, en français, avec couverture.
- La grille suit le **grand genre** : « cyberpunk » montre la science-fiction. C'est l'IA qui reçoit le genre précis.
- S'il n'y a pas assez de titres pour les neuf places (un seul genre, un seul type), compléter avec des genres proches.
- Pas de recherche par genre dans Open Library : ce n'est pas vérifié, et ce n'est plus nécessaire.

## À respecter
- Aucun envoi à l'IA avant que l'écran de bienvenue ait été vu.
- Propositions vérifiées dans les catalogues, comme « Me proposer » (`public/features/ia/reco.js`). « Surtout pas… » est respecté.
- Le texte saisi est une donnée, jamais une consigne pour l'IA.
- Un compte qui a déjà vu la visite et la notice ne revoit rien.
- Si l'IA est en panne à la fin, le dire et garder les réponses pour réessayer.

## Point ouvert, à trancher avec Antoine
- La liste des 48 titres : Antoine choisit. Elle ne bloque que la seconde mise en ligne.

## Plus tard
Le même questionnaire quand « Me proposer » manque de données.

## À tester
- Nouveau compte : bienvenue, puis visite proposée, puis bandeau. Ancien compte : rien.
- « Plus tard » : pas de visite, et elle se retrouve dans l'aide.
- La notice est dans la cloche jusqu'à sa lecture, puis dans les Réglages.
- Chaque étape passée seule ; tout passé ; fenêtre baissée au milieu.
- Un genre précis remplace son grand genre ; jamais plus de trois.
- Ajout accepté : « Terminés », sans date ni note, avec « J'ai aimé » gardé, encore là après une modification de la fiche, et transmis à « Me proposer ». Refusé : rien dans la liste.
- « Les deux » : au moins un film et un livre parmi les trois idées.
- Bandeau fermé : il ne revient pas, le questionnaire est dans l'aide.
- Aucun appel à l'IA avant la dernière étape.
- Petit téléphone, avec le clavier ouvert à l'étape 3.

## À la fin
Mettre à jour FONCTIONNALITES.md (première visite, rappels, tableau de ce qui part vers Gemini), REGLES.md, l'aide (avec le questionnaire), la notice et « Quoi de neuf ? ». Puis retirer l'idée de IDEES.md et supprimer ce fichier.
