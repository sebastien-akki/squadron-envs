use serde::{Deserialize, Serialize};

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
pub struct Env {
    pub branch: String,
    pub deployment: String,
    pub prod: bool,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
pub struct Commit {
    pub hash: String,
    pub date: String,
    pub subject: String,
}

fn indent(line: &str) -> usize {
    line.len() - line.trim_start().len()
}

fn key(line: &str) -> Option<String> {
    let t = line.trim();
    let name = t.strip_suffix(':')?.trim_matches(['\'', '"']);
    (!name.is_empty() && !name.contains(' ') && !name.starts_with('-') && !name.starts_with('<')).then(|| name.to_string())
}

pub fn is_prod(deployment: &str, branch: &str) -> bool {
    let d = deployment.to_lowercase();
    (d.contains("prod") && !d.contains("preprod")) || ["main", "master", "production", "prod"].contains(&branch)
}

// The branches of `pipelines: branches:` that deploy somewhere, in the file's order.
pub fn deployments(yml: &str) -> Vec<(String, String)> {
    let lines: Vec<&str> = yml.lines().filter(|l| !l.trim().is_empty() && !l.trim_start().starts_with('#')).collect();
    let Some(p) = lines.iter().position(|l| l.trim() == "pipelines:" && indent(l) == 0) else { return vec![] };
    let Some(b) = lines[p + 1..].iter().position(|l| l.trim() == "branches:").map(|i| i + p + 1) else { return vec![] };
    let base = indent(lines[b]);
    let mut out: Vec<(String, String)> = Vec::new();
    let mut level = None;
    let mut current: Option<String> = None;
    for line in &lines[b + 1..] {
        let i = indent(line);
        if i <= base {
            break;
        }
        if level.is_none() {
            level = Some(i);
        }
        if Some(i) == level {
            current = key(line);
            continue;
        }
        if let (Some(branch), Some(value)) = (&current, line.trim().strip_prefix("deployment:")) {
            let value = value.trim().trim_matches(['\'', '"']).to_string();
            match out.iter_mut().find(|(b, _)| b == branch) {
                Some(e) => e.1 = value,
                None => out.push((branch.clone(), value)),
            }
        }
    }
    out
}

// The line mentions the ticket key as a whole word: RM-12, not RM-123 nor XRM-12.
fn mentions(line: &str, key: &str) -> bool {
    line.match_indices(key).any(|(i, _)| !line[..i].ends_with(|c: char| c.is_ascii_alphanumeric()) && !line[i + key.len()..].starts_with(|c: char| c.is_ascii_digit()))
}

// From `git log --first-parent --format=%s <staging>`, newest first: the last delivery of the ticket was its revert.
pub fn withdrawn(log: &str, ticket: &str) -> bool {
    let key = ticket.to_lowercase();
    log.lines().map(str::to_lowercase).find(|l| mentions(l, &key)).is_some_and(|l| l.contains("revert"))
}

// Staging is fed by pull requests of develop, as in projects that kept a develop branch.
pub fn fed_by_develop(log: &str) -> bool {
    log.lines().take(30).map(str::to_lowercase).any(|l| ["merged in develop", "mergé dans develop", "merge branch 'develop'", "merge remote-tracking branch 'origin/develop'"].iter().any(|m| l.starts_with(m)))
}

// `git log --format=%h%x1f%cs%x1f%s`.
pub fn commits(log: &str) -> Vec<Commit> {
    log.lines()
        .filter_map(|l| {
            let mut p = l.split('\u{1f}');
            Some(Commit { hash: p.next()?.into(), date: p.next()?.into(), subject: p.next().unwrap_or_default().into() })
        })
        .collect()
}

pub fn envs(yml: &str) -> Vec<Env> {
    let mut out: Vec<Env> = deployments(yml).into_iter().map(|(branch, deployment)| Env { prod: is_prod(&deployment, &branch), branch, deployment }).collect();
    out.sort_by_key(|e| e.prod);
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    const KM: &str = "definitions:\n  steps:\n    - step: &deploy-sync\n        name: Test Deploy\n        deployment: Staging\npipelines:\n    branches:\n        staging:\n            -   step: *build-php\n            -   step:\n                    <<: *deploy-sync\n                    deployment: Staging_1_12\n                    name: Preprod_1_12\n\n        main:\n            -   step:\n                    deployment: Production_1_12\n        develop:\n            -   step:\n                    name: Sync\n    custom:\n        x:\n            - step:\n                deployment: Other\n";

    #[test]
    fn deploying_branches_of_bitbucket_pipelines() {
        assert_eq!(deployments(KM), [("staging".to_string(), "Staging_1_12".to_string()), ("main".to_string(), "Production_1_12".to_string())]);
        assert!(deployments("image: php\n").is_empty());
    }

    #[test]
    fn environments_staging_first() {
        let e = envs(KM);
        assert_eq!(e.iter().map(|x| (x.branch.as_str(), x.prod)).collect::<Vec<_>>(), [("staging", false), ("main", true)]);
        assert!(!is_prod("Preprod", "preprod") && is_prod("Production_1_12", "x") && is_prod("", "master"));
    }

    #[test]
    fn tickets_withdrawn_from_recette() {
        let log = "Mergé dans post-mep/20261130_1534 (pull request #986)\nMergé dans revert/RM-12 (pull request #50)\nMergé dans ppr/RM-123 (pull request #49)\nMergé dans ppr/RM-12 (pull request #40)\nMergé dans ppr/RM-7 (pull request #30)\n";
        assert!(withdrawn(log, "RM-12"));
        assert!(!withdrawn(log, "RM-123") && !withdrawn(log, "RM-7") && !withdrawn(log, "RM-1"));
        assert!(!withdrawn("Mergé dans ppr/RM-12 (pull request #60)\nMergé dans revert/RM-12 (pull request #50)\n", "RM-12"));
    }

    #[test]
    fn staging_fed_by_develop() {
        assert!(fed_by_develop("Mergé dans post-mep/20261130_1534 (pull request #986)\nMergé dans develop (pull request #984)\n"));
        assert!(fed_by_develop("Merged in develop (pull request #982)\n"));
        assert!(!fed_by_develop("Mergé dans ppr/RM-2315 (pull request #1)\nMergé dans main (pull request #2)\n"));
    }

    #[test]
    fn git_log_lines() {
        let c = commits("a1b2c3d\u{1f}2026-11-24\u{1f}MAX-901 Conserve le menu\nbad line\n");
        assert_eq!(c, [Commit { hash: "a1b2c3d".into(), date: "2026-11-24".into(), subject: "MAX-901 Conserve le menu".into() }]);
    }
}
