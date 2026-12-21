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
      await expect(dialog.getByRole('button',{name:new RegExp(name)})).toBeVisible();
      await dialog.evaluate(node=>node.addEventListener('submit',()=>node.setAttribute('data-submitted','yes'),true));
      await dialog.getByLabel(/Client ou prospect/).press('Enter');
      await expect(dialog).toBeVisible();
      await expect(dialog).not.toHaveAttribute('data-submitted','yes');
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
  // Earlier runs can fill the first archive page for this fixed business date.
  const search=page.getByLabel('Rechercher dans l’agenda');
  await search.fill(name);
  await search.press('Enter');
  await expect(list.locator('article')).toHaveCount(2);
  await expect(list).toContainText(name+' internal');
  await expect(list).toContainText(name+' call');
  await expect(list).toContainText('Annulation synthétique');
  await expect(list).toContainText('Réalisé');
  await expect(list.getByText('Terminer')).toHaveCount(0);
  const archive=page.url();
  await list.locator('article').filter({hasText:name+' call'}).getByRole('link',{name:new RegExp(name)}).click();
  await expect(page).toHaveURL(/onglet=interactions&interaction=/);
  await expect(page.locator('.workspace-activities article')).toHaveCount(1);
  await expect(page.locator('.workspace-activities')).toContainText('Appel synthétique');
  await page.getByRole('button',{name:'Retour',exact:true}).click();
  await expect(page).toHaveURL(archive);
  await expect(list).toContainText('Réalisé');
});

test('Prospect scheduling keeps the link and prevents premature completion or absence',async({page})=>{
  const name='SYNTHETIQUE B12 '+Date.now();
  await page.goto('/prospects');
  await page.getByLabel('Identifiant professionnel').fill('synthetic.operator.a');
  await page.getByLabel('Mot de passe',{exact:true}).fill(process.env.AICED_E2E_PASSWORD!);
  await page.getByRole('button',{name:'Connexion',exact:true}).click();
  await expect(page.getByLabel('Rechercher un prospect')).toBeVisible();
  const csrf=(await(await page.request.get('/api/auth/csrf/')).json()).csrfToken;
  const org=(await(await page.request.get('/api/agenda/context/')).json()).organizations[0].id;
  const prospect=await page.request.post('/api/prospects/',{headers:{'X-CSRFToken':csrf},data:{
    organization_id:org,kind:'physical',first_name:'TEST',last_name:name,
    qualification:{status:'contact',next_action:'Visite',next_action_date:'2099-04-17'},
  }});
  expect(prospect.status()).toBe(201);
  const {id}=await prospect.json();
  await page.goto('/clients/'+id+'?onglet=interactions');
  await page.getByRole('button',{name:'Planifier un rendez-vous'}).click();
  const dialog=page.getByRole('dialog');
  await dialog.getByLabel('Titre').fill(name);
  await dialog.getByLabel('Type d’activité').selectOption('visit');
  await dialog.getByLabel('Date du rendez-vous').fill('2099-04-17');
  await dialog.getByText('Enregistrer',{exact:true}).click();
  const row=page.locator('.workspace-activities article').filter({hasText:name});
  await expect(row.getByRole('link')).toHaveAttribute('href','/clients/'+id);
  await expect(row.getByText('Terminer',{exact:true})).toBeDisabled();
  await expect(row.getByText('Signaler une absence')).toBeDisabled();
  await row.getByText('Modifier').click();
  await expect(dialog.locator('option[value=internal]')).toHaveCount(0);
  await dialog.getByLabel('Heure de début').fill('09:15');
  await dialog.getByText('Enregistrer',{exact:true}).click();
  await expect(row).toContainText('09:15');
  await row.getByText('Annuler le rendez-vous').click();
  await dialog.getByLabel('Motif d’annulation').fill('Fin de test');
  await dialog.getByText('Enregistrer',{exact:true}).click();
  await expect(row).toHaveCount(0);
});

