# AICED decision register

[AICED_REQUIREMENTS.md](AICED_REQUIREMENTS.md) is the canonical functional baseline. This register indexes decisions and their evolution. [Implementation status](IMPLEMENTATION_STATUS.md) tracks delivery separately. The roadmap is proposed. No approval or change to business logic is recorded by this audit.

## Baseline index

The date below is the consolidation date. Individual decision dates and named authors/reviewers were not supplied. SR means source requirement and DC means team-confirmed design. Neither establishes signed client acceptance.

| Entry | Date | Source and IDs | Status | Author / reviewer | Rationale and impact |
|---|---|---|---|---|---|
| D-001 | 2026-12-20 | v1.0 §§1–8, BR-002, BR-003 | SR | AMEN Invest materials / unnamed | Preserve the requested workflows, encours and retention definitions. Illustrations supply no production values. |
| D-002 | 2026-12-20 | v1.0 §2 BR-001, Q01–Q07 | Confirmed definition / DC | Team discussion / unnamed | Consistent dated populations and financial measures across reports. The rolling year supersedes the shorter mockup label. |
| D-003 | 2026-12-20 | v1.0 §§3–4 Q08–Q17 | DC | Team discussion / unnamed | Separate commercial events, tasks and assessments. Templates and calibration remain open. |
| D-004 | 2026-12-20 | v1.0 §5 Q21, Q24–Q25 | DC | Team discussion / unnamed | Preserve missingness, exact classification and independent assessment authority. |
| D-005 | 2026-12-20 | v1.0 §5 Q18–Q20, Q22–Q23 | PV | Team proposal / compliance pending | Country, channel, cumulative rules, review timing and diligence require approved policies. Keep production activation blocked. |
| D-006 | 2026-12-20 | v1.0 §7 Q26–Q28 | DC | Team discussion / unnamed | Enforce scoped access and auditable local corrections. CARTHAGO remains read-only. |
| D-007 | 2026-12-20 | v1.0 §7 Q29 | PD | Proposal / team and policy reviewers pending | No shared approval engine or threshold authorized. Preserve existing specific reviews. |

## Open validation queue

Use [open questions](open-questions.md) for investigation. Earlier questions already resolved by v1.0, including the reporting timezone and qualifying transaction categories, should be read in that context. The following are requests for evidence or decisions, without implied approval.

| Related IDs | Decision or evidence needed | Proposed reviewer and effect |
|---|---|---|
| BR-001–003, Q01–Q07, Q26–Q28, §8 | Source schemas, status mapping, passive dividends, historical coverage, acquisitions/reactivations, valuation basis, mandate scope, fund/network codes, revenue template, opening amounts, DED measures, feedback base and attribution history | Data owners and management before publishing affected KPIs |
| Q08–Q13, §1, §6 | Profile, visit and action/campaign templates, legacy state and draft disposition, completion evidence, case ownership and permissions | Business owners before migration and workflow acceptance |
| Q14–Q17, §4 | Brokerage calibration, verified profile sources, commercial grade rubric and capacity bands, intelligence workflows | Commercial owners before production scoring or automated suggestions |
| §5, Q18–Q25 | Internal note, required evidence by client type, exposure bucket edges, reviewer access and separate sign-off for each PV policy | Compliance before production use. No inferred legal intervals or grades |
| Q25–Q29 | Role assignments, sensitive fields, correction authority, order reconciliation, approval scope and independent reviewer rules | Security, operations and compliance. Confirm Q29 design separately before setting policy |

## Change procedure

1. Append a stable entry using the next D-number. Record the affected requirement IDs, date, author, reviewer, source version or approved reference, status, rationale, impact, dependencies and the entry it supersedes. Keep prior entries traceable.
2. Obtain an explicit team decision before changing confirmed logic. Record compliance approval and effective version for each PV activation. PD requires explicit design confirmation and policy validation. Until then restrict scaffolding to synthetic demonstrations and tests.
3. Update the canonical file, this log, implementation status, relevant open questions and affected tests together in Git. Record review and verification references without private records, raw exports, names of customers or secrets.

