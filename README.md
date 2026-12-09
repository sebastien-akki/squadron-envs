# Environments

Staging, then production, for each Squadron project, with a merge-based git flow: what each environment runs, what waits to reach it, and the staging validation. Nothing is ever merged or pushed into staging or main directly: deliveries go through pull requests you merge.

## Use

- **Environments** in an agent's toolbar opens the panel. The environments are the branches of `bitbucket-pipelines.yml` (`pipelines: branches:`) whose steps have a `deployment`; a deployment named like production, or the `main`/`master` branch, is production.
- After a `git fetch --prune` at most every 5 minutes, for each environment: the commit deployed (the head of its branch on `origin`) and its URL, which you add once and then open in your browser with a click. Then:
  - **Staging**:
    - when staging is fed by pull requests of `develop` (its recent history merges `develop`), the commits of `develop` not in staging yet, and **Deliver develop to staging**;
    - otherwise, the `feature/<ticket>` branches with commits in neither staging nor production, each with **Deliver to staging**: a `ppr/<ticket>` branch made from staging, the feature merged into it with `--no-ff`, and the pull request to staging. A ticket withdrawn from staging by a revert is listed again, marked, and the agent reverts that revert first;
    - a warning when `main` is not merged back into staging after a release;
    - **Validate staging**, once you have tested it, remembers the commit it runs; changing staging afterwards shows it as no longer validated.
  - **Production**: the last `release/*` tag, and the features entirely in staging but not in production, which wait for a release. The release itself is prepared with the Production release extension (`mep`).
- The features to deliver and those waiting for a release share one table you sort, filter by state or text, and drive with the keyboard: `?` shows the shortcuts (`/` filter, `j` `k` move, Enter deliver, `v` validate staging, `d` deliver develop, `r` refresh).
- **Deliver to staging** opens New agent: the agent shows you the commits that go out and waits for your go, opens the pull request with `create_pull` for you to merge with "Merge commit", waits for it, follows the staging pipeline with `mep_pipeline` when that extension is installed, and checks the URL.
- Agents call `envs_status` before delivering anything. Claude Code asks you first.

## What it asks Squadron for

- **Run `git`**: `fetch`, `log`, `rev-parse`, `show`, `for-each-ref`, `rev-list` and `describe` in the project's folder. The delivery itself is done by an agent, in its terminal, with your go.

## Build

```sh
rustup target add wasm32-wasip2
cargo test
cargo build --release --target wasm32-wasip2
```

Then in Squadron: Settings › Extensions › Add an extension › A folder on this computer.
