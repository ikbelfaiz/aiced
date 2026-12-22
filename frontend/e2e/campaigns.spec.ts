import { test,expect } from '@playwright/test';
test.use({timezoneId:'America/Los_Angeles'});

test('Linked actions respect the campaign lifecycle and preserve history',async({page})=>{
  await login(page);
  const name='SYNTHETIQUE B08 '+Date.now();
  const org=(await(await page.request.get('/api/campaigns/context/')).json()).organizations[0].id;
  const csrf=(await(await page.request.get('/api/auth/csrf/')).json()).csrfToken;
  const headers={'X-CSRFToken':csrf};
  const response=await page.request.post('/api/campaigns/',{headers,data:{organization_id:org,name,
    category:'Acquisition',objective:'Test',planned_start:'2026-01-01',planned_end:'2026-12-31'}});
  expect(response.status()).toBe(201);
  const plan=await response.json();
  const url='/campagnes?search='+encodeURIComponent(name);
  await page.goto(url);
  const dialog=page.getByRole('dialog');
  const save=async()=>{
    await dialog.getByRole('button',{name:'Enregistrer',exact:true}).click();
    await expect(dialog).toHaveCount(0);
  };
  await page.getByText('Ajouter une action').click();
  await dialog.getByLabel('Nom de l’action').fill(name+' appel');
  await dialog.getByLabel('Objectif').fill('Test appel');
  await save();
  await expect(page.getByText(/1 ouverte/)).toBeVisible();
  await page.getByText('Démarrer',{exact:true}).click();
  await save();
  const endpoint='/api/campaigns/'+plan.id+'/';
  expect((await page.request.patch(endpoint,{headers,data:{version:2,transition:'complete'}})).status()).toBe(400);
  await page.getByText('Voir les actions').click();
  await page.getByText('Démarrer',{exact:true}).click();
  await save();
  const tracking=process.env.AICED_E2E_MILESTONES;
  if(tracking==='1'){
    for(const title of ['Enregistrer le contact','Enregistrer la réponse']){
      await page.getByRole('button',{name:title}).click();
      await save();
    }
    await expect(page.getByText('Réponse enregistrée',{exact:true})).toBeVisible();
  } else if(tracking==='0'){
    await expect(page.getByRole('button',{name:'Enregistrer le contact'})).toHaveCount(0);
    const tasks=await (await page.request.get('/api/campaigns/?kind=action&parent_id='+plan.id)).json();
    const row=tasks.results[0];
    expect(row.can_track).toBe(false);
    expect((await page.request.patch('/api/campaigns/'+row.id+'/',{headers,
      data:{version:row.version,milestone:'contact'}})).status()).toBe(403);
  }
  await page.getByText('Terminer',{exact:true}).click();
  await dialog.getByLabel('Bilan').fill('Tâche terminée');
  await save();
  await page.getByText(tracking==='1'?'Historique (5)':'Historique (3)').click();
  await expect(page.getByText(/Tâche terminée/)).toBeVisible();
  await page.goto(url);
  await expect(page.getByText(/1 terminée/)).toBeVisible();
  await page.getByText('Terminer',{exact:true}).click();
  await save();
  await expect(page.locator('.campaign-status')).toHaveText('Terminée');
  expect((await page.request.patch(endpoint,{headers,data:{version:3,name:'Test'}})).status()).toBe(400);
  await page.getByRole('link',{name:'Actions',exact:true}).click();
  await page.getByText('Nouvelle action',{exact:true}).click();
  await dialog.getByLabel('Nom de l’action').fill(name+' visite');
  await dialog.getByLabel('Type d’action').selectOption('visit');
  await dialog.getByLabel('Objectif').fill('Test visite');
  await dialog.getByLabel('Début prévu').fill('2026-01-01');
  await dialog.getByLabel('Échéance').fill('2026-01-02');
  await save();
  const task=page.locator('.campaign-draft').filter({hasText:name+' visite'});
  await task.getByText('Annuler',{exact:true}).click();
  await dialog.getByLabel('Motif d’annulation').fill('Test');
  await save();
  await expect(task).toContainText('Annulée');
});

async function login(page:any,user='synthetic.operator.a'){
  await page.goto('/clients');
  await page.getByLabel('Identifiant professionnel').fill(user);
  await page.getByLabel('Mot de passe',{exact:true}).fill(process.env.AICED_E2E_PASSWORD!);
  await page.getByRole('button',{name:'Connexion',exact:true}).click();
  await expect(page.getByRole('heading',{name:user==='synthetic.it.a'?'Accès non autorisé':'Panorama Clients',exact:true})).toBeVisible();
}

