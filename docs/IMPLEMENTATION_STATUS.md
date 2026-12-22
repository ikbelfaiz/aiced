# AICED implementation status and proposed roadmap

## B18 · Offline rehearsal, campaign scope and guide · 2026-12-22

[Domain B acceptance](DOMAIN_B_ACCEPTANCE.md) records 16 verified, 7 partial and 3 open. B-24 moved to partial. D-016 records the team proposals. Real publication, reconciliation, audience feeds and AI processing remain unavailable. No shared endpoint or migration changed.

The isolated backend run passed 32 tests across commercial_service and clients.tests_case_review, including rollback, omitted rows, replay, changed scope and revoked access. The frontend production build passed. Both TypeScript checks and all 24 mocked Chromium navigation tests passed, including limited-role, mobile and direct guide access.

Private material remains in 11 tracked files under two reference folders. Ignore new files and exclude both folders from the root Docker context and Git exports. A worktree-attributes archive check returned no private paths. Before distribution, review repository access, existing copies and history with the owners, arrange approved private storage and coordinate any removal. Ignore rules do not protect edits to tracked files.

## B17 · Gateway verification, visit recovery and register review · 2026-12-22

[Current audit](DOMAIN_B_ACCEPTANCE.md) now records 16 verified, 6 partial and 4 open checks. B-13 moved to verified for the bounded handoff. [API and review procedures](API_CONTRACTS.md) document retry lifetime, C2 evidence checks, C3 examples and the synthetic SQLite ledger. C5 tests recheck preferences and segment versions. No migration or new service. No production activation.

- An isolated Compose project served the compiled frontend through the gateway, IAM, Client, Commercial and Integration with a fresh synthetic PostgreSQL database. Fourteen Chromium journeys passed with campaign milestones enabled. Five overlapping checks passed with them disabled, including direct rejection, case alerts, renewal cohort reconciliation and the visit retry. The first campaign screenshot lacked a directory and the new renewal test initially looked up the wrong dropdown label. Both passed after test harness corrections.
- The visit test loses the server response after each successful post-visit creation. Both retries returned the original ID. The opportunity and appointment forms retain the retry UUID only until dismissed. Changed fields or subsequent edits cannot overwrite the original through replay.
- Four Agenda and eight campaign gateway checks passed, including IAM revocation, isolation, stale writes and audit behavior. The Agenda schema check now includes the existing party FK from migration 0018, verified against the database.
- PostgreSQL passed 149 Client, contract and service architecture tests. A separate 30-test run passed 26 Commercial and four register checks, with the register tests also included in the Client suite. The Excel CLI verified first review, byte-identical replay and invalid-row exit status. TypeScript and the production build passed. No actual workbook records were imported.
- Still open for release are real upstream interfaces, shared role acceptance, production publication, review of previously tracked references and deployment. No Git history change.

## Domain B acceptance review · B16 baseline · 2026-12-22

[Ikbel’s acceptance checklist](DOMAIN_B_ACCEPTANCE.md) covers the local B16 working tree. Of 26 checks, 15 have local verification, 7 are partial and 4 are open. These counts include integration and release checks. B16 navigation used mocked API responses. See B17 for the subsequent service runs. Review tracked private references before further distribution.

## B16 · Customer service, audience review and commercial intelligence · 2026-12-22

[Contract and offline instructions](API_CONTRACTS.md). The registers filter alerts under the existing case scope. Feedback coverage is labeled separately from satisfaction. The local workbook checker reads synthetic Excel files without publishing them. The C5 simulation reduced five account rows to four distinct people, then one eligible member, then zero on revocation. Balsem’s remote feature head remained 764096e during review. Live C5, source publication, identity reconciliation, evidence and Q27 remain separate.

Fidélisation opens due and overdue commitments. Filtering open work leaves the Q06 cohort intact. Documents intelligents opens manual visit history search. Recommandations links to overdue tasks and complaint reminders. These views use existing destination authorization and load no case data on entry.

Verification passed 135 Client tests with isolated PostgreSQL, 25 Commercial tests, 22 mocked Chromium navigation tests, navigation test type checking and the production build. Bundle size and dependency annotations generated warnings. No real recipients, workbook records, full gateway rollout or deployment tested.

## B15 · Prospect interaction shortcuts and campaign tracking · 2026-12-22

Source findings for P01–P09 are in the [team register](TEAM_PROPOSALS.md). ProspectsPage now links to the existing authorized call, email and visit forms. ClientWorkspace consumes each shortcut once. Qualification and conversion guidance describes commercial scope. Client identity handoff remains open. InteractionHistory drops submitted draft text so immediate Back restores the applied search.

P05 adds opt-in contact and response history for ongoing linked actions under the [Commercial contract](API_CONTRACTS.md). Disabled by default. Q13 remains partial for C5 selection, preferences, recipient-level reporting and verified attribution. No migration, sending or financial execution.

Verification on synthetic data passed 131 Client tests on disposable PostgreSQL, 22 Commercial service tests, the frontend build and 20 Chromium navigation tests using mocked responses. A separate restricted PostgreSQL check verified milestone persistence, cross-creator denial and stale versions with admission and audit dependencies mocked. The initial Client test configuration redirected HTTP to HTTPS. The isolated rerun used development settings. One intermittent Back failure passed five consecutive retries after the fix and the full browser suite passed. Build warnings concern bundle size and dependency annotations. No live gateway or production deployment tested in this increment.

## Development decisions · 2026-12-22

[D-010](DECISIONS.md) separates missing templates from production dependencies. D-011 requires source checks before using [team proposals](TEAM_PROPOSALS.md). D-012 confirms the supplied inventory is complete. P01–P09 have individual source findings in the register. Peer review and production gates remain separate. Earlier requests for templates do not block development. Delivery ratings and test results remain unchanged.

