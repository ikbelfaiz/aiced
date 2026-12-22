import { test, expect } from '@playwright/test';

test('Service client, retour client et réclamation liée',async({page})=>{
  const name='SYNTHETIQUE B09 '+Date.now();
  await page.goto('/reclamations');
  await page.getByLabel('Identifiant professionnel').fill('synthetic.operator.a');
  await page.getByLabel('Mot de passe',{exact:true}).fill(process.env.AICED_E2E_PASSWORD!);
  await page.getByRole('button',{name:'Connexion',exact:true}).click();
  const dialog=page.getByRole('dialog');
  const save=async()=>{
    await dialog.getByRole('button',{name:'Enregistrer',exact:true}).click();
    await expect(dialog).toHaveCount(0);
  };
  await page.getByRole('button',{name:'Demandes',exact:true}).click();
  await page.getByRole('button',{name:'Nouveau dossier'}).click();
  for(const [field,value] of Object.entries({Canal:'Test',Catégorie:'Test',Objet:name,Description:'Test'})){
    await dialog.getByLabel(field,{exact:true}).fill(value);
  }
  const day=await dialog.getByLabel('Date de réception').inputValue();
  await dialog.getByLabel('Date de relance').fill(day);
  await save();
  // Requests with the same follow-up date can span several pages.
  await page.getByLabel('Recherche',{exact:true}).fill(name);
  await page.getByRole('button',{name:'Filtrer',exact:true}).click();
  const row=page.getByRole('article').filter({hasText:name});
  await row.getByText('Saisir l’avis client').click();
  await dialog.getByLabel('Avis reçu').selectOption('neutral');
  await save();
  await expect(row).toContainText('Neutre');
  await row.getByText('Créer une réclamation liée').click();
  await dialog.getByLabel('Motif d’insatisfaction').fill('Test');
  await save();
  await row.getByRole('link',{name:/Réclamation liée/}).click();
  await expect(row).toContainText('Non renseigné');
  await row.getByText('Mettre à jour').click();
  await dialog.getByLabel('Statut').selectOption('resolved');
  await dialog.getByLabel('Réponse corrective ou motif de refus').fill('Test');
  await dialog.getByLabel('Date de réponse à la clôture').fill(day);
  await save();
  await expect(row).toContainText('Clôturée');
  const query = new URL(page.url()).searchParams;
  const cases = await (await page.request.get('/api/clients/cases/?kind=complaint&search='+
    encodeURIComponent(query.get('search')!))).json();
  expect(cases.by_alert).toEqual({closed:1});
  await page.getByRole('group',{name:'Alertes de suivi'}).getByRole('button',{name:'Clôturée (1)'}).click();
  await expect(page).toHaveURL(/alert=closed/);
  await expect(row).toBeVisible();
  await row.getByRole('link',{name:/Demande initiale/}).click();
  await expect(row).toContainText('Neutre');
});
