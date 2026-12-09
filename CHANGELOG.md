## 0.3.1 · 2026-12-09

- The panel follows the language of Squadron, and changes with it, from Squadron 0.86; before, it follows your system's.

## 0.3.0 · 2026-12-09

- A new panel: a summary line, the environments in a table, then the features to deliver and those waiting for a release in one table you sort, filter and drive with the keyboard (`?` shows the shortcuts).
- What waits for you, staging to validate and main not merged back, stands out at the top with its action.
- The URL of an environment opens in your browser; you add or change it with its own button.
- Delivering shows its result under the row you started it from.
- A feature withdrawn from staging by a revert is listed to deliver again, even without a new commit.
- Validating staging checks that it still runs the commit shown, so you never validate one you did not test.
- The delivery instructions given to the agent are now in English.
- Needs Squadron 0.73.0 or later.

## 0.2.0 · 2026-11-30

- Follows the merge-based git flow: deliveries to staging go through a pull request you merge (one ppr branch per feature, or develop where staging is fed by develop), never a direct merge or push.
- Staging lists the features to deliver and marks those withdrawn by a revert; production lists the features in staging waiting for a release, and the last release tag.
- A warning when main is not merged back into staging after a release.
- Production releases go through the Production release extension: the Makefile's merge-prod and merge-preprod targets are no longer used.

## 0.1.0 · 2026-11-24

- First version: the deployment branches of bitbucket-pipelines.yml, with what each runs and what waits to go out.
- Shows the commits that would reach production without going through staging, and remembers the staging validation.
- Deliver opens an agent that shows the commits, waits for your go, runs the Makefile's merge target and follows the pipeline; agents read `envs_status` first.
