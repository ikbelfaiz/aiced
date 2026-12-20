# Cross-domain contracts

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
