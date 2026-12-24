# Domain ownership

[Work plan](TEAM_WORKPLAN.md) · [Canonical requirements](AICED_REQUIREMENTS.md)

Primary ownership identifies who coordinates shared changes. Existing service and database ownership remains in force. A and B are developers, never application roles.

| Area | Primary | Current paths and responsibilities |
|---|---|---|
| Q27 multi-user access and manager workflows | A · Balsem | Own the [full work package](TEAM_WORKPLAN.md#q27--multi-user-access-and-manager-supervision--balsem-a-p0), including CRM authorization changes, assignment and transfer UI, team Agenda, audit and isolation tests. B retains ordinary CRM features and coordinates shared edits. |
| Access, audit and infrastructure | A | `backend/identity/`, `backend/iam_consumer/`, `backend/audit/`, `compose.yaml`, `.github/workflows/ci.yml`. B enforces these policies on every B endpoint. |
| Imports, source identity, reconciliation and finance | A | `backend/ingestion/`, `backend/integration_store/`, `backend/clients/operational_imports.py`, `frontend/src/features/imports/`. Preserve external identifiers and financial truth separately from editable fields. |
| Metrics, segmentation and compliance | A | `backend/clients/reporting.py`, `backend/clients/managerial_reporting.py`, `backend/clients/segmentation.py`, `frontend/src/features/dashboard/`, `frontend/src/features/reporting/`. Own financial calculations, risk rules and dashboard composition. |
| Party, editable CRM and customer service | B | `backend/clients/workspace.py`, `backend/clients/prospects.py`, `frontend/src/features/clients/`, `frontend/src/features/prospects/`. Coordinate A-owned embedded import and segmentation components. Own cases, CSAT and renewal calculations. |
| Interactions and personal scheduling | B | `backend/clients/history.py`, `backend/clients/agenda.py`, `backend/clients/followups.py`, `frontend/src/features/agenda/`. Own completed visit counts and linked tasks. |
| Opportunities and campaigns | B | `backend/commercial_service/`, `backend/commercial_store/`, `frontend/src/features/opportunities/`, `frontend/src/features/campaigns/`. Preserve Commercial as writer. |
| Shell and design system | B | `frontend/src/app/App.tsx`, `frontend/src/components/`, `frontend/src/lib/workspace-api.ts`. A supplies feature components and domain clients. |

## Collision points

- B coordinates `backend/clients/models.py`, `backend/clients/migrations/` and `backend/config/urls.py`. A can author source projection changes there. Reserve the migration chain per app and keep shared wiring small.
- A coordinates IAM capabilities and shared reporting semantics. B supplies domain-specific policy tests and authoritative operational measures. Never duplicate a KPI formula in React.
- Both review changes to shared contracts, authorization boundaries and confirmed requirements. Update only the relevant status rows. Record future policy decisions in [the register](DECISIONS.md).
- Keep the current four-service deployment and compatibility paths. Do not move existing Appointment or Prospect tables to match developer ownership.
