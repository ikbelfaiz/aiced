# Developer B acceptance audit · 22 December 2026

**Scope** — Ikbel’s CRM, commercial and service work in [the work plan](TEAM_WORKPLAN.md), including the local B15–B18 changes on top of `7815081`. The remote branch still ends at that commit. GitHub showed main at `25be878` and Balsem at `764096e`. Compared with the common baseline, Balsem’s branch adds four documentation files. This cannot establish the state of her local work.

**Verdict** — 16 verified, 7 partial and 3 open across 26 checks. Ready for a synthetic team walkthrough. Release acceptance remains open. The source files already tracked in Git need a confidentiality review before further distribution.

## How to read this review

[Requirements](AICED_REQUIREMENTS.md) define SR and DC. The [proposal register](TEAM_PROPOSALS.md) records the checks against AMEN Invest’s replies, dashboard images, segmentation mockups and register workbook. Team choices remain attributable to the team. Nothing here authorizes a PV or PD policy. Missing optional templates do not prevent development.

Each row is a bounded acceptance check. **Verified** means the stated behavior has local test evidence. **Partial** means only part of that check works or the implementation is a preview. **Open** means the required connection or workflow is absent. Counts are a checklist, without weights, and do not estimate effort, production readiness or client sign-off.

Evidence comes from the [B17 and B18 verification records](IMPLEMENTATION_STATUS.md), code inspection and the tests below. B17 exercised the isolated synthetic gateway, including service access revocation and response loss. No production data or deployment was tested.

## Acceptance checklist

Paths below are relative to [Client](../backend/clients/), [Commercial](../backend/commercial_service/), [frontend features](../frontend/src/features/) or [browser tests](../frontend/e2e/).

| ID | Requirement and scope | Result | Evidence and remaining condition |
|---|---|---|---|
| B-01 | §1 SR · grouped commercial workspace, direct URLs, Back and filter recovery | Verified | `navigation.spec.ts` covers restricted tabs, refresh, mobile navigation and browser history. |
| B-02 | §1 SR · Panorama and editable CRM, source separation | Verified | `tests_workspace.py` checks object access, allowed fields, versions and audit rollback. Source reconciliation remains separate. |
| B-03 | §1 SR · interaction summaries, prospect calls, email, visits and period search | Verified | `clients/ClientWorkspace.tsx`, `interactions/InteractionHistory.tsx`, `navigation.spec.ts` and `tests_prospects.py`. Shortcuts open the permitted form. |
| B-04 | §1 SR, Q07 · daily CRM activity and distribution for a chosen period | Verified | `reporting/CommercialActivity.tsx` and `tests_reporting.py` support type breakdown and daily counts, including a single day. The report limits selection to 93 days. Broader financial reporting belongs to A. |
| B-05 | Q08 DC · assessment, dated next step, history, abandonment, disqualification and commercial conversion | Verified | `prospects.py` and `tests_prospects.py` cover qualification, local conversion, independent opportunity creation, revocation and isolation. No automatic KYC decision. |
| B-06 | C1 · reconcile a converted prospect with an authoritative client identity | Open | A commercial status preserves the prospect. Agree provenance, matching and review with A. Q08 itself does not require automatic client creation. |
| B-07 | §1 SR, Q09 · stage workflow, loss, dates, estimated and actual totals by outcome | Verified | `opportunities/OpportunityPipeline.tsx`, `workspace.css`, `tests_pipeline.py` and `tests_commercial_boundary.py`. Open, won and lost have separate colors and totals. Missing actuals remain unavailable. |
| B-08 | Q09, C2 · verified opportunity completion end to end | Partial | `commercial/lifecycle.py` and `tests_commercial_boundary.py` cover wrong party, wrong opportunity and replay. A trusted producer, persistent transaction and audit through the deployed boundary remain outstanding. B17 rejects contradictory timestamps, including changes within one Tunis day. |
| B-09 | Q10 DC · linked follow-ups, retries, rescheduling, closure and duplicate prevention | Verified | `tests_followups.py` and `tests_commercial_boundary.py` check selective closure. The legacy next-action list still includes all statuses. No objective is inferred from free text. |
| B-10 | Q11 DC · personal day, week, month, archive, linked events and internal meetings | Verified | `agenda/AgendaPage.tsx`, `tests_agenda.py` and historical `agenda.spec.ts`. Owner access, revocation, stale writes, completion and archive are covered. |
| B-11 | Q11, Q27, C4 · team appointments and restricted compliance reminders | Open | The current booking scope is personal. A owns team access and compliance tasks. B must consume authorized labels and preserve completion at source. |
| B-12 | Q12 DC · scheduled and unscheduled reports, revisions, completed-only counts | Verified | `tests_visits.py` checks completed, absent and cancelled outcomes, versions and attachment limits. The current form uses the visit author and one optional text attachment. |
| B-13 | Q12 · optional follow-up and opportunity handoff | Verified | `interactions/VisitReport.tsx` and `clients/ClientWorkspace.tsx` use separate authorized saves. Clients can schedule a call. The additional linked task form is prospect-only. B17 dropped the committed call and opportunity responses and verified unchanged IDs on retry within each open dialog. Closing the form ends retry protection. Delegation depends on Q27. |
| B-14 | Q06 DC · explicit commitments, reminder dates, due cohort and effective outcome | Verified | `tests_renewals.py` covers late completion, empty denominator, rescheduling, due-only filtering and access. C3 dashboard consumption remains separate. |
| B-15 | §1 SR, Q13 · personal campaigns, actions, objectives, dates and closure | Verified | `campaigns.py` and `tests_campaigns.py`. New plans have no draft stage. Legacy preparations remain read-only. |
| B-16 | Q13, C5 · eligible audience, deduplication, consent and revocation | Partial | `commercial/audience.py` and `tests_audience.py` exercise synthetic selections only. B18 binds synthetic previews to campaign, actor, organization and channel. Live segment versions, access rechecks and channel preferences are outstanding. |
| B-17 | Q13 · assignments, contacts, responses and attributed conversions | Partial | `tests_campaigns.py` and `navigation.spec.ts` cover opt-in action milestones. These have no recipient identity. Delegation, repeat contacts and verified attribution remain open. |
| B-18 | §6 SR · three manual registers, references, resolution and request escalation | Verified | `cases.py` and `tests_cases.py` preserve the source request, block duplicate escalation and check organization and account scope. |
| B-19 | §6 SR · alerts, status and urgency counts, durations and outcomes | Verified | `tests_cases.py` covers age boundaries, closure precedence, overdue reminders and scoped counts before pagination. `navigation.spec.ts` checks filter reset. Terminal-state choices remain documented in P06. |
| B-20 | §6 SR · workbook validation, review, publication and replay | Partial | `case_review.py` and `tests_case_review.py` provide offline checks. B17 adds an optional synthetic SQLite review ledger with batch replay and row conflicts. B18 rehearses atomic fingerprint publication offline. Authorized mapping, full staging and publication remain open. |
| B-21 | Q04 DC · register CSAT and feedback coverage | Verified | `tests_cases.py` excludes missing feedback and tests neutral responses. The UI labels coverage over selected cases separately from CSAT. |
| B-22 | Q04 · other permitted feedback sources and invitation response rate | Open | No invitation population or cross-channel feedback source. A case count cannot substitute for the number invited. |
| B-23 | §1, §4 SR · three intelligence entries, scoped worklists and search | Verified | `intelligence/CommercialIntelligence.tsx` and `navigation.spec.ts` cover renewals, visit search, overdue links and permission-specific visibility. No background business lookup on entry. |
| B-24 | §1 SR · Assistant IA | Partial | B18 adds a development-only French guide with permission-filtered links. Production retains the placeholder. Agree a permitted use case, data scope and audit controls before processing. Automated investment recommendations are outside the confirmed navigation requirement. |
| B-25 | §8, C3 · operational measures delivered to role dashboards | Partial | Case, renewal and visit producers exist. B supplies scoped measures and coverage. A integrates dashboards. Reconcile filtered totals and attribution across both services. |
| B-26 | §7, §9 · release acceptance across services | Partial | Existing tests exercise scopes and synthetic workflows. B17 passed targeted gateway journeys and Agenda and campaign revocation checks. Joint Q27 testing, private-file review and final release review remain. |

