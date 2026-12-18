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
  await page.getByRole("link", { name: "Prospects", exact: true }).click();
  await expect(page.locator(".sidebar-open")).toHaveCount(0);
  const tabs = page.getByRole("navigation", { name: "Suivi commercial" });
  await expect(tabs.getByRole("link")).toHaveCount(3);
  await tabs.getByText("Relances prospects").click();
  await expect(page).toHaveURL(/prospects\/relances$/);
  await expect(page.getByRole("navigation", { name: "Fil d’Ariane" })).toContainText("Relances prospects");
});

test("Segmentation opens the existing client filters", async ({ page }) => {
  await mockSession(page);
  await page.goto("/tableau-de-bord");
  await page.getByRole("link", { name: "Segmentation clients" }).click();
  await expect(page.locator("#segmentation")).toBeFocused();
  await expect(page.locator(".main-navigation [aria-current=page]")).toHaveText("Segmentation clients");
});