Static review on 2026-12-20 against [requirements v1.0](AICED_REQUIREMENTS.md) and application revision `7f77a44`. The baseline was present locally and untracked. This report covers code, declared schemas, routes and selected tests. Running deployments, applied migrations, data coverage, visual fidelity and test outcomes remain unverified. No private workbooks were needed.

**Main dependency.** Current CRM reports count visible records. Published account references lack the transactions, valuation history and effective ownership needed for performance reporting. Keep those reports available while building the underlying facts. Campaigns require an explicit transition because a database constraint admits drafts only.

## B14 · Commercial workspace usability · 2026-12-21

Second UI batch for §1. [Synthetic mobile records](ui-ux-audit/b14-commercial.png) show prospects, follow-ups and interactions. [Commercial styles](../frontend/src/commercial.css) stack fields and actions when the table has at most 1050 px available. Desktop tables remain in use above that width. [Filters](../frontend/src/features/CommercialFilters.tsx) collapse below 1000 px and count non-default options separately from search. Pipeline actions share the heading. The interaction summary shows its own period separately from the filtered count. No business rules or API changes.

The production build and TypeScript checks for the modified tests passed. The final isolated Chromium run passed 55 CRM tests with a 75-second per-test limit, excluding Management. The first run had three failures. Cases and visits now locate their synthetic records by search on paginated lists. Follow-ups initially timed out at 30 seconds. [Navigation coverage](../frontend/e2e/navigation.spec.ts) checks row bounds at 320, 390, 768 and 1440 px, keyboard disclosure, reload and reset. Screenshot review caught a fixed row height, now overridden for stacked rows. The runner rendered the arrow after Opportunités as a missing glyph. Physical devices, screen readers and other browser engines remain unverified.

## B14 · Agenda usability · 2026-12-21

First UI batch for §1 and Q11. [Audit](../UI_UX_AUDIT.md) findings A2, A3, A5, A6, A7 and R2 informed the changes. [Synthetic layout comparison](ui-ux-audit/b14-agenda.png) shows the desktop grid and narrower chronological views.

- [WeeklyCalendar](../frontend/src/features/agenda/WeeklyCalendar.tsx) uses [time blocks](../frontend/src/features/agenda/calendar.ts) to keep consecutive 15-minute appointments distinct. Appointments with intersecting hit areas share a button at the relevant time. Opening it shows the individual times, records and permitted actions. No data is merged. Closing the preview by keyboard returns focus to its trigger.
- [AgendaPage](../frontend/src/features/agenda/AgendaPage.tsx) starts with a list below 1000 CSS pixels unless the link requests the week grid. Grille toggles it. Filtres exposes month and search controls on narrow screens. Applied searches remain visible. Jump controls move focus to appointments or reminders. The daily summary is identified as separate from history.
- The preview uses the same action eligibility as the list. The original appointment, closure, interaction and permission APIs remain unchanged. This batch addresses Agenda only. Broader visual, accessibility and form findings remain open.

Verification passed on the isolated stack. TypeScript, the Agenda test type check and Vite completed with a bundle-size warning. All 54 selected Chromium scenarios across 14 files passed together. [Agenda tests](../frontend/e2e/agenda.spec.ts) use synthetic calendar responses for overlap geometry, focus, archive inspection, sticky hours and overflow checks at 1440, 1024, 768, 390 and 320 px. The first appointment heading was visible at 320 × 740 in the compact fixture. Physical touch devices and screen readers remain unverified.

## B13 · Commercial journey validation · 2026-12-21

[Commercial journey tests](../frontend/e2e/commercial-journeys.spec.ts) create synthetic records through the UI and exercise the existing gateway and services. No mocked business responses in these three tests.

| Scope | Journey | Verified boundary |
|---|---|---|
| Q08–Q12 | Qualify a prospect, schedule and complete a visit, open its report from history, create an opportunity, add two reminders and mark the opportunity lost from Agenda. | Only the opportunity objective moves to cancelled history with the loss reason. The independent reminder stays open. A manual win is unavailable. |
| Q04, Q06, Q10–Q11, §6 | Give the same client a complaint and a renewal on the same date. Resolve the complaint from its Agenda link, record feedback, return and complete the renewal. | The renewal remains actionable after complaint closure. Both records appear once in history and the recorded feedback cannot be entered twice through the form. |
| §1, Q13, Q27 | On a 390 px viewport, open Fidélisation, create a campaign and an action, attempt premature closure, finish the action and close the campaign. Open the linked URL in a separate IT session. | Closure waits for open work. History persists after reload. The restricted session sees no action data and receives HTTP 403 on campaign detail. |

The first run exposed a version conflict when immediately creating another reminder after returning to the pipeline. [FollowupTasks.tsx](../frontend/src/features/prospects/FollowupTasks.tsx) now awaits the active query refresh before navigation. Backend version checks and authorization are unchanged.

TypeScript, the separate journey test type check and the Vite build passed with a bundle-size warning. All 53 selected Chromium tests across 14 files passed together on the corrected build in four minutes, including concurrent edit rejection.

This covers the commercial side of step 6. Joint review with domain A, production data, physical mobile devices and pending C2, C4 and C5 integrations are outside this run.

## B12 review · 2026-12-21

This pass addresses the personal scheduling gap in Q11–Q12. It does not close every remaining CRM requirement. See [requirements](AICED_REQUIREMENTS.md), [shared dependencies](API_CONTRACTS.md) and [open questions](open-questions.md).

