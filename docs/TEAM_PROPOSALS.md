# Team proposals for development

Under [D-010](DECISIONS.md), Ikbel reported that AMEN Invest left unspecified design details to the team. D-011 source checks for P01–P09 are recorded below. Use the uncovered choices for development and synthetic testing only. Before drafting or using a proposal, record the document, section, client answer or suggestion, and residual gap. Under D-012 the current inventory is complete. After checking relevant sources, proceed on verified gaps without requesting another Q&A file. Ask if a listed source is inaccessible. Existing SR and DC remain applicable independently. The [requirements](AICED_REQUIREMENTS.md) govern confirmed behavior and production restrictions.

All entries below were recorded on 2026-12-22 for development, with peer review pending. The owner coordinates review. The last column defines a test to perform, without claiming it passed. P01–P06 draw on [local CRM choices](open-questions.md). P07–P09 propose next steps.

| ID and scope | Owner | Development choice | Acceptance example |
|---|---|---|---|
| P01 · Q08 | Ikbel | Keep capacity descriptive. Require a dated next action for qualification. Allow commercial conversion from Qualifié while retaining the prospect and history. | Conversion creates no client identity, account or KYC clearance. |
| P02 · Q09–Q10 | Ikbel | Keep opportunity types editable as text. Check open reminders for the same record, type, case-insensitive objective and day. Use synthetic C2 evidence to test wins. | Reject a duplicate reminder. Replay evidence twice and close only the linked opportunity and its applicable reminder once. |
| P03 · Q11–Q12 | Ikbel | Use Q12 as the visit form. Prefill scheduled time, allow correction before completion and default the next action to the author. Keep appointments private under existing access rules. | A cancelled visit contributes zero. A completed visit appears once in history. |
| P04 · Q06 | Ikbel | Use the Tunis due date for À renouveler and the initial reminder. Reschedule the reminder separately. | Moving the reminder leaves the commitment in its original due cohort. |
| P05 · Q13 | Ikbel | Use Q13 categories and statuses. Keep creator ownership pending Q27. Test a synthetic C5 audience by stable party ID. Record contact and response separately against a campaign action. | Two accounts for one party yield one member. Exclude revoked access or unknown contact permission. A response alone never proves conversion. |
| P06 · §6, Q04 | Ikbel | Keep Non résolue open. Résolue, Réalisée, Refusée and Sans suite close the linked reminder. Preserve the original request on escalation. Show feedback coverage separately from CSAT. | One positive rating and one unanswered case yield one valid response and 100% CSAT. No invitation rate without invitation data. |
| P07 · §4 | Ikbel | Prototype Fidélisation with due renewals, Documents intelligents with links to permitted synthetic reports, and Recommandations with reminders to review overdue tasks. Require human action. | Revoked records disappear from results and direct links deny access. No sending or investment advice. |
| P08 · §§1, 8 | Balsem with Ikbel | Reuse Client 360 as the profile layout. Prototype a revenue preview with synthetic period, category, amount, currency and provenance. Keep unmapped DED measures unavailable. | A preview cannot publish revenue or change dashboard totals. |
| P09 · Q14–Q17 | Balsem | Use the documented Q14 thresholds and Q16 weights in synthetic previews. Use explicit fixture grades only. Leave missing inputs incomplete. | At 1,000 TND show Intermédiaire. An absent capacity grade yields À compléter. |

## Source review · 2026-12-22 · D-011

References use the nine items in the [source inventory](AICED_REQUIREMENTS.md). These findings separate client instructions from team choices. No new customer identity, access, scoring or financial policy is authorized.

| ID | AMEN Invest evidence | Team scope after review |
|---|---|---|
| P01 | 1 §3 asks what qualification means and requests Appel, mail and visite for prospects. | Explain Q08 and expose all three shortcuts. Assessment details and commercial conversion are team design. Identity handoff remains separate. |
| P02 | 1 §2 specifies pipeline presentation and removing a due alert. | See the detailed finding below. The team owns the duplicate check and free-text type. |
| P03 | 1 §§2–3 moves completed visits into interaction reports. 2 shows the daily Agenda and prospect visit counts. | Use Q12 while the referenced report template is absent. Prefill, default author and privacy choices are local. |
| P04 | The two dashboards in item 2 show renewal reminders. | Neither sets a lead time. Use the Q06 commitment date and separate reminder for development. |
| P05 | 1 §§1–2 lists actions and campaigns and removes drafts. No later campaign catalogue appears in the supplied set. | Q13 supplies categories. For development record one contact and one subsequent response milestone per ongoing linked action, with actor and recording time. These describe internal tracking only. Leave targeting and attribution gated. |
| P06 | 8, Gestion réclamations, alert formula from row 13 closes Résolue only, then checks overdue, >15 and >7 days. Demandes and Propositions supply statuses and feedback categories. | Keep Non résolue open. Closing other reminders, escalation links and separate coverage are team choices. No inferred invitations. |
| P07 | 1 §1 names the three destinations. Both dashboards in 2 illustrate reminders. | Prototype the listed shortcuts with synthetic data. No authority for automated decisions or document access. |
| P08 | 1 §1 retains Panorama and requests imported and manual revenue. Both dashboards in 2 show brokerage and management fees. | Templates and DED mapping absent. Preview only. The rolling year in 1 §2 takes precedence over the 90-day mock label. |
| P09 | 7 images 1–4 show configurable brokerage thresholds, profiles, account matrices and filters. 3 mentions commercial potential. 4, 5 and 6 concern LAB/FT scoring and risk displays. | Use Q14 and Q16 development defaults only. The mock label Inactif cannot establish BR-001 inactivity. Never reuse compliance grades for commercial potential. |

