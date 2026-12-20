# AICED implementation status and proposed roadmap

Static review on 2026-12-20 against [requirements v1.0](AICED_REQUIREMENTS.md) and application revision `7f77a44`. The baseline was present locally and untracked. This report covers code, declared schemas, routes and selected tests. Running deployments, applied migrations, data coverage, visual fidelity and test outcomes remain unverified. No private workbooks were needed.

**Main dependency.** Current CRM reports count visible records. Published account references lack the transactions, valuation history and effective ownership needed for performance reporting. Keep those reports available while building the underlying facts. Campaigns require an explicit transition because a database constraint admits drafts only.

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
- **M** — `backend/commercial_store/migrations/0003_campaign_draft.py`, `backend/commercial_service/campaigns.py`, `frontend/src/features/campaigns/CampaignsPage.tsx`. CampaignDraft has a draft-only check.
- **S** — `backend/clients/segmentation.py`, `backend/clients/quality.py`, `frontend/src/features/clients/SegmentationFilters.tsx`, `frontend/src/features/clients/ProfileQuality.tsx`. Filter options and technical field presence.

## Requirement matrix

| Requirement | Status | Evidence and remaining work | Dependencies |
|---|---|---|---|
| §1 SR navigation | Partial | B01 workspace and shell verified above. Dedicated Revenus, advanced segmentation, LAB/FT, service registers, Actions and both KPI views remain outside B01. | Role matrix, profile template |
| §1 SR interaction labels and history | Implemented | H/C. Workspace includes Résumé de l’appel, Résumé de l’e-mail and Rapport de visite. History filters occurrence dates in Tunis time. Regression check prospect access and return state. | Q11–Q12 for completion |
| §1 SR activity and pipeline | Partial | D/O. Daily counts and date ranges exist. Complete day/period distribution controls and colored count/amount views by outcome. | Q07, Q09 |
| §1/§4 SR Assistant IA and Intelligence Commerciale | Missing | R/C. No dedicated workflows for scoped assistance, Fidélisation, Documents intelligents or Recommandations found. Add navigation and define allowed data before processing. | Q27, workflow definitions |
| BR-001 confirmed | Missing | C/I/D. Build distinct-party activity over all accounts using completed qualifying operations in the rolling 12 calendar months through reference date. Exclude rejected, cancelled and future events. Return unknown for insufficient negative history. | Event mapping and coverage, dividend treatment |
| BR-002 SR | Missing | C/I/D. Account keys and dates exist. Live encours is unavailable. Sum securities and cash at compatible dates and currency across accounts, deduplicate customers. | Approved valuations and basis |
| BR-003 SR | Missing | D/C. Compute (Nf − Nn) / Ni × 100 from opening and closing populations and acquisitions. Handle zero base as N/A and flag anomalies without clamping. | BR-001, acquisition history and cohort review |
| Q01 DC | Missing | C/I. Separate mandate-only AUM from all-account encours, including cash and securities within managed ordinary and CEA accounts. | BR-002, mandate history and product map |
| Q02 DC | Missing | I/D. Gross subscriptions, redemptions and net flows by fund, staff and period require completed operation facts. | Product registry, status and attribution |
| Q03 DC | Missing | A/D. No target model, management editor or attainment API found. Add versioned period/unit targets, own read access, positive denominator, uncapped rates and metric-specific consolidation. | KPI catalog, team scope and period conflicts |
| Q04 DC | Missing | H/D. Capture one customer rating per event, exclude unanswered, aggregate valid responses and report volume, response rate and N/A. | §6, eligible feedback channels and invitation base |
| Q05 DC | Missing | C/D. Reconstruct eligible previously active inactive cohort, exclude closed and first-time parties, date first qualifying return and separate campaign attribution. | BR-001, closure history |
| Q06 DC | Missing | G/P. Model actual commitments, due cohort, statuses, effective renewals and linked follow-ups. No automatic CEA schedule. | Product commitments, Q10 |
| Q07 DC | Partial | D/H. Date ranges and daily activity exist. Standardize Tunis presets, Monday start, historical opening population, period-end stocks, freshness and N/A. Current worklists cannot reconstruct past states. | Dated facts and historical assignments |
| Q08 DC | Partial | P/C. B02 verified local assessment, lifecycle, history and existing opportunity creation. Conversion is a commercial status only. | Confirm transition rules and client identity handoff |
| Q09 DC | Partial | O. B03 covers the manual workflow, history, date views and totals. Verified completion is gated. Existing broad outcomes remain readable. | Approved C2 producer and historical evidence |
| Q10 DC | Partial | B04 covers prospects, calls, opportunities and manual objectives. Link renewals and complaint resolution when source events exist. | Q06, §6, verified Q09 evidence |
| Q11 DC | Partial | G. Week/month modes and day selection exist. Complete daily and team views, source links, internal meetings, rescheduling across origins and historic completion with downstream updates. Keep undated alerts separate. | Q27, Q10, source-specific events |
| Q12 DC | Partial | H/G. Visit notes lack structured needs, outcomes, products, attachments, ownership and linked completion. Support unscheduled visits, prefill, revision history, optional follow-up/opportunity and completed-only metrics. | Report template, Q09–Q11 |
| Q13 DC | Partial | M. Replace draft-only creation with planned, active, completed and cancelled lifecycle. Preserve existing records pending disposition. Add task types, deduplicated audiences, preferences, assignments, objectives, response and attribution history. No bulk sending. | Template, migration decision, segmentation |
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
| §6 SR registers | Missing | R/C/H. Add distinct Réclamations, Demandes and Propositions, linked escalation from request, stable references, string account keys, validated imports, assignment, decisions, responses, durations and feedback. | Case permissions, reference data, Q04/Q10 |
| §6 SR alerts and KPIs | Missing | D/G. Derive closure first, then overdue follow-up, age over 15, over 7, otherwise within time. Compute urgency/status totals, completed durations and outcome rates from cases. | Registers and validated dates |
| Q26 DC | Partial | I/R. Read-only protocol, disabled CARTHAGO reader and file staging exist. Add commercial request states, external IDs, replay-safe reconciliation, file fallback and authoritative execution evidence. No execution API. | Approved schema and reconciliation evidence |
| Q27 DC | Partial | A/C/D. Extend object checks to team, case, department and authorized global views. Define action and field restrictions, audit exports and AI, verify no self-grant or implicit IT finance rights. Managerial team enumeration currently depends on local IAM. | Role assignments and historical attribution |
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
