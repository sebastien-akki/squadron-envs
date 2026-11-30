## 0.2.0 · 2026-11-30

- Suit le flux git par merges : une livraison en recette passe par une PR que vous mergez (une branche ppr/<ticket> par feature, ou develop là où la recette est alimentée par develop), jamais par un merge ou un push direct.
- La recette liste les features à livrer et signale celles retirées par un revert ; la production liste les features en recette qui attendent la MEP, et le dernier tag de release.
- Une alerte quand main n’est pas remergée dans la recette après une MEP.
- La mise en production passe par l’extension MEP : les cibles merge-prod et merge-preprod du Makefile ne servent plus.

## 0.1.0 · 2026-11-24

- Première version : les branches de déploiement de bitbucket-pipelines.yml, avec ce que chacune fait tourner et ce qui attend de partir.
- Montre les commits qui iraient en production sans passer par la staging, et retient la validation de la staging.
- Livrer ouvre un agent qui montre les commits, attend votre feu vert, lance la cible de fusion du Makefile et suit la pipeline ; les agents lisent `envs_status` d’abord.