## Release findings

1. **Confidentiality** — Git tree checks found seven Office files including two temporary lock files on both remote-tracking trees for main and Ikbel. These include the service register workbook identified as sensitive in the requirements. The new ignore rule only covers a duplicate directory. Repository owners should check access and prior distribution, preserve authorized originals outside Git, and agree how to remove tracked copies and address history. No workbook records were read for this audit. No repository history was changed. Public exposure has not been established.
2. **Local delivery** — B15–B18 are present in the working tree, including untracked source and test files. A checkout of the remote branch cannot reproduce these results. Include the new source files in a reviewed change set. Keep reference documents out of it.
3. **Integration** — No live targeting, automatic client merge, unverified win, real order execution or implicit manager access may be inferred from the synthetic examples. Separate branch names do not establish readiness.

## B17 verification plan · executed on synthetic data

The [implementation tracker](IMPLEMENTATION_STATUS.md) records the resulting runs. Remaining joint checks are listed in the matrix.

| Order | Work | Acceptance evidence |
|---|---|---|
| 1 | Run B15–B16 through an isolated gateway with synthetic users and real service permissions. Reuse `commercial-journeys.spec.ts`, `cases.spec.ts`, `visits.spec.ts` and `campaigns.spec.ts`. | Save all three prospect interaction types. Check stale writes and denied access after revocation. Compare alert and renewal totals with filtered API results. Exercise milestones with the switch off and on. |
| 2 | Close the Q12 handoff gap in B-13. | Test client and prospect reports. An interrupted handoff must retain the saved report, permit retry and avoid duplicate linked work. |
| 3 | Extend the local case review with synthetic review batches and C3 fixtures. Coordinate persistence with A before changing shared migrations. | Show rejected rows by reason, detect replay and changed references, and verify that a rejected batch never updates CRM. Supply pooled CSAT, due cohort and completed visit fixtures. |
| 4 | Expand synthetic C2 and C5 contract cases before connecting producers. | Test conflicts in completion evidence, changed eligibility and permission withdrawal between preview and use. Never derive conversion from a response. |

## Ownership boundary

[Domain ownership](DOMAIN_OWNERSHIP.md) and [contracts](API_CONTRACTS.md) assign Balsem Q27 including CRM delegation, authorization and team supervision. A also owns BR-001–003, Q01–03, Q05, financial Q07 reporting, Q14–26, Q28, §5 and dashboard composition. B maintains the commercial UI and consumes the resulting authorized interfaces. Revenue, management KPIs, advanced segmentation and LAB/FT are not counted as missing B implementations. Q29 remains PD. No approval engine is assumed.

No release sign-off is implied. See [D-015](DECISIONS.md) for the additive retry contract and review ledger.
