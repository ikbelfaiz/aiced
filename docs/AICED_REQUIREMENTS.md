# AICED — Shared functional requirements and decision register

Version: 1.0 | Consolidated: 2026-12-20 | Language: English technical specification; retain French business labels in the UI.

## Status and use

This is the shared implementation baseline distilled from AMEN Invest's feedback and the subsequent team design discussion. It is not a signed client specification or a claim that the existing code already implements these requirements. Inspect the repository before planning changes. Preserve existing working features unless a requirement explicitly changes them.

- **Source requirement (SR):** directly stated or illustrated in the supplied documents. Mockup numbers are illustrative, not production targets.
- **Design confirmed (DC):** agreed in the design discussion; not a claim of separate AMEN Invest approval.
- **Provisional (PV):** technical design agreed, but compliance or internal policy must be validated before production activation.
- **Pending (PD):** proposed solution not yet expressly confirmed or an unresolved policy. Do not silently change to DC/PV.
- Q01–Q17, Q21, Q24–Q28 are DC. Q18–Q20, Q22–Q23 are PV. Q29 is PD (approval engine proposed; policy and explicit confirmation outstanding). The definition of active customer was explicitly confirmed in discussion with subscriptions, deposits and withdrawals included.

## Source inventory (do not commit confidential source records)

Ikbel confirmed this set is complete as of 2026-12-22 (D-012). AICED.docx §2 contains the client answers. The two supplementary folders contain identical copies. Later templates mentioned by the client do not block development after the D-011 checks.

1. AICED.docx — navigation, feedback and business definitions.
2. Tableau de bord collaborateur.png and Tableau de bord Direction.png — role-specific home dashboards.
3. Scoring LABFT-AICED.docx — AML/CFT scoring and functional requirements.
4. Moteur de scoring AICED.xlsx — 7-criterion weighted scoring model.
5. dashboard_labft_aiced.html — compliance dashboard mockup; hardcoded demo data, not production logic.
6. Code_Generated_Image.png — consolidated risk visualizations, simulated data.
7. Segmentation clients.docx — customer segmentation mockups (four images).
8. Outil_pilotage_relation_client_intermediaire_bourse.xlsx — complaints, requests and suggestions, including operational records; do not copy identifiable records into source, tests, public demos or agent prompts.

## 1. Navigation and shared UX (SR)

- Tableau de bord: role-specific Collaborateur and Direction views; Revenus (imported and manually entered as appropriate, detailed revenue template not supplied).
- Clientèle Amen Invest: Panorama Clients (retain current functionality; client profile template awaited), Segmentation Clients, Module LAB/FT, Gestion des Réclamations clientèle (include Demandes and Propositions).
- Activité Commerciale: Interactions clients; Prospects, Pipeline et Relance (combine existing views); Actions; Campagnes.
- Agenda (retain existing functionality with integration enhancements).
- Pilotage Managérial: KPI Direction DED; KPI Collaborateurs.
- Assistant IA; Gestion des données; Intelligence Commerciale: Fidélisation, Documents intelligents, Recommandations.
- Reduce redundant views, preserve historic interactions and search by period, always provide a way back to the initial/previous view. Keep French business labels. Adapt the current UI, not a wholesale rewrite.
- Rename interaction result by type: Appel → Résumé de l’appel; E-mail → Résumé de l’e-mail; Visite → Rapport de visite. Support calls, email and visits for prospects. Remove campaign drafts. Planned appointments belong in Agenda; a completed customer visit produces a visit report in Interactions. Keep history, never silently delete completed activity.
- Pipeline reports both opportunity count and estimated monetary amount; distinguish open vs realized (and lost as agreed) by status and color; date filtering. Activity evolution and distribution filter by day or selected period.

## 2. Core customer and finance business rules

### BR-001 — Client actif (confirmed definition)
As of a reference date, a customer is active when at least one completed, qualifying transaction occurred across any of the customer's accounts during the preceding rolling 12 calendar months. Qualifying types: securities purchase, securities sale, subscription, versement/deposit, retrait/withdrawal. Positive encours, a login, customer communication and cancelled/rejected transactions are not enough. Passive dividends excluded provisionally unless AMEN Invest specifies otherwise. A customer with no qualifying transaction is inactive only when sufficient transaction history is available; show unknown/incomplete data when history is unavailable, rather than falsely classifying. For historical reports use only transactions on or before the reference date.

