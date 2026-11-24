use serde::{Deserialize, Serialize};

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
pub struct Env {
    pub branch: String,
    pub deployment: String,
    pub prod: bool,
    pub target: String,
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

fn target_lines<'a>(makefile: &'a str, target: &str) -> Vec<&'a str> {
    let mut lines = makefile.lines().skip_while(|l| !l.starts_with(&format!("{target}:"))).skip(1);
    std::iter::from_fn(|| lines.next()).take_while(|l| l.starts_with('\t') || l.trim().is_empty()).collect()
}

// The Makefile target that merges into `branch`, and the branch it merges from.
pub fn make_target(makefile: &str, branch: &str) -> Option<(String, String)> {
    makefile.lines().filter_map(|l| l.split_once(':').map(|(n, _)| n)).filter(|n| !n.is_empty() && !n.starts_with(['.', '\t', ' ', '#']) && !n.contains(' ')).find_map(|name| {
        let body = target_lines(makefile, name);
        let checkout = body.iter().any(|l| l.trim() == format!("git checkout {branch}"));
        let source = body.iter().find_map(|l| l.trim().strip_prefix("git merge ").map(|s| s.split_whitespace().next().unwrap_or_default().to_string()));
        source.filter(|_| checkout).map(|s| (name.to_string(), s))
    })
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

pub fn envs(yml: &str, makefile: &str) -> (Vec<Env>, Option<String>) {
    let mut source = None;
    let mut out: Vec<Env> = deployments(yml)
        .into_iter()
        .map(|(branch, deployment)| {
            let target = make_target(makefile, &branch);
            if source.is_none() {
                source = target.as_ref().map(|(_, s)| s.clone());
            }
            Env { prod: is_prod(&deployment, &branch), target: target.map(|(t, _)| t).unwrap_or_default(), branch, deployment }
        })
        .collect();
    out.sort_by_key(|e| e.prod);
    (out, source)
}

#[cfg(test)]
mod tests {
    use super::*;

    const KM: &str = "definitions:\n  steps:\n    - step: &deploy-sync\n        name: Test Deploy\n        deployment: Staging\npipelines:\n    branches:\n        staging:\n            -   step: *build-php\n            -   step:\n                    <<: *deploy-sync\n                    deployment: Staging_1_12\n                    name: Preprod_1_12\n\n        main:\n            -   step:\n                    deployment: Production_1_12\n        develop:\n            -   step:\n                    name: Sync\n    custom:\n        x:\n            - step:\n                deployment: Other\n";

    const MAKE: &str = ".PHONY: default merge-prod merge-preprod\ndefault: merge-preprod\n\nmerge-prod:\n\t@echo -n \"Are you sure? [y/N] \" && read ans\n\tgit pull\n\tgit checkout main\n\tgit merge develop\n\tgit push\n\nmerge-preprod:\n\tgit checkout staging\n\tgit merge develop\n\tgit push\n\nimport-prod:\n\t./sync.sh\n";

    #[test]
    fn deploying_branches_of_bitbucket_pipelines() {
        assert_eq!(deployments(KM), [("staging".to_string(), "Staging_1_12".to_string()), ("main".to_string(), "Production_1_12".to_string())]);
        assert!(deployments("image: php\n").is_empty());
    }

    #[test]
    fn makefile_merge_targets() {
        assert_eq!(make_target(MAKE, "main"), Some(("merge-prod".into(), "develop".into())));
        assert_eq!(make_target(MAKE, "staging"), Some(("merge-preprod".into(), "develop".into())));
        assert_eq!(make_target(MAKE, "staging-rag"), None);
    }

    #[test]
    fn environments_staging_first() {
        let (e, source) = envs(KM, MAKE);
        assert_eq!(e.iter().map(|x| (x.branch.as_str(), x.prod, x.target.as_str())).collect::<Vec<_>>(), [("staging", false, "merge-preprod"), ("main", true, "merge-prod")]);
        assert_eq!(source.as_deref(), Some("develop"));
        assert!(!is_prod("Preprod", "preprod") && is_prod("Production_1_12", "x") && is_prod("", "master"));
    }

    #[test]
    fn git_log_lines() {
        let c = commits("a1b2c3d\u{1f}2026-11-24\u{1f}MAX-901 Conserve le menu\nbad line\n");
        assert_eq!(c, [Commit { hash: "a1b2c3d".into(), date: "2026-11-24".into(), subject: "MAX-901 Conserve le menu".into() }]);
    }
}
