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

macro_rules! t {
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
struct Status {
    env: Env,
    url: String,
    head: Option<Commit>,
    incoming: Vec<Commit>,
    unstaged: Vec<Commit>,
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
    source: String,
    statuses: Vec<Status>,
    note: String,
}

// Each environment branch against the branch the Makefile merges from, after a fetch at most every 5 minutes.
fn report(folder: &str) -> Result<Report, String> {
    let root = git(folder, &["rev-parse", "--show-toplevel"]).map_err(|_| t!("Ce dossier n’est pas un dépôt git.", "This folder is not a git repository."))?.trim().to_string();
    let mut c = config(&root);
    let mut note = String::new();
    if now() - c.fetched > 300_000 {
        match git(&root, &["fetch", "--quiet", "origin"]) {
            Ok(_) => {
                c.fetched = now();
                save(&root, &c);
            }
            Err(e) => note = t!("git fetch a échoué, état d’après la dernière récupération : {}", "git fetch failed, status as of the last fetch: {}", e),
        }
    }
    let (list, source) = envs::envs(&git(&root, &["show", "HEAD:bitbucket-pipelines.yml"]).unwrap_or_default(), &git(&root, &["show", "HEAD:Makefile"]).unwrap_or_default());
    let source = source.unwrap_or_else(|| if git(&root, &["rev-parse", "--verify", "--quiet", "origin/develop"]).is_ok() { "develop".into() } else { "HEAD".into() });
    let src = if source == "HEAD" { "HEAD".to_string() } else { format!("origin/{source}") };
    let staging = list.iter().find(|e| !e.prod).map(|e| format!("origin/{}", e.branch));
    let statuses = list
        .into_iter()
        .map(|env| {
            let remote = format!("origin/{}", env.branch);
            let head = log(&root, &["--max-count=1", &remote]).into_iter().next();
            let incoming = log(&root, &[&format!("{remote}..{src}")]);
            let unstaged = match (&staging, env.prod) {
                (Some(s), true) => log(&root, &[&format!("{remote}..{src}"), "--not", s]),
                _ => vec![],
            };
            let validated = c.validated.get(&env.branch).cloned();
            let current = validated.as_ref().zip(head.as_ref()).is_some_and(|(v, h)| v.commit == h.hash);
            Status { url: c.urls.get(&env.branch).cloned().unwrap_or_default(), head, incoming, unstaged, validated, current, env }
        })
        .collect();
    Ok(Report { root, source, statuses, note })
}

fn view(r: &Report) -> Value {
    json!({ "type": "report", "source": r.source, "envs": r.statuses, "note": r.note })
}

fn lines(list: &[Commit]) -> String {
    list.iter().map(|c| format!("- {} {} ({})", c.hash, c.subject, c.date)).collect::<Vec<_>>().join("\n")
}

// The agent does the merge and push, after showing what goes out and getting the user's go.
fn draft(agent: &Agent, r: &Report, branch: &str) -> Result<(), String> {
    let s = r.statuses.iter().find(|s| s.env.branch == branch).ok_or_else(|| t!("Environnement inconnu.", "Unknown environment."))?;
    let how = if s.env.target.is_empty() {
        t!("fusionne {} dans {} puis pousse", "merge {} into {} then push", r.source, branch)
    } else {
        t!("lance `echo y | make {}` (qui fusionne {} dans {} et pousse)", "run `echo y | make {}` (which merges {} into {} and pushes)", s.env.target, r.source, branch)
    };
    let mut text = t!(
        "Livre en {} ({}) : {}. Avant, montre-moi les commits qui partent et attends mon feu vert dans cette conversation. Ensuite, suis la pipeline de déploiement de {} jusqu’au bout{}.",
        "Deliver to {} ({}): {}. First show me the commits that go out and wait for my go in this conversation. Then follow {}'s deployment pipeline to the end{}.",
        s.env.deployment,
        branch,
        how,
        branch,
        if s.url.is_empty() { String::new() } else { t!(", puis vérifie {} sur les écrans touchés", ", then check {} on the screens these changes touch", s.url) }
    );
    if !s.incoming.is_empty() {
        text.push_str(&format!("\n\n{}\n{}", t!("Commits qui partent :", "Commits that go out:"), lines(&s.incoming)));
    }
    if s.env.prod {
        let staging = r.statuses.iter().find(|x| !x.env.prod);
        match staging.and_then(|x| x.validated.clone().filter(|_| x.current)) {
            Some(v) => text.push_str(&format!("\n\n{}", t!("La staging a été validée sur son commit {}.", "Staging was validated on its commit {}.", v.commit))),
            None => text.push_str(&format!("\n\n{}", t!("Attention : la staging n’est pas validée sur son état actuel.", "Warning: staging is not validated in its current state."))),
        }
        if !s.unstaged.is_empty() {
            text.push_str(&format!("\n\n{}\n{}", t!("Ces commits partiraient en production sans être passés par la staging, dis-le moi avant tout :", "These commits would reach production without going through staging, tell me before anything else:"), lines(&s.unstaged)));
        }
    }
    let d = json!({
        "name": t!("Livraison {}", "Delivery to {}", s.env.deployment),
        "text": text,
        "goal": t!("{} contient {} et sa pipeline de déploiement est verte.", "{} contains {} and its deployment pipeline is green.", branch, r.source),
        "link": if s.url.starts_with("https://") { json!({ "key": s.env.deployment, "title": s.url, "url": s.url, "tone": if s.env.prod { "err" } else { "info" } }) } else { Value::Null },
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
            draft(agent, &report(&agent.project)?, &text("branch"))?;
            json!({ "type": "opened" })
        }
        _ => return Err(format!("Unknown request {kind}.")),
    })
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
        let mut out = vec![format!("Rule: deliver to staging, have it validated, then to production. Changes come from the {} branch.", r.source)];
        for s in &r.statuses {
            let head = s.head.as_ref().map(|h| format!("{} {} ({})", h.hash, h.subject, h.date)).unwrap_or_else(|| "unknown".into());
            let mut block = format!("\n{} — branch {}{}{}\nDeployed head: {head}\n{} commit(s) waiting to go out", s.env.deployment, s.env.branch, if s.url.is_empty() { String::new() } else { format!(", {}", s.url) }, if s.env.target.is_empty() { String::new() } else { format!(", via make {}", s.env.target) }, s.incoming.len());
            if !s.incoming.is_empty() {
                block.push_str(&format!(":\n{}", lines(&s.incoming)));
            }
            if !s.env.prod {
                block.push_str(if s.current { "\nValidated in its current state." } else { "\nNot validated in its current state." });
            }
            if !s.unstaged.is_empty() {
                block.push_str(&format!("\nWould reach production without going through staging:\n{}", lines(&s.unstaged)));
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
