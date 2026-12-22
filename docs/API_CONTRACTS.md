# Cross-domain contracts

## B17 · Retrying a post-visit creation and staging synthetic reviews

- The existing Agenda and opportunity creation endpoints accept an optional `retry_id` UUID. Generate one random UUID per form, preserve it on an uncertain submission and omit it on edits. No new grant or migration. Authorization is checked again before lookup. The operation is scoped to actor, destination and record type. Matching normalized creation fields on the unchanged version return the original ID and 201 without another audit event. A mismatch or later revision returns 409. The dialog keeps the key in memory. After closing it or refreshing the page, inspect existing work before starting another creation. The key conveys no proof of a visit or a financial outcome.
- C2 replay compares the recorded completion instant as well as party, opportunity, reference, Tunis date and amount. Equivalent offsets are accepted. A conflicting or unavailable instant requires review. There is still no public completion input.
- C3 synthetic examples are executable in `clients.tests_cases` (two cases, one valid positive, CSAT 100%, case coverage 50%), `clients.tests_renewals` (one renewal among two due, 50%) and `clients.tests_visits` (one completed visit, one absence and one cancellation count once). Use underlying counts, scope and period.
- From `backend/`, run `python -m clients.case_review synthetic.xlsx --registre-local ../.local/review.sqlite3` in the project environment. Use a separate ledger for each synthetic source and organization. The optional SQLite transaction stores fingerprints, positions and decisions, never workbook field values. Identical bytes replay the original dated review. A changed file is checked against the first valid row for each register and reference. New valid rows in a mixed batch become comparison baselines only. Changed rows require review, missing rows do not delete history. Treat the ledger as private. It is not a publication store. No command writes to CRM or CARTHAGO.

## B16 · Register review, worklists and C5

- Client cases accept `alert` with `normal`, `watch`, `escalate`, `overdue` or `closed`. The `by_alert` object counts visible cases after other filters and before alert selection and pagination. Missing buckets are empty. The existing metrics and count include the alert filter. Feedback coverage has no invitation denominator.
- Client renewals accept `due_only=true`. The worklist includes open commitments due today or earlier in Tunis. The Q06 cohort still includes completed and future commitments within the selected period.
- From `backend/`, run `python -m clients.case_review path/to/synthetic.xlsx` with the project dependencies. This local Excel check reads the three named sheets and row 12 headers. Output contains sheet names, line numbers, counts and validation findings. Exit 0 means no detected issues, 1 means rows require review, 2 means the workbook could not be processed. The preview limits are 32 MiB expanded and 50,000 data rows per register. It does not reconcile identities, validate every field, stage or publish records. No source workbook belongs in Git.
- From `backend/`, run `python -m commercial.audience --revoquer` for the synthetic C5 example. The same stable party may appear twice. Missing preferences, explicit refusal, lost scope and ineligibility exclude the party. A failed lookup aborts the review. The live producer must provide a scoped versioned selection. Commercial must recheck scope, current eligibility and channel permission on the server. No public API or live audience created.

## B09 · Customer service · local review

Client owns `GET/POST /api/clients/cases/` and versioned `PATCH /api/clients/cases/{case_id}/`. The three kinds are `complaint`, `request` and `suggestion`. A request PATCH with version, escalate (reason) and category creates one linked complaint (201). Fetch the request again for its new version. Feedback is a separate versioned PATCH. No implicit source writes.

- C3 reads `metrics` before pagination on the authorized filtered population. Filter by receipt dates with `date_from` and `date_to`. Omit kind to pool registers. Use `positive` and `responses` for CSAT. Null ratios mean no denominator. Case response coverage uses all selected cases provisionally.
- C4 uses `reminder_from`, `reminder_to`, `mine` (handler) and `archive` (terminal state). The case remains the only task record. Authorization is reapplied on every request. Assignment alone grants no access.

## B08 · Q13 Commercial planning · v2