| ID | Date | Requirement IDs and source | Author / reviewer | Status and effective date | Rationale, impact and dependencies | Supersedes / Git and test references |
|---|---|---|---|---|---|---|
| D-008 | 2026-12-20 | Team choice of [domain ownership](TEAM_WORKPLAN.md), v1.0 §9 | Project requester / peer review pending | Domain split selected, detailed assignments proposed | Two full-stack workstreams reduce dependencies. Shared contracts and migration coordination protect existing service boundaries. No change to functional policy. | Initial delivery organization, documentation only |
| D-009 | 2026-12-22 | [Q27](AICED_REQUIREMENTS.md), [work plan](TEAM_WORKPLAN.md) | Ikbel / peer review pending | Work allocation effective 2026-12-22 | Balsem owns multi-user authorization, managerial supervision, delegation, reassignment and isolation testing across domains. Coordinate shared CRM files with Ikbel. Permission and transfer policies remain subject to confirmation. | Refines D-008 for Q27 only. Documentation only. |
| D-010 | 2026-12-22 | v1.0 §§1–10, Ikbel's instruction on design latitude | Ikbel / peer review pending | Development procedure effective 2026-12-22 | Use [attributed team proposals](TEAM_PROPOSALS.md) to develop and test unspecified details without waiting for optional templates. Individual proposals remain reviewable. No client endorsement, production policy change or new grant. | Supplements D-001–009. Documentation only, check register links and IDs. |
| D-011 | 2026-12-22 | §§1–10, Ikbel instruction, AICED.docx §§1–3 | Ikbel / peer review pending | Effective immediately across A and B | Before drafting or using a team proposal, record client answers, suggestions and gaps by source and section. Request missing material from Ikbel. Preserve client attribution and flag conflicts. | Supersedes immediate use in D-010. P01–P09 pending individual checks. Documentation only. |
| D-012 | 2026-12-22 | Source inventory, D-011 | Ikbel / inventory confirmed | Both domains | Ikbel confirmed the nine listed references are all materials supplied so far. Check relevant sources per item. No separate Q&A file is expected. Document uncovered details as team proposals for development. | Clarifies D-011. No policy or production change. |
| D-013 | 2026-12-22 | §1, Q08, Q13, D-011–012 | Domain B development / peer review pending | Source review complete, P05 development only | P01 shortcuts implement explicit feedback. P05 tracks one contact and one subsequent response per ongoing campaign action in synthetic development only. No production activation, attribution or new permission. | Supplements D-010–012. See B15 tests and TEAM_PROPOSALS.md. |
| D-014 | 2026-12-22 | Q04, Q06, Q13, §§4, 6, sources 1, 2, 8 | Domain B development / peer review pending | B16 development | Use scoped worklists and separate feedback coverage from CSAT. Keep Excel review offline and C5 synthetic until approved source mapping and eligibility feeds exist. | Supplements D-013. See B16 evidence and P05–P07. |
| D-015 | 2026-12-22 | Q09, Q12, Q13, §6, sources 1 and 8 | Domain B development / peer review pending | B17 development | Use optional scoped retry keys on Agenda and opportunity creation. Reject conflicting completion instants. Keep workbook comparisons offline, separate by synthetic source and organization. | Extends D-014. See B17 in API_CONTRACTS.md and IMPLEMENTATION_STATUS.md. No new grants or publication policy. |
| D-016 | 2026-12-22 | §1, §6, Q13, sources 1, 2, 7 and 8 | Domain B development / peer review pending | B18 development | P05, P06 and P10 in TEAM_PROPOSALS.md cover scoped synthetic previews, offline fingerprint rehearsal and a static development guide. | No approved model, real publication, recipient contact or new API. |