| Scope | Confirmed functionality and evidence | Remaining dependency |
|---|---|---|
| B01, B10, B11 · §1, §4 | Commercial tabs, contextual links and guarded intelligence navigation in `frontend/src/components/layout/Navigation.tsx` and `frontend/src/features/intelligence/`. | Approved intelligence workflows, joint review and domain A reporting. |
| B02–B04 · Q08–Q10 | Qualification, pipeline stages, amount summaries and linked task history in `frontend/src/features/prospects/`, `opportunities/OpportunityPipeline.tsx` and `backend/commercial/followups.py`. | Identity handoff and C2 verified evidence for an opportunity win. No manual substitute. |
| B05–B06 · Q11–Q12 | `frontend/src/features/clients/ClientWorkspace.tsx` and `agenda/AppointmentEditor.tsx` share the Agenda form. A booking from a client or prospect fixes the record and organization. The calendar opens on the selected day. Saving under filters offers a link to that day. | Team scope, C4 compliance sources, official visit template and delegation policy. |
| B07 · Q06 | Explicit commitments and their own dated reminders in `backend/clients/renewals.py` and `frontend/src/features/clients/Renewals.tsx`. | Assignment policy and source evidence. |
| B08 · Q13 | Personal actions, campaign planning and linked progress in `backend/commercial_service/campaigns.py`. | C5 eligibility, communication preferences, delegation and attribution. |
| B09 · §6, Q04 | Case registers, linked reminders and valid feedback in `backend/clients/cases.py`. | Import mapping, dedicated permissions, other feedback sources and invitation denominator. |

`AgendaPage.tsx` checks the appointment start against the browser clock before offering completion or absence. A visit requires a linked record for a report. An absence remains possible without one after the start. Editing and cancellation keep their existing rules. `backend/clients/agenda.py` remains authoritative for time, scope, versions and duplicates. No schema, API, CARTHAGO or permission changes.

Verification passed on the isolated synthetic stack. TypeScript and Vite completed with a bundle-size warning. All 50 selected Chromium tests in 13 files passed together. `agenda.spec.ts` covers prospect scheduling, rescheduling, timing restrictions, filtered saves and unlinked absence. `visits.spec.ts` exercises booking from a client record through the completed report. `navigation.spec.ts` uses mocked permissions to check missing write access and an unauthorized organization. No production deployment.

## B11 update · 2026-12-21

§1 and §4 SR, Q27 DC. Step 6 commercial intelligence navigation is implemented in `frontend/src/features/intelligence/pages.ts`, `CommercialIntelligence.tsx`, `frontend/src/app/App.tsx` and `frontend/src/components/layout/Navigation.tsx`. The three routes under `/intelligence-commerciale/` require client access. Their links reuse authorized CRM destinations and retain the existing destination checks. Renewals require financial access. These pages request no business records.

Fidélisation, Documents intelligents and Recommandations describe unavailable functions and distinguish existing tools. No automatic targeting, document processing, scoring, generated suggestions, AI assistant, new API or policy is enabled. [Workflow questions](open-questions.md) and the joint review remain open.

Verification passed on the isolated synthetic stack. TypeScript and Vite completed with a bundle-size warning. All 47 selected Chromium regressions across 13 files passed together after isolating the Agenda archive test by its unique synthetic name. Four mocked navigation scenarios cover direct denials, permission-specific shortcuts, absence of business requests on entry, saved pipeline filters and navigation at 320 px. No production deployment.

## B10 update · 2026-12-21

Commercial navigation (§1 SR, Q08–Q12 DC and §6 SR). This frontend increment covers links and return paths. The existing business rules and remaining gaps below still apply.

- `frontend/src/components/layout/Navigation.tsx` and `AppShell.tsx` keep applied queries in the mounted session. Explicit returns to prospects, pipeline and interaction history restore filters and page. The follow-up views retain independent queries. A full reload keeps the current URL and clears the in-memory return destinations.
- `frontend/src/features/prospects/FollowupTasks.tsx` links tasks to their prospect or exact opportunity. `clients/ServiceCases.tsx` returns to the last client tab only for the matching client. Existing permission gates still apply.
- `frontend/src/features/interactions/interactionPath.ts`, `InteractionHistory.tsx`, `agenda/AgendaPage.tsx` and `clients/ClientWorkspace.tsx` open the recorded exchange by ID through the existing scoped detail API. Visit bookmarks retain `visite`. Other exchanges use `interaction`. The full history remains reachable. Browser Back and Forward synchronize the history search.
- Scoped intelligence entry points and the joint review in step 6 of the team plan remain separate. No change to backend contracts, policies, CARTHAGO, database or finance.

Verification on the isolated synthetic stack included the preceding Agenda changes. TypeScript and the Vite production build passed with a bundle-size warning. The first browser run exposed a Client 360 rendering regression across the nested permission outlet. Moving session context above both route levels fixed it. The corrected build passed 42 of 43 CRM tests together. After correcting a dropdown locator in the test, all 11 mocked navigation tests passed again, covering the remaining case. All 43 selected scenarios passed across these runs. No deployment or production-data test.

## B09 update · 2026-12-21

Local review only. `frontend/src/features/clients/ServiceCases.tsx` and `backend/clients/cases.py` implement manual registers at `/reclamations`, filtered links from Client 360 and dated Agenda reminders. A linked complaint preserves the request, its feedback and its history. No workbook import, CARTHAGO writes, new IAM grants, approval automation or reporting dashboard. Confirm the access and lifecycle choices before production.

The initial 140 Django tests and the frontend build passed. An isolated gateway exercise found a reference lookup failure on PostgreSQL. Exact UUID matching fixed it. The repeat exercise verified creation, escalation, linked lookup, resolution and two ratings yielding 50% CSAT. The existing local stack received additive Client migrations `0024_cases` and `0025_cases` after backup checksum verification. Before and after counts matched for parties, prospects, appointments, interactions and opportunities. Health, migration plan, served bundle and anonymous denial checked. Manual acceptance and backup restoration remain unverified.

After the reference fix, all three focused case tests and 24 isolated Chromium tests passed across Agenda, campaigns, cases, linked follow-ups, navigation, renewals and visits. Navigation tests use mocks. A separate synthetic gateway check verified proposal completion, empty CSAT and active reminder filtering.

