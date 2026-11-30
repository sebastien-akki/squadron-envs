mod envs;

use envs::{Commit, Env};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use squadron_extension_api::{Agent, Extension, host, squadron_extension};
use std::collections::BTreeMap;
use std::time::{SystemTime, UNIX_EPOCH};

struct Envs;

fn en() -> bool {
    host::state_get("lang").as_deref() == Some("en")
}

// Named arguments first: `b = branch` would also match `$a:expr` and reach format! as an opaque expression.
macro_rules! t {
    ($fr:literal, $en:literal, $($k:ident = $v:expr),+) => {
        if en() { format!($en, $($k = $v),+) } else { format!($fr, $($k = $v),+) }
    };
    ($fr:literal, $en:literal $(, $a:expr)*) => {
        if en() { format!($en $(, $a)*) } else { format!($fr $(, $a)*) }
    };
}

#[derive(Serialize, Deserialize, Clone, Default)]
struct Validation {
    commit: String,
    at: u64,
}

#[derive(Serialize, Deserialize, Clone, Default)]
struct Config {
    urls: BTreeMap<String, String>,
    validated: BTreeMap<String, Validation>,
    fetched: u64,
}

#[derive(Serialize, Clone, Default)]
struct Feature {
    branch: String,
    ticket: String,
    // Commits in neither staging nor production: what a delivery to staging would bring.
    ahead: usize,
    // Commits not in production yet.
    waiting: usize,
    withdrawn: bool,
    last: Option<Commit>,
}

#[derive(Serialize, Clone, Default)]
struct Status {
    env: Env,
    url: String,
    head: Option<Commit>,
    // Staging fed by develop: the commits of develop not in staging yet.
    incoming: Vec<Commit>,
    // Staging: the features to deliver to it. Production: those in staging, waiting for a release.
    features: Vec<Feature>,
    // Staging: commits of production it lacks, as long as main is not merged back into it.
    behind: usize,
    // Production: the last release tag.
    release: String,
    validated: Option<Validation>,
    current: bool,
}

fn now() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |d| d.as_millis() as u64)
}

fn git(dir: &str, args: &[&str]) -> Result<String, String> {
    let args: Vec<String> = args.iter().map(|s| s.to_string()).collect();
    let out = host::exec("git", &args, Some(dir))?;
    if out.code != 0 {
        return Err(out.stderr.trim().to_string());
    }
    Ok(out.stdout)
}

fn count(dir: &str, args: &[&str]) -> usize {
    git(dir, args).ok().and_then(|s| s.trim().parse().ok()).unwrap_or_default()
}

fn config(root: &str) -> Config {
    host::state_get(&format!("envs:{root}")).and_then(|s| serde_json::from_str(&s).ok()).unwrap_or_default()
}

fn save(root: &str, c: &Config) {
    host::state_set(&format!("envs:{root}"), serde_json::to_string(c).ok().as_deref());
}

fn log(root: &str, range: &[&str]) -> Vec<Commit> {
    let mut args = vec!["log", "--no-merges", "--max-count=40", "--format=%h%x1f%cs%x1f%s"];
    args.extend_from_slice(range);
    envs::commits(&git(root, &args).unwrap_or_default())
}

struct Report {
    root: String,
    develop: bool,
    statuses: Vec<Status>,
    note: String,
}

// The feature branches on origin that are not entirely in production.
fn features(root: &str, staging: Option<&str>, main: &str, staging_log: &str) -> Vec<Feature> {
    let refs = git(root, &["for-each-ref", "--format=%(refname:short)", "refs/remotes/origin/feature/"]).unwrap_or_default();
    refs.lines()
        .filter_map(|r| {
            let ticket = r.strip_prefix("origin/feature/")?.to_string();
            let waiting = count(root, &["rev-list", "--count", r, "--not", main]);
            if waiting == 0 {
                return None;
            }
            let ahead = match staging {
                Some(s) => count(root, &["rev-list", "--count", r, "--not", s, main]),
                None => waiting,
            };
            let last = log(root, &["--max-count=1", r]).into_iter().next();
            Some(Feature { branch: r.trim_start_matches("origin/").into(), withdrawn: envs::withdrawn(staging_log, &ticket), ticket, ahead, waiting, last })
        })
        .collect()
}

