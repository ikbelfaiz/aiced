import { expect, test, type Page } from '@playwright/test';

// Use the synthetic stack. All business records in these journeys are created through the UI.
test.setTimeout(90000);

async function login(page: Page, path: string) {
  await page.goto(path);
  await page.getByLabel('Identifiant professionnel').fill('synthetic.operator.a');
  await page.getByLabel('Mot de passe', { exact: true }).fill(process.env.AICED_E2E_PASSWORD!);
  await page.getByRole('button', { name: 'Connexion', exact: true }).click();
}

async function save(page: Page) {
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Enregistrer', exact: true }).click();
  await expect(dialog).toHaveCount(0);
}

async function createParty(page: Page, prospect: boolean, name: string) {
  await login(page, prospect ? '/prospects' : '/clients');
  await page.getByRole('button', { name: prospect ? 'Nouveau prospect' : 'Nouveau client', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Prénom (personne physique)', { exact: true }).fill('TEST');
  await dialog.getByLabel('Nom (personne physique)', { exact: true }).fill(name);
  if (prospect) await dialog.getByLabel('Source du contact').fill('Test synthétique');
  await save(page);
}

async function agendaFor(page: Page, day: string, search: string) {
  const query = new URLSearchParams({ view: 'day', month: day.slice(0, 7), day, search });
  await page.goto('/agenda?' + query);
  await expect(page.getByLabel('Rechercher dans l’agenda')).toHaveValue(search);
  return page.getByRole('region', { name: 'Relances de la période' });
}

test('Prospect shortcuts persist call, email and visit on the same record', async ({page})=>{
  const name='SYNTHETIQUE B17 '+Date.now();
  await createParty(page,true,name);
  await page.getByLabel('Rechercher un prospect').fill(name);
  const row=page.getByRole('row').filter({hasText:name});
  const dialog=page.getByRole('dialog');
  for(const [label,kind,summary] of [['Appel','call','Résumé de l’appel'],['E-mail','email','Résumé de l’e-mail'],['Visite','visit','Rapport de visite']]){
    await row.getByRole('link',{name:label,exact:true}).click();
    await expect(dialog.getByLabel('Type d’interaction')).toHaveValue(kind);
    await dialog.getByLabel('Objet',{exact:true}).fill(label+' '+name);
    await dialog.getByLabel(summary,{exact:true}).fill('Test synthétique');
    await dialog.getByLabel('Date et heure de l’interaction réalisée').fill('2025-01-03T10:00');
    if(kind==='visit'){
      await dialog.getByLabel('Lieu de la visite').fill('Site test');
      await dialog.getByLabel('Objectif de la visite').fill('Suivi');
      await dialog.getByLabel('Résultat de la visite').fill('Terminé');
    }
    await save(page);
    await expect(page.getByText(label+' '+name,{exact:true})).toBeVisible();
    await page.goBack();
    await expect(row).toBeVisible();
  }
  await row.getByRole('link',{name:'TEST '+name}).click();
  const id=new URL(page.url()).pathname.split('/').pop();
  const all=await page.request.get('/api/clients/'+id+'/interactions/');
  expect((await all.json()).results.map((i:{kind:string})=>i.kind).sort()).toEqual(['call','email','visit']);
});

test('Qualified prospect → visit → opportunity loss cancels only its linked objective', async ({ page }) => {
  const name = 'SYNTHETIQUE B13 P ' + Date.now();
  const project = 'Projet ' + name;
  const due = '2098-03-09';
  const dialog = page.getByRole('dialog');
  await createParty(page, true, name);
  await page.getByLabel('Rechercher un prospect').fill(name);
  const prospect = page.getByRole('row').filter({ hasText: name });
  await prospect.getByText('Qualifier', { exact: true }).click();
  await dialog.getByLabel('Contact établi').selectOption('yes');
  await dialog.getByLabel('Besoin financier ou produit recherché').fill('Besoin test');
  await dialog.getByLabel('Capacité financière estimée').fill('Estimation test');
  await dialog.getByLabel('Pouvoir de décision').fill('Décideur');
  await dialog.getByLabel('Résultat de l’évaluation').selectOption('qualified');
  await dialog.getByLabel('Prochaine action', { exact: true }).fill('Visite');
  await dialog.getByLabel('Date de la prochaine action').fill('2020-07-06');
  await save(page);
  await expect(prospect).toContainText('Qualifié');
  await prospect.getByRole('link', { name: 'TEST ' + name }).click();
  await page.getByRole('button', { name: 'Planifier un rendez-vous' }).click();
  await dialog.getByLabel('Titre').fill(name);
  await dialog.getByLabel('Type d’activité').selectOption('visit');
  await dialog.getByLabel('Date du rendez-vous').fill('2020-07-06');
  await save(page);
  await page.getByRole('article').filter({ hasText: name }).getByText('Terminer', { exact: true }).click();
  await expect(dialog.getByLabel('Objectif de la visite')).toHaveValue(name);
  await dialog.getByLabel('Rapport de visite').fill('Compte rendu de test');
  await dialog.getByLabel('Lieu de la visite').fill('Agence test');
  await dialog.getByLabel('Résultat de la visite').fill('À revoir');
  await dialog.getByLabel('Opportunités identifiées').fill(project);
  await dialog.getByLabel('Prochaine action', { exact: true }).fill('Conclusion');
  await dialog.getByLabel('Échéance de la prochaine action').fill(due);
  await save(page);

  await page.getByRole('link', { name: 'Interactions clients', exact: true }).click();
  await page.getByLabel('Rechercher par client, objet ou compte rendu').fill(name);
  await page.getByRole('button', { name: 'Rechercher', exact: true }).click();
  const history = page.getByRole('row').filter({ hasText: name });
  await expect(history).toHaveCount(1);
  await history.getByText('Voir la visite').click();
  await page.getByText('Créer une opportunité depuis la visite').click();
  await expect(dialog.getByLabel('Intitulé')).toHaveValue(project);
  await expect(dialog.locator('option[value=won]')).toHaveCount(0);
  await save(page);
  await page.getByRole('navigation', { name: 'Modules' }).getByRole('link', { name: /Pipeline/ }).click();
  await page.getByRole('navigation', { name: 'Suivi commercial' }).getByText('Pipeline des opportunités').click();
  await page.getByLabel('Rechercher par dossier, titre ou notes').fill(project);
  await page.getByRole('button', { name: 'Rechercher', exact: true }).click();
  const card = page.locator('.pipeline-card').filter({ hasText: project });
  await expect(card).toHaveCount(1);
  for (const [kind, objective] of [['opportunity', 'Conclusion'], ['other', 'Indépendante']]) {
    await card.getByText('Planifier une relance').click();
    await expect(dialog.getByLabel('Échéance', { exact: true })).toHaveValue(due);
    await dialog.getByLabel('Type de relance').selectOption(kind);
    await dialog.getByLabel('Objectif', { exact: true }).fill(objective + ' ' + name);
    await save(page);
    await expect(page).toHaveURL(/suivi=opportunites/);
    await page.getByRole('link', { name: 'Ouvrir le pipeline' }).click();
    await expect(page.locator('#pipeline-search')).toHaveValue(project);
  }
  const reminders = await agendaFor(page, due, name);
  const linked = reminders.getByRole('article').filter({ hasText: 'Conclusion ' + name });
  const other = reminders.getByRole('article').filter({ hasText: 'Indépendante ' + name });
  await expect(linked).toContainText('Planifiée');
  await expect(other).toContainText('Planifiée');
  await reminders.getByRole('link', { name: new RegExp(project) }).first().click();
  await page.getByRole('button', { name: 'Modifier ' + project, exact: true }).click();
  await dialog.getByLabel('Étape commerciale').selectOption('lost');
  await dialog.getByLabel('Motif de perte (si perdue)').fill('Fin de test');
  await save(page);
  await page.getByRole('button', { name: 'Retour', exact: true }).click();
  await expect(other).toContainText('Planifiée');
  await expect(linked).toHaveCount(0);
  await page.getByRole('button', { name: 'Historique', exact: true }).click();
  await expect(linked).toContainText('Annulée');
  await expect(other).toHaveCount(0);
  await linked.locator('summary').click();
  await expect(linked.getByText(/Opportunité perdue/)).toBeVisible();
});

test('Client → complaint and renewal on the same date → separate closures and archive', async ({ page }) => {
  const name = 'SYNTHETIQUE B13 C ' + Date.now();
  const subject = 'Réclamation ' + name;
  const dialog = page.getByRole('dialog');
  await createParty(page, false, name);
  await page.getByText('Dossiers du service client').click();
  await page.getByRole('button', { name: 'Nouveau dossier' }).click();
  const day = await dialog.getByLabel('Date de réception').inputValue();
  await dialog.getByLabel('Canal').fill('Test');
  await dialog.getByLabel('Type de réclamation').selectOption('other');
  await dialog.getByLabel('Objet', { exact: true }).fill(subject);
  await dialog.getByLabel('Description').fill('Test de clôture indépendante');
  await dialog.getByLabel('Date de relance').fill(day);
  await save(page);
  const complaint = page.getByRole('article').filter({ hasText: subject });
  await expect(complaint).toContainText('TEST ' + name);
  await page.getByText('Retour à la fiche').click();
  await page.getByRole('button', { name: 'Renouvellements', exact: true }).click();
  await page.getByText('Nouvel engagement').click();
  await dialog.getByLabel('Référence de l’engagement').fill(name);
  await dialog.getByLabel('Produit').fill('Produit test');
  await dialog.getByLabel('Échéance contractuelle').fill(day);
  await save(page);

  const reminders = await agendaFor(page, day, name);
  const renewal = reminders.getByRole('article').filter({ hasText: name });
  const caseLink = reminders.getByRole('link', { name: subject, exact: true });
  await expect(renewal).toContainText('Produit test');
  await caseLink.click();
  await complaint.getByText('Mettre à jour').click();
  await dialog.getByLabel('Statut').selectOption('resolved');
  await dialog.getByLabel('Réponse corrective ou motif de refus').fill('Résolution de test');
  await dialog.getByLabel('Date de réponse à la clôture').fill(day);
  await save(page);
  await expect(complaint).toContainText('Clôturée');
  await complaint.getByText('Saisir l’avis client').click();
  await dialog.getByLabel('Avis reçu').selectOption('satisfied');
  await save(page);
  await expect(complaint).toContainText('Avis client · Satisfait');
  await page.getByRole('button', { name: 'Retour', exact: true }).click();
  await expect(reminders.getByRole('region', { name: 'Service client' })).toContainText('Aucun dossier');
  await expect(caseLink).toHaveCount(0);
  await renewal.getByRole('button', { name: 'Renouveler', exact: true }).click();
  await dialog.getByLabel('Date effective du renouvellement').fill(day);
  await save(page);
  await expect(renewal).toHaveCount(0);
  await page.getByRole('button', { name: 'Historique', exact: true }).click();
  await expect(caseLink).toHaveCount(1);
  await expect(renewal).toContainText('Clôturée');
  await caseLink.click();
  await expect(complaint).toContainText('Avis client · Satisfait');
  await expect(complaint.getByText('Saisir l’avis client')).toHaveCount(0);
});

test('Mobile loyalty → campaign → action → guarded closure and private history', async ({ page, browser, baseURL }) => {
  const name = 'SYNTHETIQUE B13 M ' + Date.now();
  const dialog = page.getByRole('dialog');
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page, '/tableau-de-bord');
  await page.getByLabel('Ouvrir la navigation').click();
  await page.getByRole('button', { name: 'Intelligence commerciale' }).click();
  await page.getByRole('link', { name: 'Fidélisation' }).click();
  await page.getByRole('region', { name: 'Outils disponibles' }).getByRole('link', { name: 'Campagnes' }).click();
  await expect(page.getByText(/Aucun envoi automatique/)).toBeVisible();
  await page.getByLabel('Rechercher', { exact: true }).fill(name);
  await page.getByRole('button', { name: 'Rechercher', exact: true }).click();
  await expect(page.getByText('Aucun résultat dans cette sélection')).toBeVisible();
  await page.getByText('Nouvelle campagne', { exact: true }).click();
  await dialog.getByLabel('Nom de la campagne').fill(name);
  await dialog.getByLabel('Catégorie').fill('Fidélisation');
  await dialog.getByLabel('Objectif').fill('Test de suivi');
  await dialog.getByLabel('Début prévu').fill('2026-01-01');
  await dialog.getByLabel('Fin prévue').fill('2026-12-31');
  await save(page);
  const card = page.getByRole('article').filter({ hasText: name });
  await card.getByText('Ajouter une action').click();
  await dialog.getByLabel('Nom de l’action').fill('Appel ' + name);
  await dialog.getByLabel('Objectif').fill('Action de test');
  await save(page);
  await card.getByText('Démarrer').click();
  await save(page);
  await card.getByText('Terminer', { exact: true }).click();
  await dialog.getByText('Enregistrer', { exact: true }).click();
  await expect(dialog.getByRole('alert')).toContainText('actions ouvertes');
  await dialog.getByRole('button', { name: 'Annuler', exact: true }).click();
  await expect(card).toContainText('1 ouverte');
  const filtered = page.url();
  await card.getByText('Voir les actions').click();
  await expect(page).toHaveURL(/actions\?campagne=/);
  const actions = page.url();
  await card.getByText('Démarrer').click();
  await save(page);
  await card.getByText('Terminer', { exact: true }).click();
  await dialog.getByLabel('Bilan').fill('Suivi terminé');
  await save(page);
  await expect(card.locator('.campaign-status')).toHaveText('Terminée');
  await page.getByRole('button', { name: 'Retour', exact: true }).click();
  await expect(page).toHaveURL(filtered);
  await expect(card).toContainText('1 terminée');
  await card.getByText('Terminer', { exact: true }).click();
  await save(page);
  await page.reload();
  await expect(card.locator('.campaign-status')).toHaveText('Terminée');
  await card.getByText('Voir les actions').click();
  await expect(page).toHaveURL(actions);
  await expect(page.getByRole('button', { name: 'Nouvelle action' })).toBeDisabled();
  await card.locator('summary').click();
  await expect(card.getByText(/Suivi terminé/)).toBeVisible();

  const restricted = await browser.newContext({ baseURL });
  try {
    const it = await restricted.newPage();
    await it.goto(actions);
    await it.getByLabel('Identifiant professionnel').fill('synthetic.it.a');
    await it.getByLabel('Mot de passe', { exact: true }).fill(process.env.AICED_E2E_PASSWORD!);
    await it.getByRole('button', { name: 'Connexion', exact: true }).click();
    await expect(it.getByText('Actions non autorisées')).toBeVisible();
    await expect(it.getByText(name, { exact: false })).toHaveCount(0);
    const id = new URL(actions).searchParams.get('campagne');
    const result = await it.request.get('/api/campaigns/' + id + '/');
    expect(result.status()).toBe(403);
    expect(await result.text()).not.toContain(name);
  } finally {
    await restricted.close();
  }
});
