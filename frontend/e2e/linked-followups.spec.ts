import { test, expect } from '@playwright/test';

test('Une tentative conserve la relance et un appel réalisé la clôture', async ({page})=>{
  await page.goto('/prospects/relances');
  await page.getByLabel('Identifiant professionnel').fill('synthetic.operator.a');
  await page.getByLabel('Mot de passe',{exact:true}).fill(process.env.AICED_E2E_PASSWORD!);
  await page.getByRole('button',{name:'Connexion',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Relances prospects'})).toBeVisible();
  const csrf=(await(await page.request.get('/api/auth/csrf/')).json()).csrfToken;
  const org=(await(await page.request.get('/api/prospects/context/')).json()).organizations[0].id;
  const name='SYNTHETIQUE B04 '+Date.now();
  const result=await page.request.post('/api/prospects/',{headers:{'X-CSRFToken':csrf},data:{
    organization_id:org,kind:'physical',first_name:'TEST',last_name:name,
    qualification:{status:'contact',next_action:name,next_action_date:'2000-01-01'},
  }});
  expect(result.status()).toBe(201);
  await page.goto('/prospects/relances?search='+encodeURIComponent(name));
  await page.getByRole('button',{name:'Planifier une relance'}).click();
  await page.getByLabel('Type de relance').selectOption('call');
  const save=async()=>{
    await page.getByRole('button',{name:'Enregistrer',exact:true}).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  };
  await save();
  const task=page.getByRole('article').filter({hasText:name});
  await expect(task).toContainText('En retard');
  const followups=page.url();
  await page.locator('section').filter({has:page.getByRole('heading',{name:new RegExp(name)})})
    .getByRole('link',{name:'Ouvrir la fiche du prospect'}).click();
  await expect(page.getByRole('heading',{name:'TEST '+name,exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Retour',exact:true}).click();
  await expect(page).toHaveURL(followups);
  await task.getByText('Sans réponse').click();
  await page.getByLabel('Motif').fill('Tentative synthétique');
  await page.getByLabel('Nouvelle échéance').fill('2099-01-01');
  await save();
  await expect(task).toContainText('Planifiée');
  await task.getByRole('button',{name:'Appel réalisé'}).click();
  await page.getByLabel('Résumé de l’appel').fill('Résumé synthétique');
  await save();
  await expect(task.getByText('Réalisée',{exact:true})).toBeVisible();
  await task.getByText('Historique (3)').click();
  await expect(task.getByText(/Tentative synthétique/)).toBeVisible();
  await expect(task).not.toContainText('Résumé synthétique');
});

test('Une opportunité perdue annule la relance associée', async ({page})=>{
  await page.goto('/clients');
  await page.getByLabel('Identifiant professionnel').fill('synthetic.operator.a');
  await page.getByLabel('Mot de passe',{exact:true}).fill(process.env.AICED_E2E_PASSWORD!);
  await page.getByRole('button',{name:'Connexion',exact:true}).click();
  await page.getByRole('button',{name:'Nouveau client',exact:true}).click();
  const name='SYNTHETIQUE B04 '+Date.now();
  await page.getByLabel('Prénom (personne physique)',{exact:true}).fill('TEST');
  await page.getByLabel('Nom (personne physique)',{exact:true}).fill(name);
  await page.getByRole('button',{name:'Enregistrer',exact:true}).click();
  await expect(page.getByRole('heading',{name:'TEST '+name,exact:true})).toBeVisible();
  const party=new URL(page.url()).pathname.split('/').pop();
  const csrf=(await(await page.request.get('/api/auth/csrf/')).json()).csrfToken;
  const headers={'X-CSRFToken':csrf};
  const api='/api/clients/'+party+'/opportunities/';
  const created=await page.request.post(api,{headers,data:{title:name,status:'open'}});
  expect(created.status()).toBe(201);
  const id=(await created.json()).id;
  await page.goto('/opportunites?search='+encodeURIComponent(name));
  const pipeline=page.url();
  await page.getByRole('button',{name:'Planifier une relance'}).click();
  await page.getByLabel('Type de relance').selectOption('opportunity');
  await page.getByLabel('Objectif',{exact:true}).fill(name);
  await page.getByLabel('Échéance',{exact:true}).fill('2099-01-01');
  await page.getByRole('button',{name:'Enregistrer',exact:true}).click();
  const task=page.getByRole('article').filter({hasText:name});
  await expect(task).toContainText('Planifiée');
  await page.locator('section').filter({has:page.getByRole('heading',{name:new RegExp(name)})})
    .getByRole('link',{name:'Ouvrir l’opportunité'}).click();
  await expect(page).toHaveURL(new RegExp('/clients/'+party+'[?]onglet=opportunities&opportunite='+id));
  await expect(page.locator('.workspace-activities')).toContainText(name);
  await page.getByRole('link',{name:'Retour au pipeline'}).click();
  await expect(page).toHaveURL(pipeline);
  await page.getByRole('link',{name:'Suivi des opportunités',exact:true}).click();
  await expect(task).toContainText('Planifiée');
  const lost=await page.request.patch(api+id+'/',{headers,data:{version:2,stage:'lost',loss_reason:'Test synthétique'}});
  expect(lost.status()).toBe(200);
  await page.reload();
  await expect(task).toContainText('Annulée');
});