// Each environment after a fetch at most every 5 minutes: what it runs and what waits to reach it.
fn report(folder: &str) -> Result<Report, String> {
    let root = git(folder, &["rev-parse", "--show-toplevel"]).map_err(|_| t!("Ce dossier n’est pas un dépôt git.", "This folder is not a git repository."))?.trim().to_string();
    let mut c = config(&root);
    let mut note = String::new();
    if now() - c.fetched > 300_000 {
        match git(&root, &["fetch", "--quiet", "--prune", "origin"]) {
            Ok(_) => {
                c.fetched = now();
                save(&root, &c);
            }
            Err(e) => note = t!("git fetch a échoué, état d’après la dernière récupération\u{a0}: {}", "git fetch failed, status as of the last fetch: {}", e),
        }
    }
    let list = envs::envs(&git(&root, &["show", "HEAD:bitbucket-pipelines.yml"]).unwrap_or_default());
    let main = list.iter().find(|e| e.prod).map_or("origin/main".to_string(), |e| format!("origin/{}", e.branch));
    let staging = list.iter().find(|e| !e.prod).map(|e| format!("origin/{}", e.branch));
    let staging_log = staging.as_deref().map(|s| git(&root, &["log", "--first-parent", "--format=%s", "--max-count=300", s]).unwrap_or_default()).unwrap_or_default();
    let develop = staging.is_some() && git(&root, &["rev-parse", "--verify", "--quiet", "origin/develop"]).is_ok() && envs::fed_by_develop(&staging_log);
    let all = features(&root, staging.as_deref(), &main, &staging_log);
    let statuses = list
        .into_iter()
        .map(|env| {
            let remote = format!("origin/{}", env.branch);
            let head = log(&root, &["--max-count=1", &remote]).into_iter().next();
            let validated = c.validated.get(&env.branch).cloned();
            let current = validated.as_ref().zip(head.as_ref()).is_some_and(|(v, h)| v.commit == h.hash);
            let mut s = Status { url: c.urls.get(&env.branch).cloned().unwrap_or_default(), head, validated, current, ..Default::default() };
            if env.prod {
                s.release = git(&root, &["describe", "--tags", "--abbrev=0", "--match", "release/*", &remote]).unwrap_or_default().trim().to_string();
                s.features = all.iter().filter(|f| staging.is_none() || (f.ahead == 0 && !f.withdrawn)).cloned().collect();
            } else {
                s.behind = count(&root, &["rev-list", "--count", "--no-merges", &main, "--not", &remote]);
                if develop {
                    s.incoming = log(&root, &[&format!("{remote}..origin/develop")]);
                } else {
                    s.features = all.iter().filter(|f| f.ahead > 0).cloned().collect();
                }
            }
            s.env = env;
            s
        })
        .collect();
    Ok(Report { root, develop, statuses, note })
}

fn view(r: &Report) -> Value {
    json!({ "type": "report", "develop": r.develop, "envs": r.statuses, "note": r.note })
}

fn lines(list: &[Commit]) -> String {
    list.iter().map(|c| format!("- {} {} ({})", c.hash, c.subject, c.date)).collect::<Vec<_>>().join("\n")
}