test('Personal campaign creates, validates, persists, edits and rejects a stale version',async({page})=>{
  await login(page);
  const name=`SYNTHETIQUE CAMPAGNE ${Date.now()}`;
  await page.goto('/campagnes?search='+encodeURIComponent(name));
  await expect(page.getByRole('heading',{name:'Mes campagnes',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Nouvelle campagne',exact:true}).click();
  await page.getByLabel('Nom de la campagne',{exact:true}).fill(name);
  await page.getByLabel('Catégorie',{exact:true}).fill('Acquisition');
  await page.getByLabel('Objectif',{exact:true}).fill('Test');
  await page.getByLabel('Description',{exact:true}).fill('SYNTHETIQUE : préparation privée');
  await page.getByLabel('Début prévu',{exact:true}).fill('2031-06-30');
  await page.getByLabel('Fin prévue',{exact:true}).fill('2031-06-29');
  await page.getByLabel('Notes de ciblage (sans destinataires)').fill('SYNTHETIQUE : profession à discuter ; aucune cible sélectionnée');
  await page.getByRole('button',{name:'Enregistrer',exact:true}).click();
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText('La fin doit être postérieure');
  await page.getByLabel('Fin prévue',{exact:true}).fill('2031-07-01');
  await page.getByRole('button',{name:'Enregistrer',exact:true}).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('.campaign-draft')).toHaveCount(1);
  await expect(page.locator('.campaign-draft')).toContainText('30/06/2031');
  await expect(page.locator('.campaign-status')).toHaveText('Planifiée');
  await expect(page.getByText(/Aucun envoi automatique/)).toBeVisible();
  await page.reload();
  await page.getByRole('button',{name:`Modifier ${name}`,exact:true}).click();
  await page.getByLabel('Description',{exact:true}).fill('SYNTHETIQUE : édition persistée');
  await page.getByRole('button',{name:'Enregistrer',exact:true}).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('.campaign-draft')).toContainText('édition persistée');
  await page.getByRole('button',{name:`Modifier ${name}`,exact:true}).click();
  const item=(await(await page.request.get('/api/campaigns/?search='+encodeURIComponent(name))).json()).results[0];
  const csrf=(await(await page.request.get('/api/auth/csrf/')).json()).csrfToken;
  expect((await page.request.patch(`/api/campaigns/${item.id}/`,{headers:{'X-CSRFToken':csrf},data:{version:item.version,description:'SYNTHETIQUE : mise à jour concurrente'}})).status()).toBe(200);
  await page.getByLabel('Description',{exact:true}).fill('MUST NOT OVERWRITE');
  await page.getByRole('button',{name:'Enregistrer',exact:true}).click();
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText('Version obsolète');
  await page.getByRole('dialog').getByRole('button',{name:'Annuler',exact:true}).click();
  await page.reload();
  await expect(page.locator('.campaign-draft')).toContainText('mise à jour concurrente');
  for(let i=0;i<8;i++)expect((await page.request.post('/api/campaigns/',{headers:{'X-CSRFToken':csrf},data:{organization_id:item.organization_id,name:`${name} ${i}`}})).status()).toBe(201);
  await page.reload();
  await expect(page.locator('.pagination')).toContainText('9 campagne(s) · page 1');
  await page.getByRole('button',{name:'Suivant',exact:true}).click();
  await expect(page.locator('.campaign-draft')).toHaveCount(1);
  await page.setViewportSize({width:390,height:844});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.screenshot({path:'../.local/ui-review/screens/campaigns-mobile.png',fullPage:true});
});

test('Campaign page hides cached campaigns on denial and recovers',async({page})=>{
  await login(page);
  const org=(await(await page.request.get('/api/campaigns/context/')).json()).organizations[0].id;
  const csrf=(await(await page.request.get('/api/auth/csrf/')).json()).csrfToken;
  expect((await page.request.post('/api/campaigns/',{headers:{'X-CSRFToken':csrf},data:{organization_id:org,name:'SYNTHETIQUE cache'}})).status()).toBe(201);
  await page.getByRole('link',{name:'Campagnes',exact:true}).click();
  await expect(page.locator('.campaign-draft').first()).toBeVisible();
  await page.getByRole('link',{name:'Panorama Clients',exact:true}).click();
  await page.route('**/api/campaigns/**',route=>route.fulfill({status:403,contentType:'application/json',body:'{}'}));
  await page.getByRole('link',{name:'Campagnes',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Campagnes inaccessibles'})).toBeVisible();
  await expect(page.locator('.campaign-draft')).toHaveCount(0);
  await page.unroute('**/api/campaigns/**');await page.getByRole('button',{name:'Réessayer',exact:true}).click();
  await expect(page.locator('.campaign-draft').first()).toBeVisible();
});

test('IT cannot discover campaign names, counts or create campaigns',async({page})=>{
  await page.goto('/campagnes');
  await page.getByLabel('Identifiant professionnel').fill('synthetic.it.a');
  await page.getByLabel('Mot de passe',{exact:true}).fill(process.env.AICED_E2E_PASSWORD!);
  await page.getByRole('button',{name:'Connexion',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Campagnes non autorisées'})).toBeVisible();
  expect((await page.request.get('/api/campaigns/')).status()).toBe(403);
  expect((await page.request.get('/api/campaigns/context/')).status()).toBe(403);
});
