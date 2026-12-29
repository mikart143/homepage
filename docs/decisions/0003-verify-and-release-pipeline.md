# 0003: One pipeline for checks, deployment and versions

Date: 2026-12-29. Status: accepted. Replaces the "no semantic-release" part of [0001](0001-sveltekit-static-no-semantic-release.md).

## Context

Five workflows ran side by side on each push. The site was deployed from a second build, not the one that was checked, and nothing looked at the live site. Versions had stopped at v1.1.0. The make-it-happen repository has the same needs.

## Decision

- Trunk-based: work goes straight to `main`. Only Dependabot opens pull requests.
- [verify.yml](../../.github/workflows/verify.yml) runs all checks: types, lint, format, build, browser test, CodeQL and Trivy. A newer push replaces the active run.
- [release.yml](../../.github/workflows/release.yml) starts when `Verify` is green on `main`. It deploys the tested files, compares the live sites with them, then creates the version. It is never cut off.
- semantic-release reads the commit messages: `fix` and `perf` give a patch, `feat` a minor, a breaking change a major version. It creates a tag and a GitHub release, and commits nothing.
- make-it-happen uses the same files and names. It is private, so it has no CodeQL.
- Actions are pinned to commits.
- Dependabot's minor and patch updates are merged when `Verify` passes, by a job in it. Major ones wait for a person. The job also starts `Verify` on `main`, because GitHub starts nothing after a merge by a workflow.

## Rejected options

- **release-please**: needs a pull request merged for each version, and a personal token for its checks.
- **A shared repository of reusable workflows**: a third repository for two users.
- **Copilot's approval as the gate for Dependabot**: passing tests are stronger evidence.

## Consequences

- semantic-release needs a newer Node than the site, so it has its own `release/` folder.
- Bot Fight Mode must stay off for the domains, because it blocks the live check from GitHub. This is set in the home-ops repository.
- The SBOM workflow is gone; GitHub's dependency graph reads `package-lock.json` itself.
