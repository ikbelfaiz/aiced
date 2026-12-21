import { test,expect } from '@playwright/test';
test.use({timezoneId:'America/Los_Angeles'});

test('Daily agenda links a call, preserves reminders and archives cancellations',async({page})=>{
  const name='SYNTHETIQUE B05 '+Date.now();
  const date='2020-01-02';
  await page.goto('/agenda?month=2020-01&day='+date);
  await page.getByLabel('Identifiant professionnel').fill('synthetic.operator.a');
  await page.getByLabel('Mot de passe',{exact:true}).fill(process.env.AICED_E2E_PASSWORD!);
  await page.getByRole('button',{name:'Connexion',exact:true}).click();
  await page.getByRole('button',{name:'Jour',exact:true}).click();
  const csrf=(await(await page.request.get('/api/auth/csrf/')).json()).csrfToken;
  const headers={'X-CSRFToken':csrf};
  const organization_id=(await(await page.request.get('/api/agenda/context/')).json()).organizations[0].id;
  const prospect=await page.request.post('/api/prospects/',{headers,data:{organization_id,kind:'physical',
    first_name:'TEST',last_name:name,qualification:{status:'contact',next_action:'Test',next_action_date:date}}});
  expect(prospect.status()).toBe(201);
  const {id,version}=await prospect.json();
  const task=await page.request.patch('/api/prospects/'+id+'/',{headers,data:{version,
    followup:{action:'create',kind:'other',due:date,objective:name+' suivi'}}});
  expect(task.status()).toBe(200);
  await page.reload();
  await expect(page.getByRole('region',{name:'Relances de la période'})).toContainText(name+' suivi');
  const dialog=page.getByRole('dialog');
  const save=async()=>{
    await dialog.getByRole('button',{name:'Enregistrer'}).click();
    await expect(dialog).toHaveCount(0);
  };
  for(const kind of ['call','internal']){
    await page.getByRole('button',{name:'Nouveau rendez-vous'}).click();
    await dialog.getByLabel('Titre').fill(name+' '+kind);
    await dialog.getByLabel('Type d’activité').selectOption(kind);
    if(kind==='call'){
      await dialog.getByLabel(/Client ou prospect/).fill(name);
      await dialog.getByRole('button',{name:new RegExp(name)}).click();
    }
    await save();
  }
  const list=page.locator('.workspace-activities');
  await list.locator('article').filter({hasText:name+' call'}).getByText('Terminer').click();
  await dialog.getByLabel('Résumé de l’appel').fill('Appel synthétique');
  await save();
  await list.locator('article').filter({hasText:name+' internal'}).getByText('Annuler le rendez-vous').click();
  await dialog.getByLabel('Motif d’annulation').fill('Annulation synthétique');
  await save();
  await expect(page.getByRole('region',{name:'Relances de la période'})).toContainText(name+' suivi');
  await page.getByRole('button',{name:'Historique',exact:true}).click();
  await expect(list).toContainText('Annulation synthétique');
  await expect(list).toContainText('Réalisé');
  await expect(list.getByText('Terminer')).toHaveCount(0);
});

test('Current weekly agenda is visible',async({page})=>{
  await page.goto('/agenda');
  await page.getByLabel('Identifiant professionnel').fill('synthetic.operator.a');
  await page.getByLabel('Mot de passe',{exact:true}).fill(process.env.AICED_E2E_PASSWORD!);
  await page.getByRole('button',{name:'Connexion',exact:true}).click();
  await expect(page.getByRole('region',{name:'Calendrier hebdomadaire'}).locator('.agenda-week-table')).toBeVisible();
  await page.screenshot({path:'../.local/ui-review/screens/agenda-current-desktop.png',fullPage:true});
});

test('Weekly agenda navigates and fits desktop and mobile',async({page})=>{
  await page.goto('/agenda?month=2030-04&day=2030-04-17');
  await page.getByLabel('Identifiant professionnel').fill('synthetic.operator.a');
  await page.getByLabel('Mot de passe',{exact:true}).fill(process.env.AICED_E2E_PASSWORD!);
  await page.getByRole('button',{name:'Connexion',exact:true}).click();
  const calendar=page.getByRole('region',{name:'Calendrier hebdomadaire'});
  await expect(calendar.locator('.agenda-week-table')).toBeVisible();
  await page.screenshot({path:'../.local/ui-review/screens/agenda-week-desktop.png',fullPage:true});
  await page.getByRole('button',{name:'Semaine suivante'}).click();
  await expect.poll(()=>new URL(page.url()).searchParams.get('day')).toBe('2030-04-24');
  await expect(calendar.locator('.agenda-week-header')).toContainText('24');
  await page.setViewportSize({width:390,height:844});
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.screenshot({path:'../.local/ui-review/screens/agenda-week-mobile.png',fullPage:true});
});

