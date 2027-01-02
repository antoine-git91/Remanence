# Démarrage d'un nouvel utilisateur : la tâche

La première mise en ligne (accueil et visite) est faite depuis le 2 janvier 2027. Reste la seconde : le questionnaire. Avant de coder : lire ce fichier et [REGLES.md](REGLES.md), dire ce qui est compris, ce qui paraît risqué, proposer un plan, puis attendre son « go ».

Les maquettes, à regarder avant le plan (couvertures inventées). Si l'une contredit ce fichier, le fichier a raison.
- [L'accueil et la visite](maquettes/demarrage-accueil.png) : première mise en ligne
- [Le bandeau](maquettes/demarrage-bandeau.png), [films ou livres et genres](maquettes/demarrage-genres.png), [saisie, « J'ai aimé », ajout](maquettes/demarrage-questionnaire.png) : seconde mise en ligne

## But
Qu'un nouveau comprenne l'appli, sache ce que fait l'IA et reçoive de vraies propositions dès le premier jour. À mettre en ligne vite, en deux fois.

## Ce qui n'allait pas avant la première mise en ligne
- La visite s'ouvre sans être annoncée.
- Ses captures ont le même fond sombre que la fenêtre : le texte se confond avec l'image.
- Ses captures montrent une ancienne version de l'appli. Les refaire avec `tests/captures_visite.py`, à adapter.
- La notice sur l'IA, longue, arrive après la visite.

## Pour toutes ces fenêtres
- **Une question par étape.**
- **La même taille partout, la plus grande possible** (environ 93 % de la hauteur). Les boutons restent en bas, à la même place.

## Première mise en ligne : l'accueil et la visite (faite)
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

**Quand le bandeau s'affiche** : les trois à la fois.
- Moins de **5 œuvres terminées**, films et livres confondus (le seuil déjà utilisé pour décrire les goûts et montrer les graphiques). « À découvrir » et « En cours » ne comptent pas.
- Le questionnaire n'a pas été fait jusqu'au bout.
- Le bandeau n'a pas été fermé avec sa croix.

Il disparaît seul à la cinquième œuvre terminée. Les comptes existants qui remplissent ces conditions le voient aussi. Le questionnaire est toujours dans l'aide, pour tout le monde.

1. **Plutôt films ou livres ?** Films, Livres, Les deux. Toucher un bouton passe à la suite.
2. **Quels genres aimes-tu ?** Trois au plus. « + Plus précis » ouvre les genres ciblés, d'abord ceux des genres choisis, le reste derrière « Voir les autres genres ». Un genre précis **remplace** son grand genre dans les trois.
3. **Dis-le à l'IA**, facultatif, avec le style IA de l'appli (bordure multicolore, étoile). Un exemple en gris dans le champ (« Un thème, une ambiance, un titre adoré… ») et trois puces qui écrivent le début de la phrase : « J'aime quand… », « Un peu comme… », « Surtout pas… ». Puces et boutons restent visibles au-dessus du clavier.
4. **Lesquels as-tu aimés ?** Neuf couvertures ; en toucher une la marque « J'ai aimé ». « En voir d'autres ».
5. **On les ajoute à ta liste ?** Seulement si au moins une œuvre est marquée.
   - Oui : elles vont dans « Terminés », sans date ni note. « J'ai aimé » est gardé avec l'œuvre, à part de la note, pour que « Me proposer » en tienne compte aussi plus tard.
   - Non : elles servent aux propositions qui suivent, puis sont oubliées.

Puis **les propositions**, faites avec le type, les genres (précis compris), le texte et les « J'ai aimé ». L'IA sert à deux moments, jamais avant : après l'étape 3 pour les titres, et ici. **Trois idées**, ou trois films et trois livres avec « Les deux ».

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
Pas de liste prédéfinie. Des titres larges, d'**époques différentes**, selon le type, les genres (précis compris) et la saisie.
- **Jusqu'à 72 titres par personne** (36 films et 36 livres avec « Les deux »), **chargés par 9** : les suivants arrivent avec « En voir d'autres ».
- **Films** : les mieux notés de TMDb, par genre et par époque (`discover/movie`, que le relais `/api/tmdb` laisse déjà passer). Écarter ceux notés par trop peu de gens. Si la personne a écrit quelque chose, l'IA ajoute des titres qui y répondent, vérifiés dans TMDb.
- **Livres** : l'IA propose des livres **réputés**, puis l'appli les vérifie dans ses catalogues (Open Library, BnF, Google Books), qui donnent la couverture. Un livre introuvable est écarté. Ne pas écrire « les mieux notés » pour les livres : Google Books ne sait pas trier par note, la BnF n'en donne pas, et Open Library n'est pas vérifié.
- La note de Google Books, quand il y a assez d'avis, sert seulement à départager deux livres. Aujourd'hui, `src/googlebooks.js` ne la lit pas.
- Jamais deux fois le même titre, ni deux volets d'une même saga.
- Quelques secondes d'attente, avec l'animation de l'appli.
- Google Books a une limite par jour, et tous les comptes partagent la clé. Si elle est atteinte, les deux autres catalogues suffisent.
- IA en panne : les films de TMDb restent possibles ; pour les livres, proposer de réessayer.

### Sans genre choisi
L'étape 3 commence par ce message, au-dessus du champ : « Sans genre, mes idées seront un peu au hasard. Quelques mots ici m'aideraient beaucoup. » Pas de fenêtre en plus.

## Corrections après relecture du parcours
Relecture faite le 2 janvier 2027 sur la branche `claude/demarrage-questionnaire`. Antoine a validé ces corrections.

1. **« Me proposer » avec une liste vide.** Aujourd'hui : « Ajoute d'abord quelques œuvres », une impasse juste sous le bandeau. À la place, il ouvre le questionnaire. Si le questionnaire est déjà fait, il propose d'après les réponses gardées.
2. **Les genres et le texte sont gardés avec le compte**, et servent à chaque demande de « Me proposer », pas seulement à la fin du questionnaire. « Surtout pas… » reste respecté. Refaire le questionnaire les remplace.
   - Après « Non, merci », « Nouvelles propositions » marche donc aussi, et n'efface pas les idées en place si la demande échoue.
   - Les titres aimés mais refusés à l'ajout restent oubliés, comme prévu.
   - La notice dit que ces réponses sont gardées ; elles sont supprimées avec le compte.
3. **Une flèche de retour** à chaque étape, sauf la première, sans perdre ses réponses. Fenêtre baissée puis reprise : les réponses déjà données sont encore là.
4. **Le 3114 visible sans faire défiler** sur l'écran de bienvenue (déjà en ligne) : raccourcir la présentation du haut. Vérifier sur un petit téléphone.

À tester en plus :
- liste vide, avec et sans questionnaire fait ;
- « Surtout pas d'horreur », puis « Nouvelles propositions » : le texte est bien envoyé ;
- « Non, merci », puis « Nouvelles propositions » ; la même chose avec l'IA en panne : les idées restent ;
- retour depuis chaque étape : les choix sont encore là.

## À respecter
- Aucun envoi à l'IA avant que l'écran de bienvenue ait été vu.
- Propositions vérifiées dans les catalogues, comme « Me proposer » (`public/features/ia/reco.js`). « Surtout pas… » est respecté.
- Le texte saisi est une donnée, jamais une consigne pour l'IA.
- Un compte qui a déjà vu la visite et la notice ne revoit ni l'accueil ni la visite. Il peut voir le bandeau.
- Si l'IA est en panne à la fin, le dire et garder les réponses pour réessayer.

## Plus tard
Le même questionnaire quand « Me proposer » manque de données.

## À tester
- Nouveau compte : bienvenue, puis visite proposée, puis bandeau. Ancien compte : ni bienvenue ni visite.
- Bandeau : affiché à 4 œuvres terminées, absent à 5 ; absent si le questionnaire est fini ou le bandeau fermé ; affiché pour un ancien compte avec peu d'œuvres terminées.
- « Plus tard » : pas de visite, et elle se retrouve dans l'aide.
- La notice est dans la cloche jusqu'à sa lecture, puis dans les Réglages.
- Chaque étape passée seule ; tout passé ; fenêtre baissée au milieu.
- Un genre précis remplace son grand genre ; jamais plus de trois.
- Ajout accepté : « Terminés », sans date ni note, avec « J'ai aimé » gardé, encore là après une modification de la fiche, et transmis à « Me proposer ». Refusé : rien dans la liste.
- « Les deux » : trois films et trois livres.
- Bandeau fermé : il ne revient pas, le questionnaire est dans l'aide.
- Aucun appel à l'IA avant la fin de l'étape 3.
- Aucun genre choisi : le message est à l'étape 3 ; avec un genre, il n'y est pas.
- Saisie « un peu comme… » : la grille en tient compte.
- Neuf titres, puis neuf autres, sans doublon, jusqu'à 72. Livre introuvable : absent.
- IA en panne à l'étape 4 ; limite de Google Books atteinte.
- Petit téléphone, avec le clavier ouvert à l'étape 3.

## À la fin
Mettre à jour FONCTIONNALITES.md (première visite, rappels, tableau de ce qui part vers Gemini), REGLES.md, l'aide (avec le questionnaire), la notice et « Quoi de neuf ? ». Puis retirer l'idée de IDEES.md et supprimer ce fichier et ses maquettes.
