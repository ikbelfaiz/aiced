import { expect, test, type Page } from "@playwright/test";

const permissions = ["clients.view", "prospects.view", "opportunities.view", "interactions.view"];
const prospect = {
  id: "test-1", display_name: "Contact de test", kind: "physical", status: "qualified",
  next_action: "", next_action_date: null, version: 1, source: "Test",
  relationship_manager: null, can_edit: true,
};

async function mockSession(page: Page, grants = permissions) {
  await page.route("**/api/**", route => {
    const path = new URL(route.request().url()).pathname;
    const data: Record<string, unknown> = {
      "/api/session/": { id: "demo", username: "synthetic.navigation" },
      "/api/auth/access/": { assignments: [{ permissions: grants }] },
      "/api/clients/filter-options/": {
        quality: { available: false, fields: [], formatting: {} }, kind: [], truncated: {},
        sector: { values: [], missing_count: 0 }, profession: { values: [], missing_count: 0 },
      },
      "/api/prospects/": { count: 1, results: [prospect] },
      "/api/opportunities/": { count: 0, results: [], next: null, previous: null, statuses: {open: 0, won: 0, lost: 0} },
      "/api/prospects/follow-ups/": {
        count: 0, results: [], next: null, previous: null, buckets: {},
        business_date: "2026-01-01", business_timezone: "Africa/Tunis",
      },
      "/api/clients/test-1/quality/": { available: false, missing_fields: [], ownership: {} },
      "/api/clients/test-1/workspace/": {
        ...prospect, is_prospect: true, organization_id: "test", origin: "CRM",
        created_at: "2026-01-01", identity: {}, ownership: {},
        crm: { version: 1, notes: "", email: "", phone: "", profession: "", sector: "" },
        permissions: { view_interactions: true, manage_interactions: true },
        provenance: { identity_source: "test", crm_source: "test", synchronization: "not_connected", last_local_source_as_of: null },
      },
    };
    return route.fulfill({ json: data[path] ?? { count: 0, results: [] } });
  });
}

test("Prospect shortcuts preselect each interaction and preserve the search", async ({page}) => {
  await mockSession(page, [...permissions, "interactions.manage"]);
  await page.goto("/prospects?recherche=Contact");
  for (const [label, kind] of [["Appel","call"], ["E-mail","email"], ["Visite","visit"]]) {
    await page.getByRole("row").getByRole("link", {name:label, exact:true}).click();
    await expect(page.getByRole("dialog").getByLabel("Type d’interaction")).toHaveValue(kind);
    await expect(page).not.toHaveURL(/nouvelle=/);
    await page.keyboard.press("Escape");
    await page.goBack();
    await expect(page).toHaveURL(/prospects\?recherche=Contact/);
    await expect(page.getByLabel("Rechercher un prospect", {exact:true})).toHaveValue("Contact");
  }
});

