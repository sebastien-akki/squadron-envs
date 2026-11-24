## 0.1.0 · 2026-11-24

- Première version : les branches de déploiement de bitbucket-pipelines.yml, avec ce que chacune fait tourner et ce qui attend de partir.
- Montre les commits qui iraient en production sans passer par la staging, et retient la validation de la staging.
- Livrer ouvre un agent qui montre les commits, attend votre feu vert, lance la cible de fusion du Makefile et suit la pipeline ; les agents lisent `envs_status` d’abord.