### BR-002 — Encours (SR)
Sum all customer account valuations (securities + cash), subject to valid data and currency/valuation basis. Source: CARTHAGO or imported Excel. Count a customer once, not once per account.

### BR-003 — Retention (SR)
AMEN Invest formula: TR = (Nf - Nn) / Ni × 100. Ni = active customers at beginning of period; Nf = active customers at end; Nn = new customers acquired during the period. Use the same BR-001 definition at both dates. Return N/A for Ni=0. Preserve the specified formula; flag unusual results and cohort-definition issues (especially reactivations or newly acquired customers not active at end) rather than clamp or silently redefine it. Any methodological change requires validation.

### Q01 — AUM vs encours (DC)
Encours includes all account types. AUM includes accounts managed under mandate (compte ordinaire géré and CEA géré; includes the securities and cash valuation within those accounts). Libre accounts are excluded from AUM. Separately managed funds and ongoing advisory arrangements may need a future approved rule; avoid double counting. These are distinct KPIs; AUM is not a synonym for encours.

### Q02 — Collecte (DC)
Gross subscriptions = sum completed subscriptions; net collection = gross subscriptions minus completed redemptions; redemptions separately available. Collecte SICAV/FCP defaults to net, Souscriptions SICAV is gross. Group by fund, collaborator and selected period, excluding cancelled/rejected operations. Distinguish collection from commission revenue and from AUM.

### Q03 — Commercial objectives (DC)
Authorized management assigns and updates targets by KPI, collaborator/team, period (month, quarter, year), unit and value. Employees view their own targets, cannot edit them. Automatically calculate actual/target × 100; valid positive targets only, otherwise N/A. Values above 100% allowed. Additive metrics consolidate by sum(actual)/sum(target), not average attainment rates. Percentage metrics derive from underlying data; point-in-time metrics use correct snapshots. Preserve target change history, avoid inventing prorated targets or conflicting periods. Implement objective configuration in Pilotage Managérial.

### Q04 — Satisfaction (DC)
CSAT = (Très satisfait + Satisfait) / all valid responses × 100; Neutre and Insatisfait are in denominator, Non renseigné excluded. One valid rating per feedback event; actual customer feedback, not employee speculation. Source: complaints, requests, suggestions, interactions/surveys when permitted. Display response count/rate, N/A when no valid feedback. Global CSAT uses underlying responses, not average individual rates.

### Q05 — Reactivation (DC)
Reactivation rate = distinct previously active customers inactive at period start who perform a qualifying transaction during period / eligible previously active customers inactive at period start × 100. Exclude permanently closed relationships, new first-time transactors and already active customers. Count once; record dates; N/A for zero eligible cohort. Separate financial reactivation from campaign attribution.

### Q06 — Renewal (DC)
Renewal rate = completed renewals from cohort due during period / cohort due during period × 100. Model configurable actual commitments (customer/account, product, due date, assignee, status, effective date). Statuses: Prévu, À renouveler, En retard, Renouvelé, Non renouvelé. Link to follow-up. Not every CEA is presumed to have mandatory annual renewal; only actual commitments. N/A if no due commitments.

### Q07 — Date filters (DC)
Today, current week (Monday to today), month-to-date, YTD, custom period; timezone Africa/Tunis. Flows aggregate events within period (commissions, collection, openings, visits, feedback); stocks (AUM, encours, active clients, risk distribution) evaluated at period end using historical snapshots/valid as-of data; cohort indicators compare appropriate populations. Never substitute present for historical data. Missing history or corresponding objective = N/A. 12-month active window remains fixed relative to end/reference date. For a historical opening cohort use the population immediately before the period begins. Distinguish snapshot date and freshness from reporting dates.

## 3. Commercial workflows

### Q08 — Prospect qualification (DC)
Prospect statuses: Nouveau, Contacté, Qualifié, Converti; abandonment/disqualification when applicable. Qualifier opens a structured assessment: contact established, identified financial need/product interest, estimated capacity, decision authority, next action/timeframe. Validate required entries, store result/history, allow creation of opportunity. Qualification is commercial, not KYC/AML clearance or investment suitability.