## B08 update · 2026-12-21

Q13 is partial. `frontend/src/features/campaigns/CampaignsPage.tsx` serves `/actions` and `/campagnes`. Creators can plan individual actions, coordinate actions under a campaign, review progress and record outcomes. Earlier preparations are private and read-only under Archives personnelles. The activity report now labels the existing campaign count correctly. No change to reporting formulas or IAM grants.

`backend/commercial_service/campaigns.py`, `backend/commercial/campaign_contract.py` and `backend/commercial_store/migrations/0006_actions.py` keep Commercial as sole writer. The existing table, creator/organization protections, version checks, audit delivery and write gate are preserved. The signed event retains its legacy wire name. See [contract](API_CONTRACTS.md) and [open questions](open-questions.md). Audience selection, preferences, delegation, behavioral outcomes and attribution remain pending. No bulk delivery, contact or automatic renewal occurs.

Verification passed for the production build, 20 Commercial tests, 8 campaign and 7 reporting gateway check groups, and 20 browser tests covering campaigns, activity, management, layouts and navigation. The service-outage browser test was skipped. All four campaign browser tests passed again after batching progress counts. The isolated stack initialized cleanly and the migration drift check passed. On the existing local stack the backup checksum, pre/post counts, migration plan, health, served bundles and anonymous denial were verified. Archive isolation used a disposable synthetic row. Restore was not exercised. Do not reverse the migration over live plans. A draft-only schema cannot represent them.

## B07 update · 2026-12-21

Q06 is implemented for explicit CRM commitments. `backend/clients/renewals.py` owns the date logic, scoped cohort and versioned actions. `frontend/src/features/clients/Renewals.tsx` supports Client 360, the global follow-up worklist and Agenda. A single linked reminder shares the commitment ID and has its own date. Only the corresponding outcome closes it. No CARTHAGO mutation, auto-renewal, inferred CEA schedule or change to financial dashboards. See [C3 contract](API_CONTRACTS.md) and [assumptions](open-questions.md). B05–B07 await manual validation.

Shared changes for peer review include `backend/config/urls.py`, `backend/contracts/additions.py`, `backend/service_architecture/ownership.py` and `scripts/s5_database.py`. Client migrations are `0022_renewals` and consumer merge `0023_renewals`. For an existing split deployment, apply the consumer migration with the migration role and grant only SELECT, INSERT and UPDATE on `public.clients_renewal` to the Client runtime role. New installations use the same grants. Keep the table and history on application rollback.

Verification passed for both migration drift checks, clean isolated initialization, 137 Django tests across clients, contracts and service architecture, frontend build and 19 Chromium tests covering renewals, agenda, visits, linked follow-ups and navigation. Navigation uses mocked responses. Synthetic tests include permission revocation, cross-customer denial, an empty cohort, late completion, duplicate references, separate reminder rescheduling, stale writes, and IT denial. The existing local stack was upgraded after backup checksum verification. Health, served bundle, anonymous denial, runtime grants, migration plan and unchanged aggregate counts were checked. Restore and production volume testing remain unverified.

## B06 update · 2026-12-21

Q12 is ready for local review against the confirmed fields. The official report template is pending. B05 and B06 still await manual validation. `backend/clients/visits.py`, `workspace.py`, `workspace_views.py` and `agenda.py` handle scoped completed visits, author attribution, versioned revisions and transactional appointment closure. No-show and cancellation stay in the private calendar and do not count as visits. Legacy narrative interactions remain readable.

`frontend/src/features/interactions/VisitReport.tsx`, `InteractionHistory.tsx`, `features/clients/ClientWorkspace.tsx` and `features/agenda/AgendaPage.tsx` support scheduled and unscheduled reports. Users can separately confirm a prefilled opportunity, a follow-up call or an authorized prospect reminder. The original agent owns the proposed next action. One optional plain-text attachment is limited to 40,000 UTF-8 bytes within the 64 KiB total JSON request limit. See [open questions](open-questions.md) for outstanding decisions. Revisions and annexes increase interaction response size. Volume testing remains open.

The initial synthetic backend suite passed 132 tests across clients, contracts and architecture. All four focused tests in `backend/clients/tests_visits.py` passed after adding checks for legacy upgrades, reporting totals and attachment size. The frontend build and 18 Chromium tests passed across visits, agenda, interactions and navigation. Navigation uses mocks. Migration checks passed for both settings. The isolated stack initialized cleanly. The local Client upgrade applied `0020_visits` and consumer merge `0021_visits` after a checksum-verified backup. Health, bundle, anonymous denial, unchanged aggregate counts and migration plan were checked. Retain both nullable columns on rollback. Earlier code cannot display structured reports. Restore was not exercised.

## B05 update · 2026-12-21

Q11 remains partial. `frontend/src/features/agenda/AgendaPage.tsx` adds a day list, period navigation, private internal meetings, optional CRM links, search, rescheduling, completion and cancellation history. `AgendaSources.tsx` displays dated B04 reminders separately for the selected period and reuses the original task controls. A reminder is never copied into an appointment. The broader reminder filter only includes authorized CRM records. Private appointments stay owner-only.

`backend/clients/agenda.py` filters linked records before search, pagination and counts. Closing a linked event writes the existing interaction at the scheduled start, with a separate closure timestamp. Unlinked summaries stay private. A visit currently records narrative notes. Q12 structured reports, explicit team permissions, C4 restricted tasks, complaints and renewals remain outstanding. No compliance policy is activated.