// A delivery to staging always goes through a pull request the user merges; production goes through the MEP extension.
fn draft(agent: &Agent, r: &Report, ticket: &str) -> Result<(), String> {
    let s = r.statuses.iter().find(|s| !s.env.prod).ok_or_else(|| t!("Ce projet n’a pas d’environnement de recette.", "This project has no staging environment."))?;
    let branch = &s.env.branch;
    let check = if s.url.is_empty() { String::new() } else { t!(", puis vérifie {} sur les écrans touchés", ", then check {} on the screens these changes touch", s.url) };
    let follow = t!(
        "Une fois la PR mergée, suis le pipeline de {b} avec l’outil `mep_pipeline` s’il est là (commit\u{a0}: `git rev-parse origin/{b}` après `git fetch`){c}. Ne merge et ne pousse jamais toi-même sur {b}, et jamais de rebase ni de force push sur une branche partagée.",
        "Once the pull request is merged, follow the {b} pipeline with the `mep_pipeline` tool if you have it (commit: `git rev-parse origin/{b}` after `git fetch`){c}. Never merge or push to {b} yourself, and never rebase or force push a shared branch.",
        b = branch,
        c = check
    );
    let (name, text, goal) = if ticket.is_empty() {
        if !r.develop {
            return Err(t!("Choisissez la feature à livrer en recette.", "Choose the feature to deliver to staging."));
        }
        (
            t!("Recette develop", "Staging from develop"),
            t!(
                "Livre develop en recette ({b}) par une pull request. Montre-moi d’abord les commits qui partent et attends mon feu vert dans cette conversation. Ensuite, ouvre la PR develop → {b} avec l’outil `create_pull` de Squadron, dis-moi de la merger en «\u{202f}Merge commit\u{202f}», et attends-la avec `wait_pull` (until merged).\n\n{f}\n\nCommits qui partent\u{a0}:\n{l}",
                "Deliver develop to staging ({b}) through a pull request. First show me the commits that go out and wait for my go in this conversation. Then open the develop → {b} pull request with Squadron's `create_pull` tool, tell me to merge it with “Merge commit”, and wait for it with `wait_pull` (until merged).\n\n{f}\n\nCommits that go out:\n{l}",
                b = branch,
                f = follow,
                l = lines(&s.incoming)
            ),
            t!("La PR develop → {} est mergée et la recette déployée.", "The develop → {} pull request is merged and staging deployed.", branch),
        )
    } else {
        let f = s.features.iter().find(|f| f.ticket == ticket).ok_or_else(|| t!("La feature {} n’a rien à livrer en recette.", "Feature {} has nothing to deliver to staging.", ticket))?;
        let again = if f.withdrawn {
            t!(
                "\n\n{t} a été retiré de la recette par un revert\u{a0}: sur la branche ppr, commence par annuler ce revert (`git revert -m 1 <merge de revert/{t}>`, retrouvé avec `git log --first-parent origin/{b}`), sinon git croira ses commits déjà livrés.",
                "\n\n{t} was withdrawn from staging by a revert: on the ppr branch, first revert that revert (`git revert -m 1 <merge of revert/{t}>`, found with `git log --first-parent origin/{b}`), or git will take its commits as already delivered.",
                t = ticket,
                b = branch
            )
        } else {
            String::new()
        };
        (
            t!("Recette {}", "Staging {}", ticket),
            t!(
                "Livre {t} en recette ({b}).\n1. `git fetch origin --prune`, puis montre-moi les commits de origin/feature/{t} qui ne sont pas encore en recette, et attends mon feu vert dans cette conversation.\n2. `git switch -c ppr/{t} origin/{b}`, puis `git merge --no-ff origin/feature/{t}`. Montre-moi chaque conflit et convenons de sa résolution avant de committer.\n3. `git push -u origin ppr/{t}`, puis ouvre la PR ppr/{t} → {b} avec l’outil `create_pull` de Squadron, titre «\u{202f}Recette {t}\u{202f}». Dis-moi de la merger en «\u{202f}Merge commit\u{202f}» en fermant la branche source, et attends-la avec `wait_pull` (until merged).{a}\n\n{f}",
                "Deliver {t} to staging ({b}).\n1. `git fetch origin --prune`, then show me the commits of origin/feature/{t} that are not in staging yet, and wait for my go in this conversation.\n2. `git switch -c ppr/{t} origin/{b}`, then `git merge --no-ff origin/feature/{t}`. Show me each conflict and agree on its resolution before committing.\n3. `git push -u origin ppr/{t}`, then open the ppr/{t} → {b} pull request with Squadron's `create_pull` tool, titled “Recette {t}”. Tell me to merge it with “Merge commit” and close the source branch, and wait for it with `wait_pull` (until merged).{a}\n\n{f}",
                t = ticket,
                b = branch,
                a = again,
                f = follow
            ),
            t!("La PR ppr/{} → {} est mergée et la recette déployée.", "The ppr/{} → {} pull request is merged and staging deployed.", ticket, branch),
        )
    };
    let d = json!({
        "name": name,
        "text": text,
        "goal": goal,
        "link": if s.url.starts_with("https://") { json!({ "key": s.env.deployment, "title": s.url, "url": s.url, "tone": "info" }) } else { Value::Null },
    });
    host::open_new_agent(&agent.id, &d.to_string());
    Ok(())
}

