## 0.1.0 · 2026-11-24

- First version: the deployment branches of bitbucket-pipelines.yml, with what each runs and what waits to go out.
- Shows the commits that would reach production without going through staging, and remembers the staging validation.
- Deliver opens an agent that shows the commits, waits for your go, runs the Makefile's merge target and follows the pipeline; agents read `envs_status` first.