### Q09 — Pipeline (DC)
Separate prospects/customers from opportunities (one-to-many). Stages: Identifiée, Qualifiée, Proposition, Négociation, En attente de concrétisation, Concrétisée, Perdue. A realized outcome requires completion evidence for the particular opportunity (e.g. account actually opened, subscription completed, mandate activated), not verbal agreement. Fields: party, owner, type, estimated vs actual amount, stage, created/expected/closed dates, next action and loss reason; transition history. Report count and amounts, status colors, creation/closing date views. Do not invent probability percentages.

### Q10 — Follow-ups (DC)
Statuses Planifiée, À échéance, En retard, Réalisée/Clôturée, cancelled when appropriate. Close only linked pending follow-ups when their specific objective is complete/cancelled: converted prospect, won/lost opportunity, completed call, renewal or resolved complaint. Unanswered calls record attempt and optionally reschedule. Preserve closure reason/date/history, avoid duplicates. Conversion never clears unrelated KYC/AML alerts.

### Q11 — Agenda (DC)
Centralize scheduled appointments, visits, calls, follow-ups, KYC reviews, complaint tasks, renewals and manual internal meetings. Daily/weekly/monthly views; scope by user/team. Distinguish scheduled events from undated work/alerts; link to originating entity, prevent duplicates, allow rescheduling. Completed events remain historically visible but not pending. Visit → report; call/email → respective summary; KYC/complaint → source record update.

### Q12 — Visit report (DC, template still awaited)
Structured report: linked client/prospect, agent, date/place, objective, summary, identified needs, products discussed, outcome, opportunities, next action/owner/due date, optional attachments. Agenda prefill; permit unscheduled visits. Completed visits only count; no-show/cancel excluded. Saving links source history, completes agenda event and optionally creates follow-up or opportunity. Record modifications; not a substitute for compliance documents.

### Q13 — Actions and campaigns (DC, official template/types awaited)
Action = task, interaction = actual communication, campaign = coordinated group of actions. Actions: call, email, visit, follow-up, commercial proposal, renewal. Campaigns: acquisition, reactivation, loyalty, commercial development, renewal, satisfaction; configurable categories. Statuses Planifiée, En cours, Terminée, Annulée (no drafts). Select audience from segmentation, deduplicate members, assign actions/owners, objectives and dates, monitor contact/response/conversion, retain history and respect communication preferences. No automatic bulk sending or financial execution in initial scope. Separate attribution from ordinary reactivation. See [P05](TEAM_PROPOSALS.md) for the optional development experiment on action history. Its milestones alone establish neither recipient eligibility nor conversion.

## 4. Segmentation and commercial intelligence

### Q14 — Brokerage thresholds (DC, provisional starter values for development)
Annual brokerage commission bands: Sans courtage = zero; Faible >0 and <1,000 TND; Intermédiaire ≥1,000 and <5,000; Élevé ≥5,000 and <20,000; Top contributeur ≥20,000. Negative/invalid brokerage values flagged for verification. These starting thresholds are configurable, versioned, preview distribution before applying and calibrate on authorized real data. Do not use the label Inactif for zero brokerage: BR-001 is independent. Calculate actual Pareto concentration, not an assumed 80/20 split.

### Q15 — Customer profile (DC)
One primary profile among Institutionnels, Société, Client VIP, Personnel Amen Bank, Fonction libérale, Salariés, Dirigeants, Famille BY, Autres; optional multiple secondary tags. Import CARTHAGO classification, suggest from verified facts when absent, ambiguity requires authorized validation. VIP/Famille BY only verified designation, never infer from name/wealth. Missing = Non renseigné, not Autres. Customer counts in primary profiles avoid duplicates; preserve changes. Account type, brokerage segment and AML risk independent.

### Q16 — Commercial potential score (DC, proposed defaults)
Deterministic configurable score 0–100: identified needs/product interest 30%; additional investment capacity 25%; commercial engagement 25%; timeframe 20%. Grade 0–3 each; sum(grade × weight in percentage points/3). Bands 0–<25 Faible; 25–<50 Modéré; 50–<75 Élevé; 75–100 Très élevé. Grade 0 represents substantiated absence of current need/capacity/engagement/timeframe; 3 strong evidence, intermediate grades require explicit configurable descriptions. Missing required inputs → À compléter, not zero. Score and justification/history retained, recalculated with new info. For user prioritization only; independent of AML, compliance and suitability. Do not use family affiliation/nationality or other inappropriate personal traits. The detailed middle-grade rubric and capacity bands are not yet validated; do not silently invent them as client policy.

