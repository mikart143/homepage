# 0003: One pipeline for checks, deployment and versions

Date: 2026-12-29. Status: accepted. Replaces the "no semantic-release" part of [0001](0001-sveltekit-static-no-semantic-release.md).

## Context

Five workflows ran side by side on each push. The site was deployed from a second build, not the one that was checked, and nothing looked at the live site. Versions had stopped at v1.1.0. The make-it-happen repository has the same needs.

## Decision

- Trunk-based: work goes straight to `main`. Only Dependabot opens pull requests.
- [checks.yml](../../.github/workflows/checks.yml) holds all checks: types, lint, format, build, browser test, CodeQL and Trivy. The two workflows below call it, so both check the same.
- [pull-request.yml](../../.github/workflows/pull-request.yml) runs the checks on pull requests.
- [release.yml](../../.github/workflows/release.yml) runs on every push to `main`: checks, deployment of the tested files, comparison of the live sites with them, version. A newer push stops the checks of an older run, but never a deployment.
- semantic-release reads the commit messages: `fix` and `perf` give a patch, `feat` a minor, a breaking change a major version. It creates a tag and a GitHub release, and commits nothing.
- make-it-happen uses the same files and names. It is private, so it has no CodeQL.
- Actions are pinned to commits.
- Dependabot's minor and patch updates are merged when the checks pass. Major ones wait for a person. An update of a package whose code reaches visitors is a `fix`, so it gives a patch version; those packages are the `dependencies` in `package.json`, today only Tailwind. The others are `devDependencies` and give no version. Svelte and SvelteKit are among them, because the site has no client-side code (`csr = false`). The merge job also starts `release.yml`, because GitHub starts nothing after a merge by a workflow.

## Rejected options

- **Separate workflows for checks and release on `main`**: tried first. GitHub did not start the second one after a merge by a workflow, so the update was never deployed.
- **release-please**: needs a pull request merged for each version, and a personal token for its checks.
- **A shared repository of reusable workflows**: a third repository for two users.
- **Copilot's approval as the gate for Dependabot**: passing tests are stronger evidence.

## Consequences

- semantic-release needs a newer Node than the site, so it has its own `release/` folder.
- Bot Fight Mode must stay off for the domains, because it blocks the live check from GitHub. This is set in the home-ops repository.
- The SBOM workflow is gone; GitHub's dependency graph reads `package-lock.json` itself.