fn answer(kind: &str, agent: &Agent, m: &Value) -> Result<Value, String> {
    let text = |k: &str| m[k].as_str().unwrap_or_default().trim().to_string();
    Ok(match kind {
        "ready" | "refresh" => {
            if let Some(lang) = m["lang"].as_str() {
                host::state_set("lang", Some(if lang.starts_with("fr") { "fr" } else { "en" }));
            }
            view(&report(&agent.project)?)
        }
        "url" => {
            let r = report(&agent.project)?;
            let mut c = config(&r.root);
            let url = text("url");
            if url.is_empty() { c.urls.remove(&text("branch")) } else { c.urls.insert(text("branch"), url) };
            save(&r.root, &c);
            view(&report(&agent.project)?)
        }
        "validate" => {
            let r = report(&agent.project)?;
            let s = r.statuses.iter().find(|s| s.env.branch == text("branch")).and_then(|s| s.head.clone()).ok_or_else(|| t!("Branche introuvable sur origin.", "Branch not found on origin."))?;
            let mut c = config(&r.root);
            c.validated.insert(text("branch"), Validation { commit: s.hash, at: now() });
            save(&r.root, &c);
            view(&report(&agent.project)?)
        }
        "deliver" => {
            draft(agent, &report(&agent.project)?, &text("ticket"))?;
            json!({ "type": "opened" })
        }
        _ => return Err(format!("Unknown request {kind}.")),
    })
}

fn ticket_line(f: &Feature) -> String {
    let last = f.last.as_ref().map(|c| format!(", last commit {} {} ({})", c.hash, c.subject, c.date)).unwrap_or_default();
    format!("- {} ({}){}{}", f.ticket, f.branch, if f.withdrawn { ", withdrawn from staging by a revert" } else { "" }, last)
}

impl Extension for Envs {
    fn on_event(name: String, agent: Option<Agent>, data: String) {
        if name != "panel.message" {
            return;
        }
        let data: Value = serde_json::from_str(&data).unwrap_or_default();
        let m = &data["message"];
        let Some(agent) = agent else { return };
        let kind = m["type"].as_str().unwrap_or_default();
        let mut reply = answer(kind, &agent, m).unwrap_or_else(|e| json!({ "type": "error", "message": e }));
        reply["to"] = m["to"].clone();
        host::panel_post("main", &reply.to_string());
    }

    fn call_tool(name: String, _input: String, agent: Option<Agent>) -> Result<String, String> {
        let agent = agent.ok_or("Call this tool from an agent started by Squadron.")?;
        if name != "status" {
            return Err(format!("Unknown tool {name}."));
        }
        let lang = host::state_get("lang");
        host::state_set("lang", Some("en"));
        let r = report(&agent.project);
        host::state_set("lang", lang.as_deref());
        let r = r?;
        if r.statuses.is_empty() {
            return Ok("No deployment environment found: bitbucket-pipelines.yml has no branch with a deployment.".into());
        }
        let mut out = vec![format!(
            "Rules: features reach staging {} through a pull request the user merges with \"Merge commit\", and production through a release branch and a pull request to main, as the MEP extension's procedure does. Never merge or push to staging or main yourself, never rebase or force push a shared branch, and main is merged back into staging the same day as each release.",
            if r.develop { "from develop" } else { "one by one, each through a ppr/<ticket> branch made from staging" }
        )];
        for s in &r.statuses {
            let head = s.head.as_ref().map(|h| format!("{} {} ({})", h.hash, h.subject, h.date)).unwrap_or_else(|| "unknown".into());
            let mut block = format!("\n{} — branch {}{}\nDeployed head: {head}", s.env.deployment, s.env.branch, if s.url.is_empty() { String::new() } else { format!(", {}", s.url) });
            if s.env.prod {
                if !s.release.is_empty() {
                    block.push_str(&format!("\nLast release tag: {}", s.release));
                }
                block.push_str(&format!("\n{} feature(s) in staging, waiting for a release", s.features.len()));
            } else {
                block.push_str(if s.current { "\nValidated in its current state." } else { "\nNot validated in its current state." });
                if s.behind > 0 {
                    block.push_str(&format!("\nmain is not merged back into it: {} commit(s) of production missing.", s.behind));
                }
                if r.develop {
                    block.push_str(&format!("\n{} commit(s) of develop waiting to go to staging", s.incoming.len()));
                    if !s.incoming.is_empty() {
                        block.push_str(&format!(":\n{}", lines(&s.incoming)));
                    }
                } else {
                    block.push_str(&format!("\n{} feature(s) with commits not in staging yet", s.features.len()));
                }
            }
            if !s.features.is_empty() {
                block.push_str(&format!(":\n{}", s.features.iter().map(ticket_line).collect::<Vec<_>>().join("\n")));
            }
            out.push(block);
        }
        if !r.note.is_empty() {
            out.push(format!("\n{}", r.note));
        }
        Ok(out.join("\n"))
    }
}

squadron_extension!(Envs);