The existing `/api/campaigns/` collection defaults to the current creator’s campaigns, excluding actions and legacy drafts. Use `kind=action` for tasks, optional `parent_id` for a campaign or `kind=archive` for read-only preparations. Search precedes status totals. The status filter and pagination apply after totals. Campaign progress counts only linked actions by status. This updates the semantics of the existing count used in activity reporting.

POST creates a planned record. An action accepts category `call`, `email`, `visit`, `followup`, `proposal` or `renewal`, an objective and a planned_end date. A campaign accepts a text category. For example, a standalone synthetic action uses the authorized organization UUID from context with `{"kind":"action","category":"call","objective":"Test","name":"Exemple","planned_end":"2030-01-01"}`. Add parent_id only at creation and only for an accessible campaign in that organization.

PATCH `/api/campaigns/{id}/` with the current version and either edits or a transition. Use `start`, `complete` or `cancel`. Cancellation requires reason. Completed or cancelled items are read-only. Closing a campaign requires closing outstanding actions first. Starting a task in a campaign requires an ongoing campaign. Actions are tasks only. No interaction or financial event is generated.

P05 is disabled by default. Only enable AICED_CAMPAIGN_MILESTONES=1 in isolated synthetic development. The server supplies can_track for eligible editable actions. PATCH the linked action with its current version and only `milestone` (`contact`, then `response`). Both plans must be ongoing. Each milestone is recorded once in history with actor and server time. It changes neither status nor progress counts. No recipient or message content is accepted. C3 consumers must not count these entries as completed tasks.

The existing signed audit identifier `commercial.campaign_draft_saved` remains for IAM compatibility. Status history records the actual transition. C5 has no live selection or communication-preference feed. Do not infer eligible customers, sends or conversion from task counts.

## B07 · Q06 renewals · v1

Client CRM owns `/api/clients/renewals/`. Read access requires both `clients.view` and `clients.view_financial` on the same customer. Writes also require `clients.update_crm`. Assignment grants no access. Prospect records are excluded. Account IDs are internal UUIDs of existing authorized projections. The API never writes to a source account.

- POST a party ID, reference, product and due date. Optionally specify either account_id or operational_id, reminder and owner (`me` or `party`). A reference identifies a commitment within a customer, ignoring case. No schedule is inferred from a product.
- GET accepts party_id, mine, search, date_from and date_to (inclusive contractual dates), reminder_from, reminder_to, archive and pagination. Both date pairs are optional. Agenda filters on the reminder date. The business day is in Africa/Tunis.
- **C3 for Developer A.** Read `cohort.due`, `cohort.renewed` and `cohort.rate` on the authorized population before pagination, archive and reminder filters. The rate is a percentage or null for no commitments. A synthetic response for one renewal out of two is `{"due":2,"renewed":1,"rate":50}`. Realizations are counted by the commitment due date, including late completion. Results use outcomes recorded at query time. Historical snapshots are unavailable. Keep the rate separate from account openings.
- PATCH `/api/clients/renewals/{renewal_id}/` with the current version and one action. `edit` accepts product, due, reminder or owner. `renew` requires effective (no future dates). `decline` requires reason. Stale versions return 409. Both final outcomes freeze the commitment and close or cancel only its own reminder. The commitment UUID is the stable reminder key. There is no delete or automatic rollover.

## B06 · Q12 visit reports · v1

The Client service owns visit reports. Existing interaction view and manage permissions and object scope apply. POST to `/api/clients/{party_id}/interactions/` with kind `visit`, subject, occurred_at, notes (summary) and a visit object. A synthetic example of that object follows.

```json
{"place":"Site test","objective":"Démonstration","needs":"","products":"","opportunities":"","result":"Présentation réalisée"}
```

