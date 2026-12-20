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