test('A filtered save stays discoverable and an unlinked visit can record absence only',async({page})=>{
  const name='SYNTHETIQUE VISITE '+Date.now();
  await page.goto('/agenda?view=day&month=2020-03&day=2020-03-02&search=introuvable');
  await page.getByLabel('Identifiant professionnel').fill('synthetic.operator.a');
  await page.getByLabel('Mot de passe',{exact:true}).fill(process.env.AICED_E2E_PASSWORD!);
  await page.getByRole('button',{name:'Connexion',exact:true}).click();
  await page.getByRole('button',{name:'Nouveau rendez-vous'}).click();
  const dialog=page.getByRole('dialog');
  await dialog.getByLabel('Titre').fill(name);
  await dialog.getByLabel('Type d’activité').selectOption('internal');
  await expect(dialog.getByLabel(/Client ou prospect/)).toBeHidden();
  await dialog.getByLabel('Type d’activité').selectOption('visit');
  await dialog.getByText('Enregistrer',{exact:true}).click();
  await expect(page.getByRole('status').filter({hasText:'Rendez-vous enregistré'})).toBeVisible();
  await expect(page.getByLabel('Rechercher dans l’agenda')).toHaveValue('introuvable');
  await page.getByRole('link',{name:'Voir la journée sans filtres'}).click();
  const row=page.locator('.workspace-activities article').filter({hasText:name});
  await expect(row.getByText('Terminer',{exact:true})).toBeDisabled();
  await expect(row).toContainText('associer une fiche');
  await row.getByText('Signaler une absence').click();
  await dialog.getByLabel('Motif de l’absence').fill('Absence de test');
  await dialog.getByText('Enregistrer',{exact:true}).click();
  await expect(row).toHaveCount(0);
  await page.goBack();
  await expect(page.getByLabel('Rechercher dans l’agenda')).toHaveValue('introuvable');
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
  const slot=page.getByRole('region',{name:'Calendrier hebdomadaire'}).getByRole('button',{name:new RegExp(name)});
  await slot.click();
  await expect(page.getByRole('dialog')).toContainText('SYNTHETIQUE notes agenda');
  await page.getByRole('dialog').getByRole('button',{name:`Modifier ${name}`,exact:true}).click();
  await expect(page.getByLabel('Titre',{exact:true})).toHaveValue(name);
  await page.getByRole('dialog').getByRole('button',{name:'Annuler',exact:true}).click();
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
  // The first week excludes the 17th. Two weeks later the anchor is Monday the 15th.
  await page.getByRole('button',{name:'Semaine',exact:true}).click();
  await expect(page.getByText('Aucun rendez-vous dans cette sélection')).toBeVisible();
  for(const day of ['08','15']){
    await page.getByRole('button',{name:'Semaine suivante'}).click();
    await expect(page).toHaveURL(new RegExp('day=2030-04-'+day));
    await expect(page.locator('.agenda-week-table')).toBeVisible();
  }
  await expect(page.locator('.workspace-activities article')).toHaveCount(2);
  await page.locator('.agenda-week-header button').first().click();
  await expect(page.getByText('Aucun rendez-vous dans cette sélection')).toBeVisible();
  await page.goBack();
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

test('Weekly list spans New Year and includes appointments after the first daily page',async({page})=>{
  await page.route('**/api/agenda/?*',route=>{
    const params=new URL(route.request().url()).searchParams;
    const day=params.get('day');
    const count=day==='2030-12-31'?51:day==='2031-01-01'?1:0;
    const offset=params.get('page')==='2'?50:0;
    const results=Array.from({length:Math.min(50,count-offset)},(_,index)=>({
      id:day+'-'+(offset+index),title:'Test '+day+' '+(offset+index+1),kind:'call',
      starts_at:day+'T09:00:00Z',ends_at:day+'T09:30:00Z',can_edit:false,
    }));
    return route.fulfill({json:{month:params.get('month'),business_date:'2030-12-30',
      business_timezone:'Africa/Tunis',days:{},count,results,previous:null,
      next:count>offset+50?'?page=2':null}});
  });
  await page.goto('/agenda?month=2030-12&day=2030-12-30&view=week');
  await page.getByLabel('Identifiant professionnel').fill('synthetic.operator.a');
  await page.getByLabel('Mot de passe',{exact:true}).fill(process.env.AICED_E2E_PASSWORD!);
  await page.getByRole('button',{name:'Connexion',exact:true}).click();
  const rows=page.locator('.workspace-activities article');
  await expect(rows).toHaveCount(50);
  await page.locator('.workspace-card .pagination').first().getByText('Suivant',{exact:true}).click();
  await expect(rows).toHaveCount(2);
  await expect(rows.first()).toContainText('Test 2030-12-31 51');
  await expect(rows.last()).toContainText('Test 2031-01-01 1');
});

test('Weekly grid preserves short slots, opens grouped appointments and keeps archived details read-only',async({page})=>{
  const day='2031-04-16';
  const slots=[
    ['09:00','09:15','Accueil'],['09:15','09:30','Entretien'],
    ...['A','B','C','D'].map(letter=>['10:00','11:00','Visite '+letter]),
    ['13:00','14:00','Dossier'],
  ];
  await page.route('**/api/agenda/?*',route=>{
    const params=new URL(route.request().url()).searchParams;
    const archive=params.get('archive')==='true';
    const results=params.get('day')===day ? slots.map(([start,end,title],i)=>({
      id:String(i),title,kind:i<2?'call':'visit',can_edit:!archive,
      starts_at:day+'T'+start+':00+01:00',ends_at:day+'T'+end+':00+01:00',
      notes:'Test '+title,version:1,
      outcome:archive?{state:'cancelled',reason:'Test annulation',at:day+'T08:00:00Z'}:null,
    })) : [];
    return route.fulfill({json:{month:'2031-04',business_date:day,business_timezone:'Africa/Tunis',
      days:{[day]:slots.length},count:results.length,results,previous:null,next:null}});
  });
  await page.goto('/agenda?month=2031-04&day='+day);
  await page.getByLabel('Identifiant professionnel').fill('synthetic.operator.a');
  await page.getByLabel('Mot de passe',{exact:true}).fill(process.env.AICED_E2E_PASSWORD!);
  await page.getByRole('button',{name:'Connexion',exact:true}).click();
  const grid=page.locator('.agenda-week-scroll');
  const blocks=grid.locator('.agenda-event');
  await expect(blocks).toHaveCount(4);
  const [first,second,group,last]=await blocks.evaluateAll(elements=>elements.map(el=>{
    const {width,top,bottom,height}=el.getBoundingClientRect();
    return {width,top,bottom,height};
  }));
  expect(first.bottom).toBeLessThanOrEqual(second.top);
  expect(first.height).toBeGreaterThanOrEqual(24);
  expect(first.width).toBeGreaterThan(70);
  expect(last.width).toBeCloseTo(first.width);
  expect(group.top-first.top).toBeCloseTo(last.height);
  const grouped=grid.getByRole('button',{name:/10:00.*4 rendez-vous/});
  await grouped.focus();
  await page.keyboard.press('Enter');
  const dialog=page.getByRole('dialog');
  await expect(dialog.getByRole('article')).toHaveCount(4);
  await expect(dialog.getByRole('group',{name:/Visite D/}).getByText('Modifier')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(grouped).toBeFocused();
  await page.getByRole('button',{name:'Historique',exact:true}).click();
  await expect(page.getByRole('button',{name:'Historique',exact:true})).toHaveAttribute('aria-pressed','true');
  await grouped.click();
  await expect(dialog.getByRole('article')).toHaveCount(4);
  await expect(dialog).toContainText('Test annulation');
  await expect(dialog.getByRole('button')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await page.getByText('Voir les relances',{exact:true}).click();
  await expect(page.locator('#agenda-reminders')).toBeFocused();
  await page.getByText('Voir les rendez-vous',{exact:true}).click();
  await expect(page.locator('#agenda-appointments')).toBeFocused();
  await page.evaluate(()=>window.scrollTo(0,0));
  await page.screenshot({path:'../.local/ui-review/screens/b14-desktop.png',fullPage:true});
  for (const width of [1024,768,390,320]) {
    await page.setViewportSize({width,height:width===320?740:844});
    if(width<1000){
      await expect(grid).toBeHidden();
      await page.getByRole('button',{name:'Afficher la grille',exact:true}).click();
    }
    await expect(grid).toBeVisible();
    const scrolls=await grid.evaluate(el=>el.scrollWidth>el.clientWidth);
    await expect(page.locator('.agenda-scroll-hint')).toBeVisible({visible:scrolls});
    if(scrolls){
      const hours=grid.locator('.agenda-hours');
      const left=await hours.evaluate(el=>el.getBoundingClientRect().left);
      await grid.evaluate(el=>el.scrollLeft=el.scrollWidth);
      await expect.poll(()=>hours.evaluate(el=>el.getBoundingClientRect().left)).toBeCloseTo(left);
      await grid.evaluate(el=>el.scrollLeft=0);
    }
    await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    if(width<1000){
      await page.getByRole('button',{name:'Masquer la grille',exact:true}).click();
      await expect(grid).toBeHidden();
      await page.evaluate(()=>window.scrollTo(0,0));
      await expect(page.locator('.workspace-activities article h3').first()).toBeInViewport();
      await page.screenshot({path:'../.local/ui-review/screens/b14-'+width+'.png',fullPage:true});
    }
  }
  await page.getByRole('button',{name:'Filtres',exact:true}).click();
  await expect(page.getByLabel('Rechercher dans l’agenda')).toBeVisible();
  await expect(page.locator('.agenda-month-label input')).toBeVisible();
  await page.goto('/agenda?view=week&month=2031-04&day='+day);
  await expect(grouped).toBeVisible();
});

test('IT cannot read personal agenda',async({page})=>{
  await page.goto('/agenda');
  await page.getByLabel('Identifiant professionnel').fill('synthetic.it.a');
  await page.getByLabel('Mot de passe',{exact:true}).fill(process.env.AICED_E2E_PASSWORD!);
  await page.getByRole('button',{name:'Connexion',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Agenda non autorisé'})).toBeVisible();
  expect((await page.request.get('/api/agenda/?month=2030-04')).status()).toBe(403);
});
