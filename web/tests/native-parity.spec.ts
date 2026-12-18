import {test,expect} from '@playwright/test';

const api='https://lmlwekcytivszlszmfvy.supabase.co';
const userId='00000000-0000-4000-8000-000000000001';
const projectOne='00000000-0000-4000-8000-000000000002';
const projectTwo='00000000-0000-4000-8000-000000000003';
const session={
 access_token:'header.payload.signature',refresh_token:'test-refresh-token',
 token_type:'bearer',expires_in:3600,expires_at:Math.floor(Date.now()/1000)+3600,
 user:{id:userId,aud:'authenticated',role:'authenticated',email:'fixture@example.org',app_metadata:{provider:'email',providers:['email']},user_metadata:{},created_at:'2026-11-01T10:00:00Z'},
};
const projects=[
 {id:projectOne,title:'Documentaire sur l’espace',type:'custom',created_at:'2026-11-21T08:00:00Z',updated_at:'2026-11-22T09:00:00Z'},
 {id:projectTwo,title:'Cinéma et technologie',type:'custom',created_at:'2026-11-20T08:00:00Z',updated_at:'2026-11-21T09:00:00Z'},
];
const renders=[
 {id:'00000000-0000-4000-8000-000000000004',project_id:projectOne,film_version:1,status:'done',progress:100,output_path:userId+'/film.mp4',error:null,warnings:[],created_at:'2026-11-22T09:00:00Z'},
];
const assets=[
 {id:'00000000-0000-4000-8000-000000000005',project_id:projectOne,kind:'video',source:'search',storage_path:null,license:'Pixabay Content License',provenance:{title:'City at night',preview_url:'https://mock-assets.test/city.svg',author:'Example Contributor',url:'https://pixabay.com'},analysis:null},
 {id:'00000000-0000-4000-8000-000000000006',project_id:projectOne,kind:'image',source:'search',storage_path:null,license:'Pixabay Content License',provenance:{title:'Robot and technology',preview_url:'https://mock-assets.test/robot.svg',author:'Example Contributor',url:'https://pixabay.com'},analysis:null},
];
test.beforeEach(async({page})=>{
 await page.addInitScript(({storageKey,storedSession})=>{
  localStorage.setItem(storageKey,JSON.stringify(storedSession));
 },{storageKey:'sb-lmlwekcytivszlszmfvy-auth-token',storedSession:session});
 await page.route('https://mock-assets.test/**',async route=>{
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="#372447"/><circle cx="200" cy="150" r="90" fill="#8154B9"/></svg>';
  await route.fulfill({contentType:'image/svg+xml',body:svg,status:200});
 });
 await page.route(api+'/**',async route=>{
  const path=new URL(route.request().url()).pathname;
  if(path.endsWith('/auth/v1/user')){
   await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(session.user)});return;
  }
  const rows=path.endsWith('/projects')?projects:
   path.endsWith('/render_jobs')?renders:
   path.endsWith('/media_assets')?assets:
   path.endsWith('/conversations')?[]:
   path.endsWith('/production_missions')?null:
   path.endsWith('/films')?null:[];
  await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(rows),headers:{'content-range':'0-2/2'}});
 });
 await page.goto('/');
 await expect(page.locator('.shell')).toBeVisible({timeout:12000});
});

test('Android-style project list, real-status filters and full-width bottom navigation',async({page})=>{
 await page.getByRole('navigation',{name:'Navigation mobile'}).getByRole('button',{name:'Projets'}).click();
 await expect(page.getByRole('heading',{name:'Mes projets'})).toBeVisible();
 await expect(page.locator('.android-project-item')).toHaveCount(2);
 await expect(page.locator('.project-grid')).toHaveCount(0);
 await page.getByRole('button',{name:'Terminés'}).click();
 await expect(page.locator('.android-project-item')).toHaveCount(1);
 await page.getByRole('button',{name:'En cours'}).click();
 await expect(page.locator('.android-project-item')).toHaveCount(0);
 await page.getByRole('button',{name:'Tous',exact:true}).click();
 const nav=await page.locator('.mobile-nav').boundingBox();
 if(!nav)throw Error('Mobile tabs missing');
 expect(nav.width).toBeGreaterThan(350);
 expect(nav.y+nav.height).toBeGreaterThan(750);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(361);
 await page.screenshot({path:'test-results/projects-native-layout.png'});
});

