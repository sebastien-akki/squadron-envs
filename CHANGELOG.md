## 0.2.0 · 2026-11-30

- Follows the merge-based git flow: deliveries to staging go through a pull request you merge (a ppr/<ticket> branch per feature, or develop where staging is fed by develop), never a direct merge or push.
- Staging lists the features to deliver and marks those withdrawn by a revert; production lists the features in staging waiting for a release, and the last release tag.
- A warning when main is not merged back into staging after a release.
- Production releases go through the Production release extension: the Makefile's merge-prod and merge-preprod targets are no longer used.

## 0.1.0 · 2026-11-24

- First version: the deployment branches of bitbucket-pipelines.yml, with what each runs and what waits to go out.
- Shows the commits that would reach production without going through staging, and remembers the staging validation.
- Deliver opens an agent that shows the commits, waits for your go, runs the Makefile's merge target and follows the pipeline; agents read `envs_status` first.