### Q17 — Rolling brokerage period (DC)
Annual segmentation uses rolling 12 months at reference date, not YTD. Calculate dashboard commissions over chosen period and annual targets over calendar year separately. Do not annualize new customers. Preserve threshold version, historical results and date.

### Additional segmentation views (SR)
Three axes: profile (count/courtage/encours), brokerage (count/courtage/encours; Pareto), account type (Ordinaire or CEA × Libre or Géré). Four account cells, compare Libre vs Géré share of brokerage and encours, and 9×4 profile/account matrix. Allow cross-filter via chart bars/cells, switch metric (counts, brokerage TND, encours TND), paginated customer table, CSV import/template, filtered CSV export, thresholds settings and confidentiality mode. Counts of clients vs accounts must not be confused. Do not use demonstration data as production. Loyalty, intelligent documents and recommendations are navigation requirements; detailed workflows remain unspecified.

## 5. LAB/FT and KYC

### Source scoring method (SR)
Seven criteria, grade 0=Faible, 1=Modéré, 2=Élevé, 3=Très élevé. Weights in percentage points:

| Criterion | Weight |
|---|---:|
| Profil et structure du client | 10 |
| Profession et secteur d'activité | 15 |
| Risque géographique | 15 |
| Exposition PEP | 15 |
| Origine des fonds et patrimoine | 20 |
| Comportement transactionnel | 20 |
| Produits, services et canaux | 5 |

Score = sum(grade × weight / 3), normalized 0–100. Example grades [1,2,0,0,1,2,1] produce 35/100. Weights must sum to 100; grades validated 0–3. The supplied Excel describes profile/structure (clear individual, simple company, multi-level ownership, complex/opaque), profession/sector (limited through significant/very high exposure), PEP (no identified link, indirect link requiring verification, family/close associate, direct PEP), source of funds (justified/coherent through unexplained/anomalous), transactional behavior (coherent through unsupported unusual/complex flows). Geographic list and product/channel grades were not supplied; do not invent production classifications. Internal information note to be incorporated/automated when template available. Structured fields/dropdowns, score, reason, diligence, next review; alert register; global and portfolio dashboards; histories, differentiated access. Input identity, opening date, natural/legal person, nationality/residence, occupation/sector, declared income/turnover/wealth if available, beneficial owner, PEP, source country, account/services, encours and transaction volume/frequency. CARTHAGO data supplemented and verified locally. Risk re-evaluation triggered by opening, KYC review, occupation/sector, residence, significant volume change, beneficial owner change or atypical transaction. Do not replace CARTHAGO.

### Q18 — Geographical risk (PV)
Versioned country risk registry with ISO, grade, source, reason, effective/update date, compliance approval. Proposed mapping: low verified assessment 0, documented vulnerability 1, FATF increased monitoring or approved elevated assessment 2, high-risk call for action or equivalent approved assessment 3. Non-listing is not automatic low risk; nationality alone is not sufficient. Consider relevant residence, legal registration, funds and beneficial owner/transaction jurisdictions. FATF monitoring alone is not universal EDD mandate; apply applicable Tunisian rules and approved policies. Changes trigger affected customer reassessment. Sanctions screening is separate. No production activation without approved mapping. Official reference: https://www.fatf-gafi.org/en/topics/high-risk-and-other-monitored-jurisdictions.html

### Q19 — Product/service/channel risk (PV)
Configurable registry for products, services and delivery channels with rationale, grade, date and approval. Proposed grades from assessed low-risk effective controls through serious unresolved vulnerability. Provisionally take highest applicable approved grade across dimensions, subject to validation. Missing grades flagged; do not assume remote channel high or particular product low. Approval required before use.

### Q20 — Aggravating and cumulative rules (PV)
Secondary configurable, versioned rules with conditions, effective dates, justification and action: alert, mandatory reassessment, minimum classification, approved point adjustment or additional diligence. Preserve base score and final approved result separately; prevent duplicate application; rule histories. No invented penalties or automatic class reduction/approval. Mandatory compliance procedures independent of numeric score. Only approved rules active in production.

