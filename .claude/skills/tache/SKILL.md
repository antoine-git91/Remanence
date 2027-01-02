---
name: tache
description: Préparer puis réaliser une tâche de Rémanence décrite dans docs/IDEE_*.md.
---
Tâche demandée : $ARGUMENTS

1. Récupère la branche claude/idees : c'est là que les tâches sont les plus à jour. Lis le fichier docs/IDEE_*.md concerné et regarde ses maquettes. En cas de désaccord, le fichier a raison.
2. Refais le parcours de l'utilisateur, du premier au dernier écran touché par la tâche : ouvre l'appli avec des données de test (voir tests/), prends des captures et regarde-les. Cherche :
   - les étapes en trop, et ce qu'on demande ou affiche deux fois ;
   - les textes peu clairs ou qui se contredisent ;
   - les impasses : retour, annulation, liste vide, IA en panne, nouveau compte ;
   - les fenêtres, bandeaux ou messages qui arrivent en même temps ;
   - ce qui contredit docs/REGLES.md ou une autre tâche.
3. Réponds avec :
   - ce que tu as compris ;
   - cinq remarques au plus sur le parcours, la plus gênante d'abord : ce que tu as vu, où, et ce que tu proposes. Sépare les erreurs constatées des simples avis. Si tout va bien, dis-le, n'invente rien ;
   - les risques, tes questions et ton plan (étapes, fichiers touchés, tests).

   Arrête-toi là. Ne corrige aucune remarque sans l'accord d'Antoine ; ce qui sort de la tâche se propose pour docs/IDEES.md.
4. Après « go », code une seule étape, sur une nouvelle branche partie de main et non de claude/idees. Refais le parcours une fois codé, puis donne l'adresse de test.
5. Attends un nouveau « go » pour l'étape suivante, et « publie » pour mettre en ligne.
6. Une fois la tâche entière publiée, retire-la de docs/IDEES.md et supprime son fichier et ses maquettes.
