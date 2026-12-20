# Cross-domain contracts

[Work plan](TEAM_WORKPLAN.md) · [Canonical requirements](AICED_REQUIREMENTS.md)

These are proposed information exchanges for planning and synthetic tests. They define no live endpoints, CARTHAGO fields or approved payload schema. Prefer existing service functions within a service. Respect existing service interfaces across deployment boundaries.

| ID | Producer → consumer | Minimum information to agree | Synthetic acceptance case |
|---|---|---|---|
| C1 · Identity and scope | B CRM → A reporting, A IAM → both | Stable AICED party reference, organization, dated assignments where available, permitted action and object scope evaluated by server | An assigned user loses access after revocation. Totals and detail both respect the change. |
| C2 · Outcome evidence | A reconciliation → B opportunity | Opportunity-specific reference, verified outcome, effective time, provenance and replay key | Replayed evidence closes only its linked opportunity once. Unmatched evidence stays in review. |
| C3 · Operational measures | B workflows → A dashboards | Measure, authorized population, period, attribution, underlying counts, completeness and freshness. B owns Q04, Q06 and Q12 calculations. | One valid positive rating and one unanswered give one valid response. A cancelled visit contributes zero. Absent coverage yields N/A. |
| C4 · Scheduled work | A compliance → B Agenda, B → A source workflow | Opaque task reference, permitted display label, owner, due time, version and source status. Source controls completion. | Duplicate reminders create one task. A calendar action cannot approve a KYC review or expose investigation notes. |
| C5 · Campaign audience | A segmentation → B campaigns | Scoped party references, selection time and segment version. B rechecks communication preferences and eligibility. | Two matching accounts yield one eligible member. A revoked or excluded party is omitted. |

## Before connecting a producer and consumer

1. Record the contract ID and version, owning service, transport, typed fields, optionality, error behavior and authorization checks in the first integration PR. Review with the consumer. Reuse an existing interface when it fits.
2. Agree synthetic success, empty, missing-history and denied examples. The producer tests the response and the consumer tests the same examples. Never use a fixture fallback in production.
3. Use Africa/Tunis reporting dates and distinguish event time, as-of date and freshness. Preserve exact decimal amounts and currency. Separate zero, unavailable and denied responses without revealing unauthorized counts.
4. Add optional fields compatibly. For breaking changes, support the old consumer until the new version is tested and deployed. Verify integration under the actual service configuration before claiming delivery.
