# 0002: Cloudflare Workers static assets instead of Pages

Date: 2026-12-28. Status: accepted. Replaces the hosting part of [0001](0001-sveltekit-static-no-semantic-release.md).

## Context

Cloudflare recommends Workers with static assets for new sites and puts new features there; Pages only continues to work.

## Decision

- Deploy `build/` as the assets-only Worker `homepage`, configured in `wrangler.jsonc`. `static/_headers` works unchanged.
- The Worker's config stays in this repository. DNS, rules and API tokens of the domains are in OpenTofu, in the private home-ops repository.
- Wrangler is a pinned dev dependency, so CI and local deploys use the same version and Dependabot updates it.

## Rejected options

- **Staying on Pages**: works, but is no longer where Cloudflare invests.
- **`@sveltejs/adapter-cloudflare`**: adds a Worker script to a site that has no server code.

## Consequences

- `wrangler deploy` has `--dry-run`, so the workflow's `dry_run` input now checks the deploy too.
- Unknown paths still show the page with status 200, as on Pages (`not_found_handling`).
