# Working in parallel

[Work plan](TEAM_WORKPLAN.md) · [Ownership](DOMAIN_OWNERSHIP.md) · [Contracts](API_CONTRACTS.md)

## Start a slice

Use separate clones or worktrees and a separate test database per developer. Point each coding agent at its own checkout. Read [the baseline](AICED_REQUIREMENTS.md), then pick one task and note the requirement IDs, paths, contract IDs and migration app in the shared PR description. For independent work, proceed immediately.

From a clean, up-to-date main branch, each developer runs only their own command in their checkout.

| Developer | First command |
|---|---|
| A | `git switch -c feature/a-scope-baseline` |
| B | `git switch -c feature/b-commercial-navigation` |

## Coordinate only where work overlaps

- Keep branches short. Sync with main before integration and review the actual diff. Avoid unrelated formatting and generated files.
- For a shared file, agree which developer lands the small wiring change. Keep feature code in separate modules. Report contract changes with a version and synthetic example.
- For a shared Django app, identify the current migration leaf and announce the next migration in the PR. The second developer can continue domain logic and tests while the first migration lands. Refresh main and inspect dependencies before generating the second migration. Preserve applied migrations and review any divergent leaves together.
- Use additive changes, verify rollback or forward recovery and preserve historical records. Never resolve a campaign state change by deleting drafts.

## Before merging

Include requirement IDs, test commands and results, outstanding gates, compatibility impact and a rollback note. Ask the other developer to review shared boundaries. Keep private sources, credentials and live records out of Git, fixtures, logs and agent prompts.

Check [CI](../.github/workflows/ci.yml) for setup. Its core and identity tests and frontend build cover only part of the application. Run relevant domain suites explicitly in an isolated synthetic environment.

- For A01, run `python backend/manage.py test identity` from the repository root. Add affected client isolation tests when changing grants.
- For B01, run `npm run build` from `frontend/` and run the navigation Playwright suite against a configured synthetic stack. Check direct links and restricted access.
- For schema work, verify migration consistency, clean installation and upgrade using the affected service settings. For integrations, test both sides of the contract and denial paths.

Update [implementation status](IMPLEMENTATION_STATUS.md) with evidence. Keep the [decision register](DECISIONS.md) for decisions and the [questions list](open-questions.md) for unresolved policy. No release of provisional policies or unconfirmed approval workflows.