test("Prospect shortcuts require write access even on direct entry", async ({page}) => {
  await mockSession(page);
  await page.goto("/prospects");
  await expect(page.getByText(prospect.display_name)).toBeVisible();
  await expect(page.getByRole("row").getByRole("link", {name:/^(Appel|E-mail|Visite)$/})).toHaveCount(0);
  await page.goto("/clients/test-1?onglet=interactions&nouvelle=call");
  await expect(page.getByRole("heading", {name:"Historique des interactions"})).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("Campaign milestones use versioned confirmations without changing status", async ({page}) => {
  await mockSession(page, [...permissions, "opportunities.manage"]);
  const history: {event:string;actor:string;at:string;reason:string}[] = [];
  await page.route("**/api/auth/csrf/", route=>route.fulfill({json:{csrfToken:"synthetic"}}));
  await page.route("**/api/campaigns/**", route=>{
    const request = route.request();
    if (request.url().endsWith("/context/"))
      return route.fulfill({json:{organizations:[],business_timezone:"Africa/Tunis"}});
    if (request.method()==="PATCH") {
      const expected=history.length===0?"contact":"response";
      expect(request.postDataJSON()).toEqual({version:history.length+1,milestone:expected});
      history.push({event:expected,at:"2026-12-22T10:00:00Z",actor:"test",reason:""});
      return route.fulfill({json:{}});
    }
    return route.fulfill({json:{count:1,totals:{planned:0,ongoing:1,completed:0,cancelled:0},
      results:[{id:"t1",kind:"action",name:"Test",parent_id:"p1",status:"ongoing",category:"call",
        can_edit:true,can_track:true,version:history.length+1,history}]}});
  });
  await page.goto("/actions");
  for (const name of ["Enregistrer le contact","Enregistrer la réponse"]) {
    await page.getByRole("button",{name}).click();
    await page.getByRole("dialog").getByRole("button",{name:"Enregistrer",exact:true}).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }
  await expect(page.getByText("Réponse enregistrée",{exact:true})).toBeVisible();
  await expect(page.locator(".campaign-status")).toHaveText("En cours");
  await expect(page.getByRole("button",{name:/Enregistrer (le contact|la réponse)/})).toHaveCount(0);
});

test("Scoped case alerts keep totals visible and reset pagination", async ({page}) => {
  await mockSession(page);
  await page.route("**/api/clients/cases/**", route=>{
    const q=new URL(route.request().url()).searchParams;
    return route.fulfill({json:{count:q.has("alert")?1:4,results:[],organizations:[],
      by_alert:{normal:3,overdue:1},business_date:"2026-12-22",
      metrics:{responses:0,response_rate:0,csat:null,mean_days:null,resolution_rate:0,
        realization_rate:null,by_status:{},by_priority:{}}}});
  });
  await page.goto("/reclamations?priority=high&page=2");
  const group=page.getByRole("group",{name:"Alertes de suivi"});
  await group.getByRole("button",{name:"Relance en retard (1)"}).click();
  await expect(page).toHaveURL(/priority=high&alert=overdue$/);
  await expect(group.getByRole("button",{name:"Tous les dossiers (4)"})).toBeVisible();
  await expect(page.getByText("Dossiers avec avis · 0 avis")).toBeVisible();
  await group.getByRole("button",{name:"Tous les dossiers (4)"}).click();
  await expect(page).toHaveURL(/priority=high$/);
});

test("Intelligence opens scoped worklists and filters visit history", async ({page}) => {
  await mockSession(page,[...permissions,"clients.view_financial"]);
  await page.route("**/api/clients/renewals/**",route=>route.fulfill({json:{
    count:0,results:[],cohort:{due:5,renewed:2,rate:40},business_date:"2026-12-22"}}));
  await page.goto("/intelligence-commerciale/fidelisation");
  const due=page.waitForRequest(r=>r.url().includes("/api/clients/renewals/") && r.url().includes("due_only=true"));
  await page.getByRole("link",{name:"Voir les échéances ouvertes"}).click();
  await due;
  await expect(page.getByText(/2 renouvelé.*sur 5/)).toBeVisible();
  await page.goto("/intelligence-commerciale/documents");
  await page.getByLabel("Client ou objet").fill("Test & visite");
  await page.getByRole("button",{name:"Rechercher les visites"}).click();
  await expect(page.getByLabel("Type d’interaction",{exact:true})).toHaveValue("visit");
  await expect(page.locator("#history-search")).toHaveValue("Test & visite");
  await page.goto("/intelligence-commerciale/recommandations");
  await expect(page.getByRole("link",{name:"Relances des réclamations"})).toHaveAttribute("href","/reclamations?registre=complaint&alert=overdue");
  await expect(page.getByRole("link",{name:"Relances des prospects"})).toHaveAttribute("href",/task_state=late/);
});

test("Commercial records keep actions in view and filters survive reload", async ({page}) => {
  await mockSession(page);
  const pager = {count: 1, previous: null, next: null};
  await page.route("**/api/prospects/follow-ups/**", route => route.fulfill({json: {
    ...pager, business_date: "2026-01-01", business_timezone: "Africa/Tunis", buckets: {today:1},
    results: [{...prospect, next_action: "Appel de suivi", next_action_date: "2026-01-01"}],
  }}));
  await page.route("**/api/clients/activity-report/", route => route.fulfill({json: {
    date_from: "2026-01-01", date_to: "2026-01-30", interactions: {total: 5, by_kind: {call: 4, email: 1}},
  }}));
  await page.route("**/api/interactions/**", route => route.fulfill({json: {
    ...pager, results: [{id:"i1", party_id:prospect.id, party_name:prospect.display_name,
      is_prospect:true, kind:"call", subject:"Appel de démonstration", notes:"Note de test",
      occurred_at:"2026-01-01T12:00:00Z", author_id:"demo", author_name:"Équipe test", version:1}],
  }}));
  for (const path of ["prospects", "prospects/relances", "interactions"]) {
    await page.goto("/" + path);
    const row = page.getByRole("row").filter({hasText: prospect.display_name}).first();
    await expect(row).toBeVisible();
    if (path.includes("relances")) await expect(page.locator('nav[aria-label="Vues des relances"] [aria-current="page"]')).toHaveCount(1);
    for (const width of [1440, 768, 320, 390]) {
      await page.setViewportSize({width,height:844});
      await expect.poll(() => row.evaluate(el => {
        const box = el.closest(".table-scroll")!.getBoundingClientRect();
        const bounds = el.getBoundingClientRect();
        return document.documentElement.scrollWidth <= innerWidth &&
          [...el.querySelectorAll("th, a, button")].every(item => {
            const rect = item.getBoundingClientRect();
            return rect.left >= box.left - 1 && rect.right <= box.right + 1 &&
              rect.top >= bounds.top - 1 && rect.bottom <= bounds.bottom + 1;
          });
      })).toBe(true);
      await expect(row.locator("a").last()).toBeVisible();
    }
    await row.screenshot({path: "../.local/ui-review/screens/crm-" + path.split("/").pop() + ".png"});
  }
  await expect(page.getByText("1 interaction(s) dans cette sélection")).toBeVisible();
  await expect(page.getByRole("region",{name:"Synthèse des interactions"})).toContainText("5");
  await page.goto("/opportunites");
  const toggle = page.getByRole("button",{name:/Filtres et tri/});
  await toggle.focus();
  await page.keyboard.press("Enter");
  await page.getByLabel("Statut",{exact:true}).selectOption("open");
  await expect(toggle).toContainText("(1)");
  await page.reload();
  await expect(toggle).toHaveAttribute("aria-expanded","false");
  await expect(toggle).toContainText("(1)");
  await toggle.click();
  await expect(page.getByLabel("Statut",{exact:true})).toHaveValue("open");
  await page.getByRole("button",{name:"Réinitialiser les filtres"}).click();
  await expect(toggle).toContainText("(0)");
});

test("Module visibility follows grants and draft totals are removed", async ({ page }) => {
  await mockSession(page, ["imports.view"]);
  await page.goto("/tableau-de-bord");
  const modules = page.getByRole("navigation", { name: "Modules" });
  await expect(modules.getByText("Vue collaborateur")).toBeVisible();
  await expect(modules.getByRole("link")).toHaveCount(1);
  await expect(page.locator(".secondary-metrics a")).toHaveCount(0);
  await expect(page.locator(".secondary-metrics article")).toHaveCount(3);
  await expect(page.getByText("Brouillons de campagnes")).toHaveCount(0);
});

test("Return from a record restores prospect filters across tab changes", async ({ page }) => {
  await mockSession(page);
  await page.goto("/prospects");
  const search = page.getByLabel("Rechercher un prospect");
  await search.pressSequentially("Contact");
  await expect(search).toHaveValue("Contact");
  await page.getByLabel("Statut du prospect").selectOption("qualified");
  await page.getByRole("link", { name: prospect.display_name }).click();
  await page.getByRole("button", { name: "Interactions", exact: true }).click();
  await page.locator(".workspace-card").getByRole("button", { name: "Ajouter une interaction" }).click();
  const kind = page.getByLabel("Type d’interaction");
  await page.getByLabel("Résumé de l’appel").fill("Notes");
  for (const [type, label] of [["email", "Résumé de l’e-mail"], ["visit", "Rapport de visite"], ["meeting", "Compte rendu"]]) {
    await kind.selectOption(type);
    await expect(page.getByLabel(label)).toHaveValue("Notes");
  }
  await page.getByRole("button", { name: "Annuler" }).click();
  await page.getByRole("button", { name: "Retour", exact: true }).click();
  await expect(search).toHaveValue("Contact");
  await expect(page.getByLabel("Statut du prospect")).toHaveValue("qualified");
});

test("Commercial tabs and collapsible groups work on mobile", async ({ page }) => {
  await mockSession(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/tableau-de-bord");
  await page.getByLabel("Ouvrir la navigation").click();
  const group = page.getByRole("button", { name: "Activité commerciale" });
  await group.click();
  await expect(group).toHaveAttribute("aria-expanded", "false");
  await group.click();
  await page.getByRole("link", { name: "Prospects, Pipeline et Relance", exact: true }).click();
  await expect(page.locator(".sidebar-open")).toHaveCount(0);
  const tabs = page.getByRole("navigation", { name: "Suivi commercial" });
  await expect(tabs.getByRole("link")).toHaveCount(3);
  await tabs.getByText("Relances prospects").click();
  await expect(page).toHaveURL(/prospects\/relances$/);
  await expect(page.getByRole("navigation", { name: "Fil d’Ariane" })).toContainText("Relances prospects");
});

test("Commercial deep links retain separate filters across tabs, history and sidebar", async ({ page }) => {
  await mockSession(page);
  await page.goto("/opportunites?search=Alpha&status=open");
  const tabs = page.getByRole("navigation", { name: "Suivi commercial" });
  const modules = page.getByRole("navigation", { name: "Modules" });
  const workspace = modules.getByRole("link", { name: "Prospects, Pipeline et Relance" });
  await expect(workspace).toHaveAttribute("aria-current", "page");
  await expect(tabs.locator("[aria-current=page]")).toHaveText("Pipeline des opportunités");
  await tabs.getByText("Prospects", { exact: true }).click();
  await page.getByLabel("Statut du prospect").selectOption("qualified");
  await tabs.getByText("Relances prospects").click();
  await page.getByLabel("Échéance", { exact: true }).selectOption("today");
  await tabs.getByText("Pipeline des opportunités").click();
  await expect(page.locator("#pipeline-search")).toHaveValue("Alpha");
  await expect(page.getByLabel("Statut", { exact: true })).toHaveValue("open");
  await page.goBack();
  await expect(page.getByLabel("Échéance", { exact: true })).toHaveValue("today");
  await page.getByRole("button", { name: "Retour", exact: true }).click();
  await expect(page.getByLabel("Statut du prospect")).toHaveValue("qualified");
  await modules.getByText("Vue collaborateur").click();
  await workspace.click();
  await expect(page.getByLabel("Statut du prospect")).toHaveValue("qualified");
});

test("Follow-up views keep separate filters and respect explicit resets", async ({ page }) => {
  await mockSession(page);
  await page.goto("/prospects/relances?suivi=prospects&task_owner=Equipe&page=2");
  const views = page.getByRole("navigation", { name: "Vues des relances" });
  await views.getByText("Suivi des opportunités").click();
  await expect(page.getByLabel("Responsable", { exact: true })).toHaveValue("");
  const taskState = page.getByRole("combobox", { name: "Statut", exact: true });
  await taskState.selectOption("late");
  await page.getByRole("button", { name: "Filtrer", exact: true }).click();
  await views.getByText("Suivi des prospects").click();
  await expect(page.getByLabel("Responsable", { exact: true })).toHaveValue("Equipe");
  await expect(page).toHaveURL(/task_owner=Equipe&page=2/);
  await page.getByRole("link", { name: "Réinitialiser", exact: true }).click();
  await views.getByText("Suivi des opportunités").click();
  await expect(taskState).toHaveValue("late");
  await views.getByText("Suivi des prospects").click();
  await expect(page).toHaveURL(/relances\?suivi=prospects$/);
});

test("Interaction search matches browser history in both directions", async ({ page }) => {
  await mockSession(page);
  await page.goto("/interactions?search=Initial");
  const field = page.locator("#history-search");
  await field.fill("Suivant");
  await field.press("Enter");
  await expect(page).toHaveURL(/search=Suivant/);
  await page.goBack();
  await expect(field).toHaveValue("Initial");
  await page.goForward();
  await expect(field).toHaveValue("Suivant");
});

test("Prospect return preserves the applied search without exposing restricted links", async ({ page }) => {
  await mockSession(page, ["clients.view", "prospects.view"]);
  await page.goto("/prospects?recherche=Contact");
  await page.getByRole("link", { name: prospect.display_name }).click();
  await page.getByRole("button", { name: "Opportunités", exact: true }).click();
  await expect(page.getByRole("button", { name: "Planifier un rendez-vous" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Retour au pipeline" })).toHaveCount(0);
  await page.getByRole("link", { name: "Retour aux prospects" }).click();
  await expect(page.getByLabel("Rechercher un prospect")).toHaveValue("Contact");
});

test("Booking needs both interaction access and a writable organization for this record", async ({ page }) => {
  await mockSession(page);
  await page.goto("/clients/test-1");
  const schedule = page.getByRole("button", { name: "Planifier un rendez-vous" });
  await expect(page.getByRole("heading", { name: prospect.display_name })).toBeVisible();
  await expect(schedule).toHaveCount(0);
  await mockSession(page, [...permissions, "interactions.manage"]);
  let writes = 0;
  await page.route("**/api/agenda/**", route => {
    if (route.request().method() !== "GET") writes++;
    return route.fulfill({ json: {
      organizations: [{ id: "other", name: "Organisation de test" }],
      business_timezone: "Africa/Tunis", business_date: "2030-01-01", parties: [],
    } });
  });
  await page.reload();
  await schedule.click();
  await expect(page.getByText("Planification non autorisée pour cette organisation")).toBeVisible();
  await expect(page.getByRole("dialog").getByText("Enregistrer")).toHaveCount(0);
  expect(writes).toBe(0);
});

test("Restricted users see only permitted tabs and no unavailable module links", async ({ page }) => {
  await mockSession(page, ["clients.view", "prospects.view"]);
  await page.goto("/prospects/relances");
  const tabs = page.getByRole("navigation", { name: "Suivi commercial" });
  await expect(tabs.getByRole("link")).toHaveCount(2);
  await expect(tabs.locator("[aria-current=page]")).toHaveText("Relances prospects");
  await expect(page.locator('a[href="/opportunites"]')).toHaveCount(0);
  await expect(page.locator(".nav-pending").filter({ hasText: "Module LAB/FT" })).toContainText("À venir");
  await page.goto("/opportunites");
  await expect(page.getByText("Pipeline non autorisé")).toBeVisible();
  await page.getByRole("button", { name: "Retour", exact: true }).click();
  await expect(page).toHaveURL(/tableau-de-bord$/);
});

test("Assistant guide only loads access and session for a limited role", async ({ page }) => {
  await mockSession(page, ["clients.view"]);
  const api = new Set<string>();
  page.on("request", req => {
    const path = new URL(req.url()).pathname;
    if (path.startsWith("/api/")) api.add(path);
  });
  await page.goto("/assistant-ia");
  await expect(page.getByRole("heading", { name: "Assistant IA" })).toBeVisible();
  const guide = page.getByRole("region", { name: "Guide local" });
  await expect(guide.locator("summary")).toHaveCount(1);
  await guide.locator("summary").click();
  await expect(guide.locator("details a")).toHaveAttribute("href", "/clients");
  expect([...api].sort()).toEqual(["/api/auth/access/", "/api/session/"]);
});

test("Mobile guide offers authorized renewal navigation", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockSession(page, ["clients.view", "clients.view_financial"]);
  await page.goto("/assistant-ia");
  await page.getByText("Quels engagements arrivent à échéance ?").click();
  await expect(page.locator("details[open] a")).toHaveAttribute("href", /renouvellements/);
});

const intelligence = [
  ["Fidélisation", "/intelligence-commerciale/fidelisation"],
  ["Documents intelligents", "/intelligence-commerciale/documents"],
  ["Recommandations", "/intelligence-commerciale/recommandations"],
] as const;

test("Intelligence requires client access on every direct route", async ({ page }) => {
  await mockSession(page, ["imports.view", "opportunities.view"]);
  await page.goto("/assistant-ia");
  await expect(page.getByRole("heading", { name: "Accès non autorisé" })).toBeVisible();
  for (const [, path] of intelligence) {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: "Accès non autorisé" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Intelligence commerciale" })).toHaveCount(0);
    await expect(page.locator("#available-tools")).toHaveCount(0);
  }
});

test("Intelligence offers only authorized shortcuts and loads no business records", async ({ page }) => {
  await mockSession(page, ["clients.view"]);
  const api: string[] = [];
  page.on("request", request => {
    const path = new URL(request.url()).pathname;
    if (path.startsWith("/api/")) api.push(path);
  });
  for (const [label, path] of intelligence) {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: label, exact: true })).toBeVisible();
    await expect(page).toHaveTitle(label + " · AICED");
    await expect(page.locator(".page-heading")).toContainText("À venir");
    const links = page.getByRole("region", { name: "Outils disponibles" }).getByRole("link");
    await expect(links).toHaveCount(1);
    await expect(links).toHaveAttribute("href", "/clients");
  }
  expect([...new Set(api)].sort()).toEqual(["/api/auth/access/", "/api/session/"]);
});

test("Commercial shortcuts preserve the pipeline and keep renewals permission-specific", async ({ page }) => {
  await mockSession(page);
  await page.goto("/opportunites?search=Alpha&status=open");
  await page.getByRole("button", { name: "Intelligence commerciale" }).click();
  const menu = page.getByRole("navigation", { name: "Modules" });
  const tools = page.getByRole("region", { name: "Outils disponibles" });
  await menu.getByRole("link", { name: "Fidélisation" }).click();
  await expect(tools.getByRole("link", { name: "Campagnes" })).toHaveAttribute("href", "/campagnes");
  await expect(tools.getByRole("link", { name: "Renouvellements" })).toHaveCount(0);
  await menu.getByRole("link", { name: "Documents intelligents" }).click();
  await expect(tools.getByRole("link", { name: "Interactions clients" })).toHaveAttribute("href", "/interactions");
  await menu.getByRole("link", { name: "Recommandations" }).click();
  await expect(menu.locator('[aria-current="page"]')).toHaveText("Recommandations");
  await tools.getByText("Pipeline des opportunités").click();
  await expect(page.locator("#pipeline-search")).toHaveValue("Alpha");
  await expect(page.getByLabel("Statut", { exact: true })).toHaveValue("open");
  await page.getByRole("button", { name: "Retour", exact: true }).click();
  await expect(page).toHaveURL(/intelligence-commerciale\/recommandations$/);
});

test("Mobile intelligence navigation closes the menu and exposes authorized renewals", async ({ page }) => {
  await mockSession(page, [...permissions, "clients.view_financial"]);
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/tableau-de-bord");
  for (const [label] of intelligence) {
    await page.getByLabel("Ouvrir la navigation").click();
    const group = page.getByRole("button", { name: "Intelligence commerciale" });
    if (await group.getAttribute("aria-expanded") === "false") await group.click();
    await page.getByRole("link", { name: label, exact: true }).click();
    await expect(page.locator(".sidebar-open")).toHaveCount(0);
    await expect(page.getByRole("heading", { name: label, exact: true })).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    if (label === "Fidélisation") {
      await expect(page.getByRole("link", { name: "Renouvellements" })).toHaveAttribute("href", "/prospects/relances?suivi=renouvellements");
    }
  }
});

test("Pipeline-only access opens the permitted view directly", async ({ page }) => {
  await mockSession(page, ["clients.view", "opportunities.view"]);
  await page.goto("/tableau-de-bord");
  const modules = page.getByRole("navigation", { name: "Modules" });
  await modules.getByRole("link", { name: "Pipeline des opportunités" }).click();
  await expect(page).toHaveURL(/opportunites$/);
  await expect(page.locator(".commercial-tabs")).toHaveCount(0);
  await expect(modules.locator('a[href^="/prospects"]')).toHaveCount(0);
});

test("Browser Back restores submitted search fields on the same route", async ({ page }) => {
  await mockSession(page);
  for (const path of ["/opportunites", "/prospects/relances"]) {
    await page.goto(path + "?search=Alpha");
    const search = page.locator("#pipeline-search, #followup-search");
    await search.fill("Bravo");
    await search.press("Enter");
    await expect(page).toHaveURL(/search=Bravo/);
    // Wait for React Router to commit the submitted filter before leaving the view.
    await expect(page.locator(".commercial-tabs [aria-current=page]")).toHaveAttribute("href", path + "?search=Bravo");
    await page.goBack();
    await expect(page).toHaveURL(/search=Alpha/);
    await expect(search).toHaveValue("Alpha");
  }
});

test("Segmentation opens the existing client filters", async ({ page }) => {
  await mockSession(page);
  await page.goto("/tableau-de-bord");
  await page.getByRole("link", { name: "Segmentation clients" }).click();
  await expect(page.locator("#segmentation")).toBeFocused();
  await expect(page.locator(".main-navigation [aria-current=page]")).toHaveText("Segmentation clients");
});