### Q21 — Incomplete KYC (DC)
Required missing/unverified/inconsistent/expired information generates appropriate alert; missing risk criterion cannot default to zero, mark final assessment pending. Optional only when allowed per approved policy. Preserve previous validated scores with outdated label when reassessment needed. Individual KYC completeness = verified applicable required items / applicable required items × 100 (N/A if zero); global completeness = clients with complete files / applicable client population × 100, separately labeled. Tailor applicable requirements per customer type and approved policy. No automatic approval from completeness; refer critical deficiencies to authorized compliance personnel.

### Q22 — Periodic review (PV)
Provisional defaults Faible 24 months, Modéré 12, Élevé 6, Très élevé 3. Configurable reminders 30 and 7 days before, due day and overdue; immediate event reassessment independent. Changes to risk may require earlier review. Restart review clock only after validated actual review. Document expiry tracked separately. Requires approved policy; no fixed legal intervals asserted. Tunisian CMF regulation published 23 Jan 2026, Art. 11 risk-based periodicity: https://cmf.tn/sites/default/files/pdfs/reglementation/textes-reference/reg_blanchiment_fr.pdf

### Q23 — Diligence (PV)
Configurable templates by risk and approved rules: adaptée (identity, purpose, monitoring, review), normale (standard CDD incl applicable funds/beneficial ownership and consistency), renforcée (additional evidence, enhanced monitoring, compliance review), très renforcée (prioritized review, enhanced measures, approvals as prescribed). Generate tasks with risk factor, owner, deadline, evidence, status, verification and history. Confidential investigations/reporting restricted. No automated regulatory submissions; exact procedures and simplified diligence require compliance approval. Completing checklist != approval.

### Q24 — Decimal classification (DC)
Use exact unrounded score: 0≤S<25 Faible; 25≤S<50 Modéré; 50≤S<75 Élevé; 75≤S≤100 Très élevé. Display rounding only; do not let rounded label contradict true class (show extra precision where necessary). Reject invalid out-of-range scores. Configurable/versioned boundaries, approved override logic separate. Test thresholds just below/at boundaries and 0/100.

### Q25 — Assessment permissions (DC, operational permissions configurable)
Commercial staff collect/verify assigned data and initiate reassessment; engine calculates; authorized compliance validates/overrides. Management sees authorized global statistics; technical admin no automatic business/compliance access. Maker-checker independent approval where required. Overrides retain original score/class, final class, reason, evidence, reviewer/date; never bypass mandatory checks. Backend enforcement, access scoping, immutable/traceable assessment history; restricted sensitive investigations.

### Compliance visualizations (SR)
Vue Globale (Conformité), Portefeuille Commercial, Fiche Client LAB/FT: average portfolio score, high/very-high clients, PEP/BE risk, open/overdue alerts, KYC completeness, distribution by risk class, mean contribution per criterion, trigger/alert register, prioritized portfolio worklist and next review dates, per-client score breakdown/radar, required diligence. Consolidated cartography: risk class × financial exposure (source mock buckets <50K, 50–250K, 250K–1M, >1M TND; exact nonoverlap boundaries to define), concentration by sector, grade 0–3 distribution per criterion, quarterly mean score and high/very-high proportion. Historical snapshots/assessments needed. Do not mix unassessed with low-risk scores; show unassessed population and scope/data vintage. Demo figures never hardcode.

## 6. Customer service (SR)

Workbook has three registers: Réclamations (dissatisfaction/dispute), Demandes (service/document/information request), Propositions (improvement suggestion). A request may become a complaint upon dissatisfaction; retain link/history. Data: reference, receipt date, client/account (where available; account identifiers as strings, not numeric), type/category, owner, channel, subject/theme, description, priority Faible/Moyenne/Élevée/Critique, department (Front office, Back office, Conformité, IT, Direction, Autre), assigned handler, status, resolution/response date, processing days, corrective response, customer feedback, follow-up date, age. Requests/suggestions additionally expected benefit, decision/next action. Complaints statuses Nouveau, En cours, En attente client, En attente département, Résolue, Non résolue. Requests/suggestions statuses Nouveau, En cours, En attente, Réalisée, Refusée, Sans suite; decision options À analyser, Acceptée, Planifiée, Mise en œuvre, Refusée avec motif, Transmise. Feedback categories in Q04. Complaint types include transaction dispute, technical incident, processing error, delay, insufficient information, other. Source supplies alerts: resolved → Clôturée; overdue follow-up → Relance en retard; age >15 days → À escalader; age >7 days → À surveiller; otherwise Dans les délais. Respect precedence; configurable policy if later authorized. Compute KPIs from actual database records (counts by status/urgency, mean completed processing days, resolution/realization rates). Do not replicate workbook formula ranges, manually entered inconsistent duration, row-based IDs or malformed dates; validate imports, use stable references and retain traceability. Requests and proposals share appropriate fields but different case types. No actual client records in tests.

