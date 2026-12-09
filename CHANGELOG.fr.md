## 0.3.1 · 2026-12-09

- Le panneau suit la langue de Squadron, et en change avec elle, à partir de Squadron 0.86 ; avant, il suit celle de votre système.

## 0.3.0 · 2026-12-09

- Un nouveau panneau : une ligne de synthèse, les environnements dans une table, puis les features à livrer et celles qui attendent la MEP dans une seule table que vous triez, filtrez et pilotez au clavier (`?` affiche les raccourcis).
- Ce qui vous attend, la recette à valider et main pas remergée, ressort en haut avec son action.
- L’URL d’un environnement s’ouvre dans votre navigateur ; vous l’ajoutez ou la modifiez avec son propre bouton.
- Livrer affiche son résultat sous la ligne d’où vous l’avez lancé.
- Une feature retirée de la recette par un revert réapparaît à livrer, même sans nouveau commit.
- Valider la recette vérifie qu’elle fait toujours tourner le commit affiché : vous ne validez jamais un commit que vous n’avez pas testé.
- Les instructions de livraison données à l’agent sont désormais en anglais.
- Demande Squadron 0.73.0 ou plus récent.

## 0.2.0 · 2026-11-30

- Suit le flux git par merges : une livraison en recette passe par une PR que vous mergez (une branche ppr par feature, ou develop là où la recette est alimentée par develop), jamais par un merge ou un push direct.
- La recette liste les features à livrer et signale celles retirées par un revert ; la production liste les features en recette qui attendent la MEP, et le dernier tag de release.
- Une alerte quand main n’est pas remergée dans la recette après une MEP.
- La mise en production passe par l’extension MEP : les cibles merge-prod et merge-preprod du Makefile ne servent plus.

## 0.1.0 · 2026-11-24

- Première version : les branches de déploiement de bitbucket-pipelines.yml, avec ce que chacune fait tourner et ce qui attend de partir.
- Montre les commits qui iraient en production sans passer par la staging, et retient la validation de la staging.
- Livrer ouvre un agent qui montre les commits, attend votre feu vert, lance la cible de fusion du Makefile et suit la pipeline ; les agents lisent `envs_status` d’abord.