test('Android media: finished videos as rows, actual assets in two-column thumbnail grid',async({page})=>{
 await page.getByRole('navigation',{name:'Navigation mobile'}).getByRole('button',{name:'Médias'}).click();
 await expect(page.getByRole('heading',{name:'Médias'})).toBeVisible();
 await expect(page.locator('.media-row')).toHaveCount(1);
 await expect(page.getByText('RESSOURCES')).toBeVisible();
 const cards=page.locator('.native-asset-card');
 await expect(cards).toHaveCount(2);
 await expect(page.locator('.native-asset-card img')).toHaveCount(2);
 const first=await cards.nth(0).boundingBox(),second=await cards.nth(1).boundingBox();
 if(!first||!second)throw Error('Media thumbnails not measurable');
 expect(Math.abs(first.y-second.y)).toBeLessThan(6);
 expect(first.width).toBeGreaterThan(125);
 expect(first.width).toBeLessThan(180);
 await cards.first().click();
 await expect(page.getByRole('dialog',{name:'Détails du média'})).toBeVisible();
 await expect(page.getByRole('dialog',{name:'Détails du média'}).getByText('Licence : Pixabay Content License',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Fermer'}).click();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(361);
 await page.screenshot({path:'test-results/media-native-layout.png'});
});

test('Studio remains intentionally empty, with Android brand mark and full-width composer',async({page})=>{
 await expect(page.getByRole('heading',{name:'Tout commence par une idée'})).toHaveCount(0);
 const logo=page.locator('.android-header .brand-icon img');
 await expect(logo).toBeVisible();
 await expect(logo).toHaveAttribute('src',/galingtosh-icon\.jpg/);
 await expect.poll(()=>logo.evaluate((img:HTMLImageElement)=>img.complete&&img.naturalWidth>0)).toBe(true);
 await expect(page.locator('.shell')).toHaveCSS('background-color','rgb(255, 255, 255)');
 const composer=await page.locator('.composer').boundingBox();
 if(!composer)throw Error('Studio composer not measurable');
 expect(composer.width).toBeGreaterThan(310);
 const nav=await page.locator('.mobile-nav').boundingBox();
 if(!nav)throw Error('Mobile tabs not visible');
 expect(nav.y+nav.height).toBeGreaterThan(750);
 const originalViewport=page.viewportSize();
 if(!originalViewport)throw Error('Viewport unavailable');
 await page.locator('#composer').focus();
 await page.setViewportSize({width:originalViewport.width,height:Math.floor(originalViewport.height*.5)});
 await expect(page.locator('.shell')).toHaveClass(/keyboard-open/);
 await expect(page.locator('.topbar.android-header')).toBeVisible();
 await expect(page.locator('.mobile-nav.android-tabs')).toBeHidden();
 await expect(page.locator('#composer')).toHaveCSS('outline-style','none');
 await expect.poll(async()=>page.locator('.composer').evaluate(el=>{const r=el.getBoundingClientRect();const v=window.visualViewport;return r.top>=0&&r.bottom<=(v?.height||window.innerHeight)+1;})).toBe(true);
 await expect(page.locator('.send-btn')).toBeVisible();
 await page.screenshot({path:'test-results/studio-keyboard-layout.png'});
});

test('Composer and navigation recover after the keyboard closes',async({page})=>{
 const size=page.viewportSize();if(!size)throw Error('Viewport unavailable');
 await page.locator('#composer').focus();
 await page.setViewportSize({width:size.width,height:Math.floor(size.height*.5)});
 await expect(page.locator('.shell')).toHaveClass(/keyboard-open/);
 await page.locator('#composer').blur();
 await page.setViewportSize(size);
 await expect(page.locator('.shell')).not.toHaveClass(/keyboard-open/);
 await expect(page.locator('.mobile-nav.android-tabs')).toBeVisible();
});

test('Creative proposal words follow only reported stages and disappear when the reply is ready',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 const conversationId='00000000-0000-4000-8000-000000000012';
 const messageId='00000000-0000-4000-8000-000000000013';
 const now=new Date().toISOString();
 const prompt='Pourquoi le ciel change-t-il de couleur ?';
 const reply='Scène 1 : de midi au coucher du soleil.';
 const stages=['search','provider_internal_detail','verification','story','assembly'];
 const requests:Array<Record<string,unknown>>=[];
 const releases:Array<()=>void>=[];
 const gates=Array.from({length:stages.length+1},()=>new Promise<void>(resolve=>releases.push(resolve)));
 await page.route(api+'/rest/v1/conversations**',async route=>{
  await route.fulfill({json:{id:conversationId,project_id:null}});
 });
 await page.route(api+'/rest/v1/messages**',async route=>{
  await route.fulfill({json:[
   {id:'reply',role:'assistant',content:reply,created_at:now},
   {id:messageId,role:'user',content:prompt,created_at:now},
  ]});
 });
 await page.route(api+'/functions/v1/chat-agent',async route=>{
  const call=requests.length;requests.push(route.request().postDataJSON());
  await gates[call];
  await route.fulfill({json:call<stages.length
   ? {proposal_pending:{message_id:messageId,wait_ms:600,stage:stages[call]}}
   : {reply}});
 });
 const composer=page.getByRole('textbox',{name:'Votre message'});
 await composer.fill(prompt);
 await page.getByRole('button',{name:'Envoyer',exact:true}).click();
 const label=page.locator('.assistant-thinking[role=status]');
 await expect(label).toHaveText('Préparation…');
 await expect(page.locator('.assistant-thinking-orb')).toHaveCSS('animation-name','none');
 const expected=['Exploration…','Préparation…','Sélection…','Composition…','Assemblage…'];
 for(const [i,value] of expected.entries()){
  releases[i]();
  await expect(label).toHaveText(value);
  await expect(page.getByRole('button',{name:'Envoyer',exact:true})).toBeDisabled();
 }
 releases[stages.length]();
 await expect(page.getByText(reply,{exact:true})).toBeVisible();
 await expect(label).toHaveCount(0);
 expect(requests[0]).toMatchObject({message:prompt,conversation_id:conversationId,wait_for_proposal:true});
 expect(requests.slice(1)).toEqual(stages.map(()=>({action:'continue_visual_proposal',message_id:messageId})));
});