## 7. Integration, privacy and authorization

### Q26 — CARTHAGO orders (DC)
Strict read-only integration; AICED manages commercial requests, not real financial order submission/execution. Orders processed via existing authorized CARTHAGO workflow. Record request Enregistrée, En attente de traitement, En cours, Exécutée, Rejetée, Annulée; Exécutée only from authoritative reconciliation/evidence. Link external identifier, deduplicate, preserve sync provenance. Excel/CSV data fallback. No CARTHAGO writes or actual order execution APIs without explicit new authorization.

### Q27 — Roles (DC)
Configurable RBAC + scope (personal, assigned case, customer portfolio, department, team, global). Proposed roles: Collaborateur commercial, Responsable d'équipe, Direction, Conformité, Service client/Back office, Gestionnaire de données, Administrateur technique. Actions read/create/update/validate/export/configure; least privilege. Commercial sees assigned customers; management team/global scoped KPIs; compliance authorized detailed risk; case handlers assigned cases; data staff scoped import/reconciliation; technical admin identity/settings only unless separately authorized. Backend enforcement on every API, field restrictions for sensitive data and exports, audit, apply identical scope to AI (no cross-portfolio leakage). No self-grant of unauthorized business/compliance privileges.

### Q28 — CARTHAGO corrections (DC)
Preserve original source record and local validated correction/enrichment separately; effective AICED profile selects approved corrected data for relevant CRM/KYC analysis, not financial truth. Store source/system/external ID, version, sync time, original/corrected value, reason, evidence, author, validation state. Sync: no correction → import update; match → reconcile; conflict → verification task, do not overwrite. Financial transaction/valuation discrepancies flagged for reconciliation or authorized corrected import, not ordinary user overwrite. Corrected relevant KYC triggers risk reassessment. Gestion des données discrepancy dashboard; no write-back.

### Q29 — Approval engine (PD; proposal, requires policy confirmation)
Central configurable approval workflow with conditions, thresholds, approvers, independent/multi-level approval when required, statuses submitted/approved/rejected/needs correction; notifications, reasons, reviewer, timestamps, history, re-evaluation on material change. Proposed actions: target changes, campaign launch, critical complaint resolution, sensitive data corrections, high-value order request, compliance validation/overrides/rule changes (each handled by the authorized role). Ordinary interactions need no managerial approval. The mockup's >500,000 TND threshold is illustrative and not an approved policy. Approval never executes a CARTHAGO transaction. Do not activate arbitrary production approval policies; confirm Q29 and client policy with team/compliance.

## 8. Home dashboards (SR + confirmed KPI rules)

- Shared role-specific dashboard with today/week/month/YTD/custom filters (Q07); collaborator scope vs direction global/team/collaborator scope, server-side permission enforcement.
- Four main cards: commissions (courtage + frais de gestion; distinguish earned revenue from flows), AUM (Q01), active clients (BR-001, despite apparent 90-day mock label), retention (BR-003). Target achievements per Q03; display active fraction and review scope in context. Revenue manual/import source details still awaited.
- Collaborator: commission breakdown, fund collection by SICAV Amen, SICAV Amen Trésor, FCP CEA, FCP Amen Sélection (configurable product registry); achievement table, daily agenda, recent actions/follow-ups, KYC overdue alerts.
- Management: consolidated cards, per-collaborator performance (clients, commissions, AUM, achievement), consolidated achievements, latest staff activities and priority alerts/approvals. Deduplicate customers within scope, do not average ratios. Distinguish client relationship assignment, attribution and permission; historical ownership/attribution policy must be defined if not present.
- Achievement rows: account openings (count and amount if defined), collecte FCP CEA and Sélection, SICAV subscriptions outside network and Amen Bank network, prospect visits, satisfaction, reactivation. Track renewal separately. Confirm exact account-opening amount/source/network classification and KPI direction DED definitions if unavailable. Do not hardcode mockup values or derive unsupported source fields.

