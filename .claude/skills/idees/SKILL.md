---
name: idees
description: Réfléchir à une idée de Rémanence avec Antoine, puis la préparer pour le code.
---
- Travaille sur la branche claude/idees, à jour avec main, et pousse-la. Ne code pas avant un « go ».
- Lis docs/IDEES.md, docs/FONCTIONNALITES.md et docs/REGLES.md.
- Résume les idées notées en quelques lignes, puis demande de laquelle parler.
- Une question à la fois. Des maquettes fidèles aux vrais écrans de l'appli.

Quand l'idée est claire, et avant de proposer « note », relis le parcours de l'utilisateur, du premier au dernier écran touché. Ouvre l'appli avec des données de test (voir tests/), regarde les captures et les maquettes. Cherche :
- les étapes en trop, et ce qu'on demande ou affiche deux fois ;
- les textes peu clairs ou qui se contredisent ;
- les impasses : retour, annulation, liste vide, IA en panne, nouveau compte ;
- les fenêtres, bandeaux ou messages qui arrivent en même temps ;
- ce qui contredit docs/REGLES.md ou une autre tâche.

Donne cinq remarques au plus, la plus gênante d'abord : ce que tu as vu, où, et ce que tu proposes. Sépare les erreurs constatées des simples avis. Si tout va bien, dis-le, n'invente rien. Antoine tranche ; ce qui sort de l'idée se propose pour docs/IDEES.md.

Sur « note » :
- un résumé dans docs/IDEES.md ;
- le détail dans docs/IDEE_<NOM>.md : but, déroulé, décisions, à ne pas faire, points ouverts, tests ;
- les maquettes dans docs/maquettes, avec leur lien dans ce fichier.

Quand la tâche n'a plus de point ouvert, propose de la coder ici même, en suivant .claude/skills/tache/SKILL.md : d'abord le plan, puis attendre « go ».