Verification used synthetic fixtures. Django passed 129 Client, contract and architecture tests plus 19 Commercial tests. The production frontend build and 16 Chromium tests passed across `agenda.spec.ts`, `linked-followups.spec.ts` and `navigation.spec.ts`. The latter uses mocks. Fixed a prospect search timing issue found during navigation testing. Both Client migration checks and isolated service initialization passed. The local upgrade applied `clients/0018_agenda` and the consumer merge `0019_agenda` after backup checksum verification. Health, anonymous denial, served bundle, pending migrations and aggregate record counts were checked. Restore was not rehearsed. Keep the nullable fields on rollback and preserve archived data. Older code cannot distinguish archived appointments.

## B04 update · 2026-12-20

Q10 is partial. `frontend/src/features/prospects/FollowupTasks.tsx` adds explicit reminders from the existing prospect worklist and opportunity pipeline. The old next actions and dashboard counts remain independent. `backend/commercial/followups.py` implements scheduling, responsibility, filtering, duplicate checks, call attempts, rescheduling and closure history. `backend/clients/prospects.py` and `backend/commercial/lifecycle.py` apply scoped changes and outcome-specific closure. Only verified completion can trigger a win. No KYC or LAB/FT alert is updated.

Nullable JSON fields retain reminders on versioned parent records. The scoped list reads in `backend/clients/followups.py` and `backend/commercial_service/pipeline.py` filter matching tasks before paging parents. Large histories and scan costs still need volume testing. See [API contracts](API_CONTRACTS.md) and [open questions](open-questions.md).

Verification used isolated synthetic data. The backend runs passed 125 Client, contract and architecture tests plus 19 Commercial tests. After tightening closure and history access, all 18 focused backend tests passed again. The production frontend build and all 18 Playwright tests across navigation, prospects, pipeline, follow-ups and linked follow-ups passed. The existing local deployment passed health checks, served the built asset and had no pending Client or Commercial migrations. Aggregate counts for parties, prospects, prospect revisions and opportunities were unchanged after migration. Backup checksum verified. Restore not exercised.

## B03 update · 2026-12-20

Q09 adds stage history, opportunity type, next action, commercial ownership, expected and actual dates, a required loss reason and separate estimated and realized amounts. The creator initially owns the opportunity. Authorized editors may assign it to themselves. This changes no access rights. Unknown legacy values stay empty. Closing dates are set on loss or supplied by verified completion. No automatic follow-up changes.

Commercial and compatibility writes share `backend/commercial/lifecycle.py`. The pipeline in O computes exact TND totals on authorized matches before the status filter and pagination, with counts of known amounts. Date filters are inclusive and use Tunis business dates. The UI uses `frontend/src/features/opportunities/stages.ts` and the existing C workspace. The internal completion preparation function has synthetic tests only. Public edits cannot mark a win or set actual amounts. Production reconciliation awaits C2.

The two deployment modes use `backend/commercial_store/migrations/0004_pipeline.py`, `backend/clients/migrations/0014_pipeline.py` and the client merge migration `backend/iam_consumer/client_migrations/0016_pipeline.py`. Keep both table shapes aligned for `scripts/s6_database.py`. Back up PostgreSQL before migration. Roll back application code first and retain additive columns to preserve history. The full reverse cutover was not rehearsed.

Verification passed for 122 Django client, contract and architecture tests, 19 Commercial tests, frontend build and type checking, and 13 Chromium tests across navigation, prospects and pipeline using the isolated four-service stack and synthetic fixtures. Navigation tests mock API responses. The existing local stack was backed up and upgraded on port 5187. Health, migration plans, compiled bundle, anonymous denial and unchanged party, prospect, revision and opportunity counts were checked there. Authenticated workflow tests ran on the isolated stack.

## B02 update · 2026-12-20

Q08 now has a structured commercial assessment, explicit outcomes, local conversion, version checks and scoped history. Existing rows keep their status and action. History starts with the first recorded revision. No historical assessment is inferred. The existing opportunity editor remains available via the prospect workspace. No score, KYC decision, account creation, identity merge or CARTHAGO write occurs.

Evidence includes P, `backend/clients/migrations/0013_prospect_qualification.py`, `backend/iam_consumer/client_migrations/0015_prospect_qualification.py`, `frontend/src/features/prospects/ProspectHistory.tsx`, `backend/clients/tests_prospects.py` and `frontend/e2e/prospects.spec.ts`. Deploy the client migration before serving the new code. Preserve the revision table on rollback and review new status values before any schema reversal.

Isolated PostgreSQL and compatibility Django verification passed for clean migration, migration drift, 120 tests across clients, contracts and service architecture, frontend production build and 13 Chromium tests across prospects, follow-ups and navigation. Navigation uses mocked responses. The other suites use synthetic Django fixtures with selected error simulations. The four-service deployment and upgrade with existing data remain unverified. Schema generation reported six distinct serializer diagnostics in unchanged asset, SPA and import views. See [open questions](open-questions.md) for commercial policy assumptions.

## B01 update · 2026-12-20

The original audit below predates B01. The French sidebar now groups the permitted commercial routes under one entry. The workspace restores the last allowed view and each tab’s applied query during the mounted session. Existing direct URLs, current access checks, operational reports, campaign drafts and the client filter shortcut remain available. Unavailable entries display “À venir”. The customer service label covers complaints, requests and suggestions.

Evidence includes `frontend/src/components/layout/Navigation.tsx`, `frontend/src/components/layout/AppShell.tsx`, `frontend/src/app/App.tsx`, the P/O filter components and `frontend/e2e/navigation.spec.ts`.

Verification passed in a temporary Docker container using the existing frontend image and matching lockfile. The production build completed with a Vite chunk-size warning. All eight Chromium navigation tests passed against the production preview with synthetic API responses, covering mobile navigation, restricted access, direct links, browser history, Retour, filters and the segmentation shortcut. The wider backend-dependent suites were not run. No backend, schema, financial or CARTHAGO changes.

## Reading the audit

