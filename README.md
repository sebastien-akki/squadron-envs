# Environments

Staging, then production, for each Squadron project: what each environment runs, what waits to go out, and the staging validation before production.

## Use

- **Environments** in an agent's toolbar opens the panel. The environments are the branches of `bitbucket-pipelines.yml` (`pipelines: branches:`) whose steps have a `deployment`; a deployment named like production, or the `main`/`master` branch, is production. The Makefile target that merges into each branch (`git checkout <branch>` and `git merge <source>`), such as `merge-preprod` or `merge-prod`, gives the delivery command and the source branch, `develop` otherwise.
- For each environment, after a `git fetch` at most every 5 minutes:
  - the commit deployed (the head of its branch on `origin`);
  - the commits of the source branch that wait to go out;
  - for production, the commits that would reach it **without going through staging**: the Makefile's `merge-prod` merges `develop`, not `staging`;
  - its URL, which you type once.
- **Validate staging**, once you have tested it, remembers the commit it runs. Changing staging afterwards shows it as no longer validated.
- **Deliver** opens New agent with the delivery: the agent shows you the commits that go out and waits for your go in the conversation, then runs `echo y | make <target>` (or the same git commands), follows the deployment pipeline, and checks the URL. For production, when staging is not validated as it is, or commits would skip it, the button asks a second click and the agent is told.
- Agents call `envs_status` before delivering anything. Claude Code asks you first.

## What it asks Squadron for

- **Run `git`**: `fetch`, `log`, `rev-parse` and `show` in the project's folder. The delivery itself is done by an agent, in its terminal, with your go.

## Build

```sh
rustup target add wasm32-wasip2
cargo test
cargo build --release --target wasm32-wasip2
```

Then in Squadron: Settings › Extensions › Add an extension › A folder on this computer.