### P02 details

- AMEN Invest, AICED.docx §2 requests period filtering, distinct colors for open and realized opportunities, counts and estimated amounts. The follow-up sentence leaves the prospect outcome incomplete. It supplies no duplicate key or opportunity type catalog.
- Team decisions Q09–Q10 require evidence for the specific opportunity and closure only of related pending tasks. Free-text types and the duplicate key remain team choices for development.
- Existing evidence handling in backend/commercial/lifecycle.py has synthetic replay and linked-closure coverage in backend/clients/tests_commercial_boundary.py. This review inspected code only. C2 still needs a trusted producer and transactional integration. No public completion input.

### B16 implementation notes · 2026-12-22

- **P06 · Ikbel** — Workbook 8 has the same header row (12) on all three registers. Use the [offline check](API_CONTRACTS.md) on synthetic copies to find malformed dates, numeric account cells, duplicate references and incompatible status or closure dates. Keep row formulas out of identity matching. Filter alert totals using the existing §6 precedence.
- **P05 · Ikbel** — C5 supplies no live source. The development example deduplicates by internal party UUID within one organization and segment version. A test revocation must remove the only remaining eligible member.
- **P07 · Ikbel** — Use existing permission-checked destinations for pending renewals, manual visit report search and overdue work. Test that entering these pages alone fetches no business records. No new document source or automatic advice.

### B17 · P03 and P06 · 2026-12-22 · Ikbel, peer review pending

AMEN Invest source 1 §§2–3 requires visit reports and history. Source 8 uses register-specific references, some derived from row numbers. Neither defines a retry protocol or batch reconciliation rules. Under D-010 the team proposes a random key per open post-visit form, scoped on the server to its creator and destination. Retrying unchanged data after a lost response must return the same record. Changed data must never overwrite it.

Use one isolated review ledger per synthetic source and organization. Record file and row fingerprints, register, review day, issues and line numbers. Reject formula references. Queue a changed reference for review and never replace or delete the earlier fingerprint from an incoming workbook. No production source activation or publication.

### B18 · 2026-12-22 · Ikbel, peer review pending

- **P06 · §6** — The workbook (source 8) gives register fields and formulas. It supplies no authority to reconcile identities or publish them. Rehearse explicit review and whole-batch publication of fingerprints into a separate synthetic ledger only. Test rejection of mismatched workbooks, conflicts and partial writes. A remains responsible for the real import boundary.
- **P05 · Q13** — Sources 1 and 7 describe campaigns and segmentation without a live preference feed. Bind each synthetic preview to one campaign, actor, organization, segment version and channel. When eligibility changes, require review of the reduced set. A preview must never expand automatically or initiate contact.
- **P10 · Assistant IA, §1** — Source 1 §1 lists Assistant IA. Dashboard images in source 2 illustrate navigation. The supplied set specifies no prompts, model, external processing or actions. Start with a French task guide using fixed questions and links to existing authorized CRM views. No customer query, prompt storage or model call. Test limited roles and direct entry. Any later AI processing requires approved data scope, audit and human review.

## Who can resolve what

- **Team** — Own form layouts, labels consistent with the French UI, navigation, validation feedback and test fixtures. Reconcile later templates against the relevant proposal. Preserve historical records.
- **Both developers** — Agree [C1–C5](API_CONTRACTS.md) and test with synthetic examples. Ikbel supplies CRM references and operational measures. Balsem supplies access scope, verified outcomes, compliance tasks and segmentation. Coordinate Q27 with Balsem.
- **AMEN Invest data and business owners** — Before using real records, establish authoritative identifiers, field ownership, transaction evidence, history coverage and revenue sources. Obtain institution-specific DED definitions, network classification and attribution where unavailable. Leave unsupported results unavailable.
- **Authorized internal owners** — Before enabling affected operations, validate real assignments, delegation, exports, communication preferences, document retention and sensitive data use. Compliance owns KYC requirements and Q18–Q20, Q22–Q23 activation. Q29 still requires explicit design and policy decisions. Keep PV/PD work synthetic and isolated.

## Maintaining the register

For each new choice append a stable ID, date, owner, origin, requirement, development behavior, acceptance case, reviewer and activation conditions. Link unresolved facts in [open questions](open-questions.md). Record replacements by ID and preserve earlier decisions. Update [delivery evidence](IMPLEMENTATION_STATUS.md) when tested. A proposal alone changes no SR, DC, PV or PD status.