Optional fields include paired `next_action` and `due` (ISO date) and one `attachment` with name and plain text. An attachment is part of the scoped report. The server supplies the original agent and uses that agent for next-action responsibility. PATCH requires the current interaction version. Send the full visit object when revising structured fields. The workspace exposes previous snapshots under `visit_history`. Older narratives are preserved.

PATCH a linked Agenda visit with version, action `complete`, summary and visit object. The interaction and appointment closure commit together. Use `absent` or `cancel` with version and reason in summary for non-completions. These never create interactions. C3 reads completed interactions only. Subsequent calls, B04 prospect reminders and opportunities require separate authorized saves. No new cross-service write or compliance approval is introduced.

## B05 · Q11 additive agenda changes · v1

- GET `/api/agenda/` defaults to pending appointments. Use `archive=true` for completed and cancelled events by scheduled date. Existing day, month, search and pagination remain. `view=day` with no dates uses the business day. Only the creator can read or change a booking. A linked record also requires current CRM and interaction scope.
- GET `/api/agenda/context/?search=Test` returns up to 20 writable records for a search of 2–200 characters. Set optional `party_id` on creation or an unlinked booking. A linked record cannot be replaced. The API kind `internal` represents a private meeting and excludes a CRM link.
- PATCH `/api/agenda/{id}/` with a version and schedule fields to edit, or send a closure command such as `{"version":1,"action":"cancel","summary":"Test synthétique"}`. Both `complete` and `cancel` require text. Completing a linked event creates one interaction transactionally. Archived events are immutable. There is no delete or invitation.
- B04 list endpoints support `tasks=true&task_mine=true&task_archive=false`. Ownership uses the session actor ID. Omitting `task_archive` includes all states. Both filters narrow the existing authorized scope. C4 team and compliance access remain gated.

## B04 · Q10 follow-ups

Use the existing versioned PATCH on `/api/prospects/{id}/` or `/api/clients/{party_id}/opportunities/{id}/`. Send only `version` and one `followup` object. The server locks the parent, checks scope and increments the parent version. Reload after a conflict. Assignment does not grant access.

| action | Fields inside followup |
| --- | --- |
| create | kind, objective (160 characters maximum), due (ISO date), optional owner (`me` by default or `parent`) |
| edit | id, objective, due, optional owner |
| attempt | id, reason, optional new due date for an unanswered call |
| call | id, reason as interaction summary, requires interaction access |
| complete | id, reason for an `other` objective |
| cancel | id, reason |

Prospect kinds are `call`, `conversion` and `other`. Opportunities support `opportunity` and `other`. The kind stays fixed. An outcome closes pending tasks of the corresponding kind on that parent only. Recording a call closes one task by ID. A reason is at most 500 characters. Call summaries stay in interactions.

GET `/api/prospects/follow-ups/` and `/api/opportunities/` accept `tasks=true`. Each result includes matching `tasks` with UUID, kind, objective, owner, due, state, history and closure fields where applicable. Pagination and count refer to matching parents. Filter by `task_state` (planned, today, late, completed, cancelled), `task_owner` (case-insensitive substring) and inclusive `task_from` / `task_to` dates in Africa/Tunis. Without task mode, the existing worklists retain their original semantics.

[Work plan](TEAM_WORKPLAN.md) · [Canonical requirements](AICED_REQUIREMENTS.md)

These are proposed information exchanges for planning and synthetic tests. They define no live endpoints, CARTHAGO fields or approved payload schema. Prefer existing service functions within a service. Respect existing service interfaces across deployment boundaries.

