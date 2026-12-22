import { test, expect } from '@playwright/test';

test('Explicit commitments, independent reminders, final outcomes and cohort rate',async({page})=>{
  const name='SYNTHETIQUE B07 '+Date.now();
  await page.goto('/clients');
  await page.getByLabel('Identifiant professionnel').fill('synthetic.operator.a');
  await page.getByLabel('Mot de passe',{exact:true}).fill(process.env.AICED_E2E_PASSWORD!);
  await page.getByRole('button',{name:'Connexion',exact:true}).click();
  const dialog=page.getByRole('dialog');
  const save=async()=>{
    await dialog.getByRole('button',{name:'Enregistrer',exact:true}).click();
    await expect(dialog).toHaveCount(0);
  };
  await page.getByRole('button',{name:'Nouveau client',exact:true}).click();
  await dialog.getByLabel('Prénom (personne physique)',{exact:true}).fill('TEST');
  await dialog.getByLabel('Nom (personne physique)',{exact:true}).fill(name);
  await save();
  await page.getByRole('button',{name:'Renouvellements',exact:true}).click();
  const client=page.url();
  const section=page.getByRole('region',{name:'Renouvellements',exact:true});
  await expect(section).toContainText('N/A');
  for(const ref of ['A','B']){
    await section.getByText('Nouvel engagement').click();
    await dialog.getByLabel('Référence de l’engagement').fill(name+ref);
    await dialog.getByLabel('Produit').fill('Produit test');
    await dialog.getByLabel('Échéance contractuelle').fill('2025-01-15');
    await save();
  }
  const first=section.getByRole('article').filter({hasText:name+'A'});
  const second=section.getByRole('article').filter({hasText:name+'B'});
  await first.getByText('Modifier').click();
  await dialog.getByLabel('Date de relance').fill('2025-01-10');
  await save();
  await expect(first).toContainText('15/01/2025');
  await page.goto('/agenda?view=day&month=2025-01&day=2025-01-10');
  await expect(first).toContainText('10/01/2025');
  await expect(second).toHaveCount(0);
  await first.getByRole('button',{name:'Renouveler',exact:true}).click();
  await dialog.getByLabel('Date effective du renouvellement').fill('2025-02-15');
  await save();
  await expect(first).toHaveCount(0);
  await page.goto(client);
  await expect(first).toContainText('Clôturée');
  await second.getByText('Ne pas renouveler').click();
  await dialog.getByLabel('Motif du non-renouvellement').fill('Test');
  await save();
  await expect(second).toContainText('Annulée');
  await expect(section).toContainText('50 %');
  await page.goto('/prospects/relances?suivi=renouvellements');
  await section.getByLabel('Recherche',{exact:true}).fill(name);
  await section.getByLabel('Échéance du').fill('2025-01-01');
  await section.getByLabel('Au',{exact:true}).fill('2025-01-31');
  await section.getByText('Filtrer',{exact:true}).click();
  await expect(section).toContainText('50 %');
  await expect(section.getByRole('article')).toHaveCount(2);
  await section.getByRole('combobox',{name:'Suivi',exact:true}).selectOption('true');
  await section.getByText('Filtrer',{exact:true}).click();
  await expect(section).toContainText('Aucun engagement');
  await expect(section).toContainText('50 %');
  const filtered=await (await page.request.get('/api/clients/renewals/?due_only=true&search='+encodeURIComponent(name))).json();
  expect(filtered.count).toBe(0);
  expect(filtered.cohort).toMatchObject({due:2,renewed:1});
  await page.setViewportSize({width:390,height:844});
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('IT cannot open the renewal worklist',async({page})=>{
  await page.goto('/prospects/relances?suivi=renouvellements');
  await page.getByLabel('Identifiant professionnel').fill('synthetic.it.a');
  await page.getByLabel('Mot de passe',{exact:true}).fill(process.env.AICED_E2E_PASSWORD!);
  await page.getByRole('button',{name:'Connexion',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Relances non autorisées'})).toBeVisible();
  expect((await page.request.get('/api/clients/renewals/')).status()).toBe(403);
});
