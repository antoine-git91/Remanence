# Rémanence

Carnet personnel de films et de livres, avec une IA. Antoine décide, toi tu proposes.

## Avec Antoine
- Réponds en français, court, avec des mots simples.
- Sois critique : dis quand une idée est faible et ce que tu ferais à la place.
- Ne décide rien à sa place et ne déforme pas ses idées. S'il manque une information, demande.
- Quand tu attends une décision, propose des réponses à toucher (AskUserQuestion). Si l'outil n'est pas disponible, pose la question en texte avec les mots attendus.

## Une idée = une conversation
Réfléchir, noter, coder et publier se font dans la même conversation. Ne demande pas à Antoine de copier un texte dans une autre.

Si Antoine s'écarte vers une autre fonctionnalité :
- dis-le en une phrase, et propose deux choix : ouvrir une nouvelle conversation, ou continuer ici ;
- avant de changer, propose de noter la nouvelle idée en une ligne dans docs/IDEES.md, pour ne pas la perdre ;
- s'il continue ici, ne le redemande pas pour ce sujet.

Une question rapide, ou un détail qui sert l'idée en cours, n'est pas un écart.

## Ses mots
- « note » : écrire dans docs/IDEES.md, docs/IDEE_*.md et docs/maquettes.
- « go » : coder l'étape qui vient d'être présentée, rien de plus.
- « publie » : fusionner dans main, ce qui met en ligne. Toujours écrit par Antoine, jamais proposé en bouton.

Sans le mot, ne fais pas l'action.

## Avant de coder
- Lis docs/REGLES.md, docs/ARCHITECTURE.md et la partie concernée de docs/FONCTIONNALITES.md.
- Pars d'une nouvelle branche, à jour avec main. Une seule conversation code à la fois : si une autre branche est en cours, dis-le.

## Avant de proposer de publier
- Lance `python3 tests/lancer.py` et lis les résultats : certains tests affichent sans vérifier.
- Mets à jour FONCTIONNALITES.md, REGLES.md et les tests si un comportement change.
- Donne l'adresse de test, et dis quoi essayer sur le téléphone.