| ID | Producer → consumer | Minimum information to agree | Synthetic acceptance case |
|---|---|---|---|
| C1 · Identity and scope | B CRM → A reporting, A IAM → both | Stable AICED party reference, organization, dated assignments where available, permitted action and object scope evaluated by server | An assigned user loses access after revocation. Totals and detail both respect the change. |
| C2 · Outcome evidence | A reconciliation → B opportunity | Opportunity-specific reference, verified outcome, effective time, provenance and replay key | Replayed evidence closes only its linked opportunity once. Unmatched evidence stays in review. |
| C3 · Operational measures | B workflows → A dashboards | Measure, authorized population, period, attribution, underlying counts, completeness and freshness. B owns Q04, Q06 and Q12 calculations. | One valid positive rating and one unanswered give one valid response. A cancelled visit contributes zero. Absent coverage yields N/A. |
| C4 · Scheduled work | A compliance → B Agenda, B → A source workflow | Opaque task reference, permitted display label, owner, due time, version and source status. Source controls completion. | Duplicate reminders create one task. A calendar action cannot approve a KYC review or expose investigation notes. |
| C5 · Campaign audience | A segmentation → B campaigns | Scoped party references, selection time and segment version. B rechecks communication preferences and eligibility. | Two matching accounts yield one eligible member. A revoked or excluded party is omitted. |

## B03 · Opportunity contract

The existing party opportunity POST and versioned PATCH accept `stage`, `opportunity_type`, `next_action`, `loss_reason` and `assign_to_me`. The open stages are `identified`, `qualified`, `proposal`, `negotiation` and `pending`. A transition to `lost` requires a reason. Existing `open`, `won` and `lost` status groups remain. Manual wins and conflicting stage/status pairs are rejected. Detail and list responses include stage history. No source write or score is involved.

The pipeline accepts `stage`, `date_basis` (created_on or closed_on), `date_from` and `date_to`. Closing mode includes only dated closures. The `amounts` object follows the existing status counts across pages. Decimal strings retain three places. A null total means no known amounts. Check estimated_count and actual_count for partial coverage.

C2 remains proposed. Only a future authorized, provenance-verified producer may submit trusted evidence internally. It must scope and lock the matching opportunity, save and audit atomically and handle replay and conflicting references. No evidence input is exposed to browser callers.

## B02 · Local CRM contract

The existing prospect PATCH requires the current version. Transition to `qualified` requires a structured `assessment` with `contact_established`, `need`, `capacity`, `authority` and optional `notes`, plus a dated next action on the prospect. Older callers setting only the status must update. The same validation applies to qualified creation. Existing status codes remain readable. `converted` records a local commercial outcome only. Do not count it as evidence of acquisition, a completed order or a won opportunity.

`GET /api/prospects/{party_id}/history/` returns paginated revisions newest first. It requires client and prospect visibility plus prospect management on the object. List and ordinary detail responses exclude the assessment. See [open policy questions](open-questions.md).

## Before connecting a producer and consumer

1. Record the contract ID and version, owning service, transport, typed fields, optionality, error behavior and authorization checks in the first integration PR. Review with the consumer. Reuse an existing interface when it fits.
2. Agree synthetic success, empty, missing-history and denied examples. The producer tests the response and the consumer tests the same examples. Never use a fixture fallback in production.
3. Use Africa/Tunis reporting dates and distinguish event time, as-of date and freshness. Preserve exact decimal amounts and currency. Separate zero, unavailable and denied responses without revealing unauthorized counts.
4. Add optional fields compatibly. For breaking changes, support the old consumer until the new version is tested and deployed. Verify integration under the actual service configuration before claiming delivery.

### B18 · Local development only

No network contract changes. From backend, after reviewing a synthetic staging report, run `python -m clients.case_publication synthetic.xlsx --registre-local demo.sqlite3 --lot <reviewed-sha256>`. Use one trusted test ledger per synthetic organization and source. The lot argument confirms the snapshot for rehearsal only. No reviewer authentication. The simulation checks rows against the ledger and stores fingerprints and counts atomically. Omission preserves prior rows. Replays return the original counts.

C5 callers provide trusted in-memory previews and fresh server-side checks bound to the actor, organization, campaign and channel. Rechecks only shrink the set. A reduced set retains needs_review until a fresh selection is reviewed. No send operation exists. The development route /assistant-ia uses existing client access and destination grants.