test('Personal agenda creates, validates, edits and displays Tunis calendar times',async({page})=>{
  const name=`SYNTHETIQUE AGENDA ${Date.now()}`;
  await page.goto(`/agenda?month=2030-04&search=${encodeURIComponent(name)}`);
  await page.getByLabel('Identifiant professionnel').fill('synthetic.operator.a');
  await page.getByLabel('Mot de passe',{exact:true}).fill(process.env.AICED_E2E_PASSWORD!);
  await page.getByRole('button',{name:'Connexion',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Agenda commercial',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Mois',exact:true}).click();
  await page.getByRole('button',{name:'Nouveau rendez-vous',exact:true}).click();
  await page.getByLabel('Titre',{exact:true}).fill(name);
  await page.getByLabel('Date du rendez-vous',{exact:true}).fill('2030-04-17');
  await page.getByLabel('Heure de début',{exact:true}).fill('10:00');
  await page.getByLabel('Heure de fin',{exact:true}).fill('10:00');
  await page.getByRole('button',{name:'Enregistrer',exact:true}).click();
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText('La fin doit suivre le début');
  await page.getByLabel('Heure de fin',{exact:true}).fill('11:00');
  await page.getByLabel('Notes personnelles').fill('SYNTHETIQUE notes agenda');
  await page.getByRole('button',{name:'Enregistrer',exact:true}).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('button',{name:'2030-04-17 : 1 rendez-vous',exact:true}).click();
  await page.getByRole('button',{name:'Semaine',exact:true}).click();
  await expect(page.getByRole('region',{name:'Calendrier hebdomadaire'}).getByRole('button',{name:`Modifier ${name}`})).toBeVisible();
  await page.getByRole('button',{name:'Mois',exact:true}).click();
  await expect(page.getByRole('button',{name:'2030-04-17 : 1 rendez-vous',exact:true})).toBeVisible();
  await page.getByRole('button',{name:`Modifier ${name}`,exact:true}).click();
  await page.getByLabel('Heure de début',{exact:true}).fill('10:30');
  await page.getByLabel('Heure de fin',{exact:true}).fill('11:30');
  await page.getByRole('button',{name:'Enregistrer',exact:true}).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const context=await(await page.request.get('/api/agenda/context/')).json();
  const csrf=(await(await page.request.get('/api/auth/csrf/')).json()).csrfToken;
  expect((await page.request.post('/api/agenda/',{headers:{'X-CSRFToken':csrf},data:{organization_id:context.organizations[0].id,title:name+' overlap',kind:'call',date:'2030-04-17',start_time:'11:00',end_time:'12:00'}})).status()).toBe(201);
  await page.reload();
  await page.getByRole('button',{name:'Mois',exact:true}).click();
  await page.getByRole('button',{name:'2030-04-17 : 2 rendez-vous',exact:true}).click();
  await expect(page.locator('.workspace-activities article')).toHaveCount(2);
  await expect(page.locator('.workspace-activities').first()).toContainText('10:30–11:30');
  await expect(page.getByRole('button',{name:'Annuler le rendez-vous'})).toHaveCount(2);
  await page.setViewportSize({width:390,height:844});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.screenshot({path:'../.local/ui-review/screens/agenda-mobile.png',fullPage:true});
  await page.getByRole('button',{name:'Tout le mois',exact:true}).click();
  await expect(page.locator('.workspace-activities article')).toHaveCount(2);
});

test('Agenda error hides cached calendar and appointments and recovers',async({page})=>{
  await page.goto('/agenda?month=2030-04');
  await page.getByLabel('Identifiant professionnel').fill('synthetic.operator.a');
  await page.getByLabel('Mot de passe',{exact:true}).fill(process.env.AICED_E2E_PASSWORD!);
  await page.getByRole('button',{name:'Connexion',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Agenda commercial',exact:true})).toBeVisible();
  await page.getByRole('link',{name:'Panorama Clients',exact:true}).click();
  await page.route('**/api/agenda/**',route=>route.fulfill({status:403,contentType:'application/json',body:'{}'}));
  await page.getByRole('link',{name:'Agenda',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Agenda inaccessible'})).toBeVisible();
  await expect(page.locator('.agenda-calendar')).toHaveCount(0);
  await expect(page.locator('.workspace-activities article')).toHaveCount(0);
  await page.unroute('**/api/agenda/**');
  await page.getByRole('button',{name:'Réessayer',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Agenda commercial',exact:true})).toBeVisible();
});

test('IT cannot read personal agenda',async({page})=>{
  await page.goto('/agenda');
  await page.getByLabel('Identifiant professionnel').fill('synthetic.it.a');
  await page.getByLabel('Mot de passe',{exact:true}).fill(process.env.AICED_E2E_PASSWORD!);
  await page.getByRole('button',{name:'Connexion',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Agenda non autorisé'})).toBeVisible();
  expect((await page.request.get('/api/agenda/?month=2030-04')).status()).toBe(403);
});