SR denotes source material, DC confirmed team design, PV provisional compliance policy, PD pending proposal. These are independent of delivery. Implemented means a narrow behavior is present in code, partial means reusable behavior with gaps, missing means no corresponding workflow found, blocked identifies an outstanding external gate, and unverified indicates insufficient evidence. Missing rows cite the nearest inspected surface. Section references cover requirements without IDs. See [decisions](DECISIONS.md) for unresolved inputs.

### Evidence index

Paths are relative to the repository root. Each matrix row references these UI, API and persistence paths. The route inventory used for absence checks is **R**. A model in a compatibility path does not establish the active writer.

- **R** — `frontend/src/app/App.tsx`, `frontend/src/lib/workspace-api.ts`, `backend/config/urls.py`, `backend/iam_service/urls.py`, `backend/commercial_service/urls.py`, `backend/integration_service/urls.py`. Compare `compose.yaml` (IAM, Client, Commercial, Integration and gateway) with `render.yaml` and `Dockerfile` before rollout.
- **A** — `backend/identity/models.py`, `backend/identity/policies.py`, `backend/clients/policies.py`, `backend/audit/models.py`, `backend/identity/registration_views.py`, `frontend/src/features/auth/AuthProvider.tsx`. Role assignments support assigned and organization scopes.
- **C** — `backend/clients/models.py` (Party, CRMProfile, ExternalIdentity, FinancialAccount and operational projections), `backend/clients/workspace_views.py`, `backend/clients/views.py`, `frontend/src/features/clients/ClientsPage.tsx`, `frontend/src/features/clients/ClientWorkspace.tsx`. Includes client workspace, profile, accounts and operational accounts.
- **I** — `backend/ingestion/sources.py`, `backend/ingestion/templates.py`, `backend/ingestion/services.py`, `backend/integration_store/models.py`, `backend/ingestion/models.py`, `backend/clients/operational_imports.py`, `backend/clients/migrations/0012_operational_account.py`, `frontend/src/features/imports/DataManagement.tsx`. Batch staging, policy, publication, snapshots and separate person/company/account projections.
- **D** — `frontend/src/features/dashboard/DashboardPage.tsx` selects preview or `frontend/src/features/dashboard/LiveDashboard.tsx`. `frontend/src/features/reporting/CommercialActivity.tsx` and `frontend/src/features/reporting/ManagerialPortfolio.tsx` correspond to CRM activity and managerial reports in `backend/clients/reporting.py` and `backend/clients/managerial_reporting.py`.
- **H** — `backend/clients/history.py`, `frontend/src/features/interactions/InteractionHistory.tsx`, C (Interaction and workspace). `/api/interactions/` supports date bounds.
- **P** — `backend/clients/prospects.py`, `backend/clients/followups.py`, `backend/clients/migrations/0006_prospect.py`, `frontend/src/features/prospects/ProspectsPage.tsx`, `frontend/src/features/prospects/ProspectFollowups.tsx`. Prospect and follow-up routes share Prospect fields.
- **O** — `backend/commercial_store/models.py`, compatibility Opportunity in C, `backend/commercial_service/pipeline.py`, `backend/commercial/pipeline_contract.py`, `frontend/src/features/opportunities/OpportunityPipeline.tsx`. Pipeline list and party-level opportunities.
- **G** — `backend/clients/agenda.py`, `backend/clients/migrations/0007_appointment.py`, `frontend/src/features/agenda/AgendaPage.tsx`. Personal Appointment list, context and detail.
- **M** — `backend/commercial_store/migrations/0003_campaign_draft.py`, `0006_actions.py`, `backend/commercial_service/campaigns.py`, `frontend/src/features/campaigns/CampaignsPage.tsx`. B08 replaced the draft-only check while preserving existing rows.
- **S** — `backend/clients/segmentation.py`, `backend/clients/quality.py`, `frontend/src/features/clients/SegmentationFilters.tsx`, `frontend/src/features/clients/ProfileQuality.tsx`. Filter options and technical field presence.

## Requirement matrix

