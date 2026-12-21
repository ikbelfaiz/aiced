import {test,expect} from '@playwright/test';
import {mkdir} from 'node:fs/promises';

test('Les actions et les onglets restent identifiables au clavier et sur mobile', async ({page}) => {
  await page.goto('/reclamations');
  await page.getByLabel('Identifiant professionnel').fill('synthetic.operator.a');
  await page.getByLabel('Mot de passe',{exact:true}).fill(process.env.AICED_E2E_PASSWORD!);
  await page.getByRole('button',{name:'Connexion',exact:true}).click();
  const tabs=page.getByRole('navigation',{name:'Registres'});
  const demandes=tabs.getByRole('button',{name:'Demandes'});
  const reset=page.getByRole('button',{name:'Réinitialiser',exact:true});
  await expect(reset).toBeVisible();
  await expect(reset).toHaveCSS('border-top-style','solid');
  await expect(reset).not.toHaveCSS('border-top-color','rgba(0, 0, 0, 0)');
  await expect(reset).not.toHaveCSS('color',await page.locator('main').evaluate(el=>getComputedStyle(el).color));
  await demandes.focus();
  await page.keyboard.press('Enter');
  await expect(demandes).toHaveAttribute('aria-current','page');
  await expect(demandes).toHaveCSS('outline-style','solid');
  const active=await demandes.evaluate(el=>getComputedStyle(el).backgroundColor);
  await expect(tabs.getByRole('button',{name:'Propositions'})).not.toHaveCSS('background-color',active);
  await page.setViewportSize({width:390,height:844});
  await expect(page.getByRole('button',{name:'Nouveau dossier'})).toBeVisible();
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  for(const [path,title] of [['/clients','Panorama Clients'],['/prospects','Prospects'],['/agenda','Agenda commercial']]){
    await page.goto(path);
    await expect(page.getByRole('heading',{name:title,exact:true})).toBeVisible();
    await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  }
  await page.setViewportSize({width:1360,height:900});
  const week=page.locator('.agenda-week-scroll');
  await expect(week).toBeVisible();
  await expect.poll(()=>week.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
});

test('commercial layouts show authorized data on desktop and mobile',async({page})=>{
  await page.goto('/connexion');
  await page.getByLabel('Identifiant professionnel').fill('synthetic.operator.a');
  await page.getByLabel('Mot de passe',{exact:true}).fill(process.env.AICED_E2E_PASSWORD!);
  await page.getByRole('button',{name:'Connexion',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Tableau de bord',exact:true})).toBeVisible();
  await mkdir('../.local/ui-review/screens',{recursive:true});
  for(const [path,title,name] of [['/interactions','Historique des interactions','interactions'],['/campagnes','Mes campagnes','campagnes'],['/pilotage-crm','Pilotage CRM','pilotage']]){
    await page.setViewportSize({width:1440,height:1000});
    await page.goto(path);
    await expect(page.getByRole('heading',{name:title,exact:true})).toBeVisible();
    if(name==='interactions') await expect(page.getByRole('region',{name:'Synthèse des interactions'})).toBeVisible();
    if(name==='campagnes') await expect(page.getByRole('region',{name:'Synthèse des campagnes'})).toBeVisible();
    if(name==='pilotage') await expect(page.getByRole('region',{name:'Portefeuille CRM actuel'})).toBeVisible();
    await page.screenshot({path:`../.local/ui-review/screens/${name}-desktop.png`,fullPage:true});
    await page.setViewportSize({width:390,height:844});
    if(name==='campagnes'){
      await expect.poll(()=>page.locator('.pipeline-search-input').evaluate(el=>el.clientHeight)).toBeGreaterThanOrEqual(38);
    }
    await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
    await page.screenshot({path:`../.local/ui-review/screens/${name}-mobile.png`,fullPage:true});
  }
});