## 9. Implementation and verification (proposed engineering guidance)

1. Before coding, inspect current repo models, API endpoints, migrations, UI routes/components, auth, tests, data adapters and deployment. Build `docs/IMPLEMENTATION_STATUS.md` with requirement IDs, evidence (actual paths), state (implemented / partial / missing / blocked / unverified), gaps and dependencies. Do not mark implemented without evidence; no fabricated repository facts.
2. Create a scoped backlog ordered by dependencies: shared entities/identity and authorization → data integration/reconciliation → KPI calculations and objectives → navigation/dashboard and commercial workflows → customer service → segmentation → LAB/FT configurable engine and dashboards → approvals/advanced analytics. Adapt order after actual audit; avoid destructive migrations.
3. Maintain a single domain calculation/service for each KPI. Use TND precision appropriate to source/system (support three decimal amounts where required); avoid floating point for money and precise risk boundaries. Dates timezone-aware. Use stable IDs, explicit missingness, auditable versioned config, idempotent imports. Preserve raw imported data, track provenance and prevent duplicate customers/transactions.
4. Use synthetic/anonymized fixtures only. Tests should cover rolling-year cutoff, multiple accounts, qualifying/nonqualifying status, missing history, AUM vs encours, gross/net collection, no target/zero denominator, cohort retention/reactivation/renewal, CSAT excluding unanswered, segment boundary values, role/object-level permissions, cross-filter counts, follow-up closure only for relevant scope, valid visit stats, 35-point scoring example, all risk boundaries, missing grade pending, rule approval/history, document expiration, conflict reconciliation and no write-back. Validate changes and report tests run.
5. Treat client source requirements and team decisions distinctly. For conflict or unresolved details, record gap/ask for decision; do not quietly invent client policy. PV/PD configurations may be scaffolded and tested with demo data only; keep blocked or gated for production pending approval.
6. Do not include secrets, live customer/KYC files, real names/account numbers, credentials or raw financial records in repository, logs, test data, AI prompts or public demos. Apply scoped backend access and appropriate data security, including the AI assistant.

## 10. Remaining validation items

[D-010](DECISIONS.md) applies across both domains. Under D-011 first check AMEN Invest answers and proposals, including AICED.docx §2 and relevant supplements. Record sources and findings per item in the [register](TEAM_PROPOSALS.md). Ask Ikbel for missing sources. Reserve team choices for verified gaps. Optional templates can be reconciled later. Record origin, scope, test and remaining activation conditions for each choice. SR and DC take precedence. PV and PD retain their existing restrictions.

Q18–Q20, Q22–Q23 require compliance approval; Q29 requires explicit design confirmation and internal policy validation. Client profile template, internal information note, official visit report, revenue source/entry template, management DED KPI definitions, campaign/action template, actual brokerage cutoffs and commercial-potential rubric may be supplied/validated later. Resolve source schemas, access/role assignment, eligible transaction types/details (including passive dividends), historical availability and retention cohort implications. Do not assume any demo threshold, score, customer count, case content or objective is real.

[D-014](DECISIONS.md) records the B16 implementation boundaries for Q04, Q06, Q13 and §§4, 6. The [team register](TEAM_PROPOSALS.md) identifies the source findings and development choices. Existing formulas, authorization and publication requirements still apply.

[D-015](DECISIONS.md) documents development behavior for Q09, Q12 and §6. The [B17 contract](API_CONTRACTS.md) covers optional retries and offline review. Existing production evidence, import approval and authorization rules remain unchanged.

## Change process

Use Git. Track decisions by ID, date, rationale, author/reviewer, source, status and impact. Changes to confirmed business logic require an explicit team decision and a corresponding update to this requirements file and any implementation/status docs and tests. Do not create conflicting copies or treat chat memory as a replacement for repository documentation.

### B18 · Development trace only

[D-016](DECISIONS.md) links §1, §6 and Q13 to team proposals P10, P06 and P05. AMEN Invest names Assistant IA. The local guide, simulated ledger and preview mechanics are team choices. No confirmed production rule changes.
