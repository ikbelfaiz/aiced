# Two-developer work plan

Read [the canonical requirements](AICED_REQUIREMENTS.md) first. Under [D-008 and D-009](DECISIONS.md), Balsem owns domain A and Ikbel owns domain B. Each owns design, backend, migrations, French UI, tests and documentation for their features.

Use the [ownership map](DOMAIN_OWNERSHIP.md), [proposed contracts](API_CONTRACTS.md) and [development workflow](DEVELOPMENT_WORKFLOW.md) alongside the [audit and release gates](IMPLEMENTATION_STATUS.md).

## Start independently

Both developers use the [team proposal register](TEAM_PROPOSALS.md) under D-010 and D-011 only after documenting client answers and suggestions for the specific gap. Record the choice and acceptance case before implementing it. Share changes affecting both domains through a small shared PR.

### A01 · Financial data and compliance developer

Branch `feature/a-scope-baseline` · Q27 · Start in `backend/identity/tests.py` and inspect `backend/identity/policies.py`.

Inventory current assigned and organization grants and add synthetic regression cases for inactive and revoked assignments, cross-organization access and technical users without financial grants. Document gaps in team and case scopes. Keep existing permissions unchanged. The first PR is ready when it reports observed behavior and test results, with no new privileges, endpoints or migration. It needs no CRM changes.

### Q27 · Multi-user access and manager supervision — Balsem (A), P0

Balsem owns this work from audit through acceptance, including changes inside CRM modules. Start with A01. Coordinate shared files and migration order with Ikbel.

1. Inventory who can read, create, change, assign, reassign and export each record. Distinguish creator, current assignee and manager. Document gaps against Q27 and [C1](API_CONTRACTS.md).
2. Implement approved personal, portfolio, case, team, department and organization scopes. Apply the same server checks to lists, searches, totals, details, writes, exports and direct links. Managers supervise only their authorized scope. Sensitive fields retain separate permissions.
3. Deliver manager assignment, delegation, reassignment and team supervision across clients, prospects, opportunities, interactions, follow-ups, Agenda, renewals, campaigns, actions and service cases. Preserve original authorship and audit who changed each assignment and when.
4. Test with synthetic agents in two teams, managers, direction, compliance, IT and another organization. Verify allowed and denied operations, access after revocation or transfer, unchanged history and consistent totals. Record results and remaining gaps in [implementation status](IMPLEMENTATION_STATUS.md).

Confirm manager read versus edit rights, creator access after transfer and treatment of pending work before enabling those rules. Keep existing restrictions until confirmed.

### B01 · CRM and commercial developer

Branch `feature/b-commercial-navigation` · §1, Q08–Q10 · Start in `frontend/src/app/App.tsx` and `frontend/e2e/navigation.spec.ts`.

Group the three existing views under “Prospects, Pipeline et Relances” using the current access checks. Preserve direct links to `/prospects`, `/opportunites` and `/prospects/relances`. Test authorized and restricted navigation, browser back, filter recovery and direct entry. Keep existing APIs and lifecycle states intact. The first PR needs no new grant, backend change or migration.

## Parallel backlog

Rows indicate suggested order within each column. Either developer can advance independently when their own prerequisites are satisfied.

| Order | A · Finance, integration and compliance | B · CRM, commercial and customer service | Integration check |
|---|---|---|---|
| 1 | A01, then Q27 scope contracts and Q07 date conventions | B01, then qualification UI and assessment tests | Check existing permissions first. Gate new business APIs on isolation tests. |
| 2 | Q28 correction review, financial input validation, Q26 reconciliation | Q08 qualification, Q09 opportunity transitions, Q10 linked tasks | C1 identity and C2 outcome evidence |
| 3 | BR-001–003, Q01–Q03, Q05, revenue and objectives | Q11 Agenda, Q12 visits, Q06 commitments | C3 reporting, C4 scheduled work |
| 4 | §8 role dashboards, Q14–Q17 segmentation and potential | Q13 actions and campaigns, preserve existing drafts during transition | C3 measures and C5 eligible audiences |
| 5 | §5 LAB/FT and KYC, Q18–Q25 | §6 registers, Q04 feedback and customer service tasks | C3 feedback and C4 restricted reminders |
| 6 | Reconcile dashboard totals and review policy gates | Complete cross-module navigation and scoped intelligence entry points | Joint end-to-end review, Q29 remains pending |

When a producer is unavailable, use synthetic contract examples locally and keep the affected production view unavailable. Continue with another independent slice. No real CARTHAGO connection is needed for either starting task.