| Requirement | Status | Evidence and remaining work | Dependencies |
|---|---|---|---|
| §1 SR navigation | Partial | B01 workspace and shell verified above. B08 and B09 add Actions and service registers. Dedicated Revenus, advanced segmentation, LAB/FT and both KPI views remain with A. | Role matrix, profile template |
| §1 SR interaction labels and history | Implemented | H/C. Workspace includes Résumé de l’appel, Résumé de l’e-mail and Rapport de visite. History filters occurrence dates in Tunis time. Regression check prospect access and return state. | Q11–Q12 for completion |
| §1 SR activity and pipeline | Partial | D/O. Daily trends and type distribution support 1–93 days. The pipeline shows colored outcome columns, counts, estimated amounts and available actuals. Live outcome evidence remains open. | Q07, Q09 |
| §1/§4 SR Assistant IA and Intelligence Commerciale | Partial | B11/B16 provide guarded navigation, pending commitments, visit search and overdue worklists. B18 adds a development-only Assistant IA task guide. AI processing remains unavailable. | Q27, approved sources and workflows |
| BR-001 confirmed | Missing | C/I/D. Build distinct-party activity over all accounts using completed qualifying operations in the rolling 12 calendar months through reference date. Exclude rejected, cancelled and future events. Return unknown for insufficient negative history. | Event mapping and coverage, dividend treatment |
| BR-002 SR | Missing | C/I/D. Account keys and dates exist. Live encours is unavailable. Sum securities and cash at compatible dates and currency across accounts, deduplicate customers. | Approved valuations and basis |
| BR-003 SR | Missing | D/C. Compute (Nf − Nn) / Ni × 100 from opening and closing populations and acquisitions. Handle zero base as N/A and flag anomalies without clamping. | BR-001, acquisition history and cohort review |
| Q01 DC | Missing | C/I. Separate mandate-only AUM from all-account encours, including cash and securities within managed ordinary and CEA accounts. | BR-002, mandate history and product map |
| Q02 DC | Missing | I/D. Gross subscriptions, redemptions and net flows by fund, staff and period require completed operation facts. | Product registry, status and attribution |
| Q03 DC | Missing | A/D. No target model, management editor or attainment API found. Add versioned period/unit targets, own read access, positive denominator, uncapped rates and metric-specific consolidation. | KPI catalog, team scope and period conflicts |
| Q04 DC | Partial | B09 counts valid case responses and positives before pagination. Unanswered cases excluded from CSAT. | Other channels and invitation base |
| Q05 DC | Missing | C/D. Reconstruct eligible previously active inactive cohort, exclude closed and first-time parties, date first qualifying return and separate campaign attribution. | BR-001, closure history |
| Q06 DC | Implemented | B07. Explicit customer or account commitments, five statuses, actual effective date, linked reminder and scoped due-cohort rate. | C3 dashboard consumption by A remains separate |
| Q07 DC | Partial | D/H. Date ranges and daily activity exist. Standardize Tunis presets, Monday start, historical opening population, period-end stocks, freshness and N/A. Current worklists cannot reconstruct past states. | Dated facts and historical assignments |
| Q08 DC | Partial | P/C. B02 verified local assessment, lifecycle, history and existing opportunity creation. Conversion is a commercial status only. | Confirm transition rules and client identity handoff |
| Q09 DC | Partial | O. B03 covers the manual workflow, history, date views and totals. Verified completion is gated. Existing broad outcomes remain readable. | Approved C2 producer and historical evidence |
| Q10 DC | Partial | B04 prospects, calls, opportunities and manual objectives. B07 renewals. B09 closes the linked complaint reminder on resolution. | Verified Q09 evidence |
| Q11 DC | Partial | B05–B07 and B09. Day, week, month, private appointments, scoped reminders, visits, renewals, cases and archive. Team appointments and compliance reminders remain open. | Q27, C4 |
| Q12 DC | Partial | B06 covers structured reports, history, linked closure, completed-only counts and optional next steps. Validate the template, assignment and attachment policy. | Q09–Q11 and attachment policy. Template optional for development. |
| Q13 DC | Partial | M/B08. Personal action and campaign lifecycles, categories, objectives, dates, linked progress, history and private archive. B15 adds opt-in action milestones. B16 checks C5 deduplication and exclusions offline. Pending live audiences, preferences, delegation and attributed outcomes. | C5, Q27 and attribution evidence |
| Q14 DC | Missing | S/D. Add versioned brokerage bands, invalid-value review, preview and measured Pareto. Zero brokerage conveys no activity status. | Q17, starter cutoffs need calibration |
| Q15 DC | Partial | C/S/I. Raw profession and sector filters exist. Add one verified primary profile, secondary tags, explicit unknown, validation and change history. Never infer VIP or family status. | Approved source mapping and validators |
| Q16 DC | Missing | S/P. Add independent configurable commercial scoring with evidence, missing-input state, reasons and recalculation history. | Validate middle grades, capacity bands and proposed defaults |
| Q17 DC | Missing | I/D. Store dated rolling-year brokerage and threshold version separately from dashboard periods and calendar objectives. No annualization. | Commission history, Q07 |
| §4 SR segmentation views | Partial | S/C. Filtered directory exists. Add three linked axes, four account cells, 9×4 matrix, managed/free shares, metric switching, scoped CSV template/import/export and confidentiality mode. Count parties and accounts separately. | Q14–Q17 as applicable, BR-002, Q27 |
| §5 SR scoring and triggers | Missing | I/C/S. Workbook headers include risk data. No seven-criterion assessment service, structured verified inputs, reasons, review history, event reassessment or alert register found. Validate grades and weights, preserve score breakdown. | Internal note, Q18–Q25, source event coverage |
| Q18 PV | Blocked | I/R. Country fields lack approved versioned jurisdiction assessments, rationale and affected-customer reassessment. | Compliance mapping, separate sanctions handling |
| Q19 PV | Blocked | I/R. Product, service and channel registry and missing-grade handling absent. | Approve grades and combination rule |
| Q20 PV | Blocked | A/R. No effective-dated cumulative rule history, duplicate protection or separate base and final outcomes. | Approve conditions, actions and mandatory checks |
| Q21 DC | Partial | S. Technical completion checks only. Add applicable verified KYC items, expiration and inconsistency alerts, pending assessments, stale prior scores and separate file/population ratios. | Required document matrix and escalation policy |
| Q22 PV | Blocked | G/S. Add review clock anchored to actual validated reviews, reminders and early reassessment independent of document expiry. | Approve intervals and reminder policy |
| Q23 PV | Blocked | G/A. Diligence templates, restricted evidence tasks, verification and history absent. Checklist completion cannot approve a file. | Approve procedures, access and deadlines |
| Q24 DC | Missing | R/S. Implement exact 0–100 classification with versioned boundaries, range validation and display-only rounding. | §5 scoring, override separation |
| Q25 DC | Partial | A. Existing grants and audit support extensions. Add independent assessment validation, commercial initiation, restricted investigations and immutable original/final override evidence and reviewer history. | Q27 and authorized reviewer matrix |
| §5 SR visualizations | Missing | D/S. Add global, portfolio and individual views, unassessed counts, PEP/beneficial owner indicators, alerts, review queue, radar, diligence, criterion distributions, exposure matrix, sector concentration and quarterly trends. | Dated assessments, scope, exposure boundaries and BR-002 |
| §6 SR registers | Partial | B09 manual cases, stable references, linked escalation, optional client/account, assignment, decisions, responses and feedback. B16 adds filtered alert counts and offline Excel checks. | Import mapping, approved access and reference data |
| §6 SR alerts and KPIs | Partial | B09 closure, overdue reminder, age over 15 then over 7. Scoped counts, mean completed days and outcome rates. | Confirm terminal states and denominators |
| Q26 DC | Partial | I/R. Read-only protocol, disabled CARTHAGO reader and file staging exist. Add commercial request states, external IDs, replay-safe reconciliation, file fallback and authoritative execution evidence. No execution API. | Approved schema and reconciliation evidence |
| Q27 DC | Partial | A/C/D. [Balsem owns the P0 work](TEAM_WORKPLAN.md#q27--multi-user-access-and-manager-supervision--balsem-a-p0) including CRM delegation, reassignment, team supervision and multi-user isolation tests. Extend object checks to team, case, department and authorized global views. Define action and field restrictions, audit exports and AI, verify no self-grant or implicit IT finance rights. Managerial team enumeration currently depends on local IAM. | Role assignments, transfer rules and historical attribution |
| Q28 DC | Partial | I/C. Separate snapshots, projections and editable CRM exist. Add validated correction versions, evidence and effective profile, match reconciliation, conflict tasks and dashboard, financial discrepancy routing and KYC triggers. | Field ownership, approval and sync rules |
| Q29 PD | Blocked | A/I. Registration and publication reviews are domain-specific. Shared routing, independent levels, reasons, notifications and change re-evaluation are proposals only. | Explicit design and policy decision before activation |
| §8 SR shared home and Revenus | Partial | D/I. Live dashboard has unavailable valuations. Preview charts provide no KPI evidence. Add scoped role selection, commissions including management fees, AUM, active fraction, retention, target progress and controlled revenue input/import. | BR-001–003, Q01–Q03, Q07, Q27, revenue template |
| §8 SR Collaborateur | Partial | D/G/P. Integrate personal agenda, recent actions, follow-ups, overdue KYC and commission breakdown with configurable fund flows. | Q02, Q10–Q12, Q21–Q22 |
| §8 SR Direction and achievements | Partial | D/A. Extend descriptive portfolio reports with deduplicated team/staff KPIs, consolidated attainment, latest activity and priority alerts. Include opening, fund/network, visit, satisfaction and reactivation rows, separate renewal. Gate proposed approvals. | Q03–Q07, Q12, DED definitions, ownership, opening amount and network |
| §9.1–2 guidance | Implemented | This inventory and roadmap document the review. Runtime verification remains open. | Review before coding |
| §9.3 guidance | Partial | C/I/O/H. UUIDs, source keys, snapshots, timezone filters and three-decimal opportunity amounts exist. Add shared per-KPI services, exact amounts, versioned rules, explicit coverage and idempotent transaction keys. | Source contracts |
| §9.4 guidance | Partial | Test inventory below covers existing slices only. Extend with proposed gates below. | Synthetic fixtures |
| §9.5–6 guidance | Unverified | A/I and decision register. Verify deployment policy gates, logging, uploads, prompts, demos and export isolation before release. | Security and policy review |
| §10 and change process | Partial | [Register](DECISIONS.md) and [questions](open-questions.md). Validation and sign-off outstanding. | Named reviewers and source owners |

## Prioritized roadmap for review

See the [two-developer plan](TEAM_WORKPLAN.md) for parallel work within these phases. The assignments do not change implementation status.

Each phase should be independently reviewable with additive schema changes where needed, compatibility reads, rollback checks and synthetic fixtures. Keep production policy switches closed until approval. UI work independent of financial sources can proceed after phase 0.

| Order | Deliverable | Exit checks before expansion |
|---|---|---|
| 0 · P0 | Preserve current routes, identities, assignments, imports and four service boundaries. Agree Q27 scope and historical ownership contracts. | Before new business endpoints, test denial across organizations, objects, roles, aggregates and fields, revocation, self-grants, IT isolation and local/remote IAM behavior. |
| 1 · P0 | Q28 reconciliation and approved file contracts for transactions, valuations, mandate, fees and products. Add Q26 tracking only with evidence mapping. | Replay, duplicates, stale and conflicting updates, rollback, source preservation, absent rows and zero CARTHAGO writes. |
| 2 · P1 | Q07 date service, BR rules, Q01–Q03 and Q05. Define Q04/Q06 interfaces pending events. | Test calendar cutoffs, future and cancelled events, partial history, multiple accounts, mandate split, gross/net, zero bases, atypical retention, reactivation, target history and weighted consolidation. |
| 3 · P1 | Adapt French navigation and role dashboards incrementally. Deliver Q08–Q12 and Q06, then Q13 task and campaign lifecycle. Defer audience integration to phase 5. | Preserve deep links, drafts and completed history. Verify evidence-based wins, amount totals, linked closure only, visit exclusions, due renewals, deduplication and dashboard scope. |
| 4 · P1 | §6 case registers, Q04, task and dashboard links. | Test import validation, conversion history, age boundaries and precedence, response denominators and unanswered feedback. |
| 5 · P2 | Q14–Q17, segmentation analytics and campaign audiences. | Test rolling bands at cutoffs, negative values, profile ambiguity, missing grades, cross-filter counts, communication preferences and export scope. |
| 6 · P2 | §5 engine, Q21/Q24/Q25, approved registries and restricted dashboards. Begin compliance review in phase 0. | Verify 35-point example, 0/100 and just below/at 25/50/75, missing grades, expiry, maker-checker, rule history and unassessed counts. PV scenarios synthetic only pending sign-off. |
| 7 · Conditional | Q29 only if confirmed. Scope advanced intelligence and AI separately. | Test material changes, approval independence, cross-portfolio denial and absence of transaction execution. |

Existing regression anchors inspected or located include `backend/clients/tests_agenda.py`, `backend/clients/tests_managerial_reporting.py`, `backend/clients/tests_operational_imports.py`, `backend/clients/tests_pipeline_scope.py`, `frontend/e2e/navigation.spec.ts`, `frontend/e2e/campaigns.spec.ts` and `frontend/e2e/interactions.spec.ts`. No application tests or migrations were run for this documentation review.
