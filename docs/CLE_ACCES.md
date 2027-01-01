# Connexion avec l'empreinte (clé d'accès) : organisation proposée

Rien n'est codé. À valider avant.

## Principe
Le téléphone garde une clé secrète ; le serveur n'en reçoit que la partie publique. À la connexion, le serveur envoie un défi, le téléphone le signe après l'empreinte (ou le visage, ou le code). L'empreinte ne quitte jamais le téléphone. **Le mot de passe reste** : autre appareil, téléphone perdu, changement d'adresse du site.

## Parcours
- **Activer** : connecté, dans les réglages, « Se connecter avec l'empreinte » ; on redemande le mot de passe, pour qu'un téléphone prêté ne puisse pas ajouter une clé.
- **Se connecter** : un bouton « Avec l'empreinte » sur la page de connexion, sans taper d'identifiant.
- **Retirer** : la liste des appareils enregistrés, chacun supprimable. Pour un téléphone perdu, on le fait depuis un autre appareil.

## Fichiers
| Fichier | Rôle |
|---|---|
| `src/passkeys.js` (nouveau) | défis, enregistrement, vérification de la signature |
| `src/auth.js` | routes de connexion ouvertes ; même création de session et même limite d'essais que le mot de passe |
| `src/users.js` | deux tables de plus |
| `src/routes/account.js` | supprimer un compte supprime ses clés |
| `public/js/passkey.js` (nouveau) | dialogue avec le téléphone ; servi sans session |
| `public/js/login.js`, `public/login.html` | le bouton |
| `public/features/app/passkeys.js` (nouveau) | activer et retirer, dans les réglages |

## Base de données (ajouts seulement, rien de modifié)
- `passkeys` : identifiant de la clé, compte, identifiant affiché, clé publique, compteur, preuve, dates.
- `passkey_challenges` : empreinte du défi, usage, expiration (quelques minutes), à usage unique.

Les tables se créent seules au premier usage, **dans la vraie base aussi** après publication.

## Règles de sécurité
- Vérifier le défi, l'adresse du site, la signature, et que l'empreinte ou le code a bien été demandé.
- Les essais comptent dans la même limite que les mots de passe.
- Changer un mot de passe annule les clés du compte, comme il annule déjà ses sessions.
- Les clés ne figurent pas dans l'export des données.
- Une clé est liée à l'adresse exacte du site : les préversions ont leurs propres clés, et changer d'adresse oblige à les recréer.

## Décisions à prendre
1. **Vérification** : la bibliothèque `@simplewebauthn/server` (recommandé : éprouvée, compatible Cloudflare Workers ; c'est la première dépendance du projet, avec un `package.json`) ou un code écrit à la main (aucune dépendance, mais une erreur y serait une faille).
2. **Redemander le mot de passe** pour activer : recommandé.
3. **Pour qui** : tous les comptes (recommandé) ou le propriétaire seul.

## Ordre
1. Serveur et ses tests. 2. Page de connexion et réglages, tests d'écran. 3. Essai sur la préversion avec le téléphone. 4. Publication.

## Limite des tests
Ils simulent le téléphone : seul un essai réel dit si l'empreinte fonctionne.
