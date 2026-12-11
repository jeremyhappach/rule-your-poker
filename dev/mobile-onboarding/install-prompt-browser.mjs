import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import assert from 'node:assert/strict';
import { chromium, devices, expect } from '@playwright/test';

// Build locally with VITE_SUPABASE_URL=https://local-install-fixture.supabase.co,
// VITE_SUPABASE_PUBLISHABLE_KEY=local-install-fixture and VITE_ASYNC_PUSH_ENABLED=true.
// Run with Node and the path to the build directory (defaults to dist).
const root = resolve(process.argv[2] ?? 'dist');
const mime = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.svg':'image/svg+xml','.jpg':'image/jpeg','.webp':'image/webp'};
const server = createServer(async (request,response) => {
  const path = new URL(request.url,'http://local').pathname;
  const file = extname(path) ? resolve(root,'.'+path) : resolve(root,'index.html');
  if(!file.startsWith(root+sep)){ response.writeHead(403); response.end(); return; }
  try { response.setHeader('Content-Type',mime[extname(file)] ?? 'application/octet-stream'); response.end(await readFile(file)); }
  catch { response.writeHead(404); response.end(); }
});
await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
const origin = 'http://127.0.0.1:'+server.address().port;
const browser = await chromium.launch({channel:'chrome'});
const user = {id:'11111111-1111-4111-8111-111111111111',role:'authenticated',aud:'authenticated',email:'local@example.invalid',app_metadata:{},user_metadata:{},created_at:'2026-01-01T00:00:00Z'};
const gameId = '22222222-2222-4222-8222-222222222222';
const token = ['eyJhbGciOiJIUzI1NiJ9',Buffer.from(JSON.stringify({sub:user.id,aud:'authenticated',exp:Math.floor(Date.parse('2027-03-01T00:00:00Z')/1000)})).toString('base64url'),'synthetic'].join('.');
const promptName = /Install an app icon on your home screen/;
const week = 7*86400000;
const start = Date.parse('2026-12-11T15:00:00Z');

async function open(options={}, existingContext) {
  const {
    desktop=false, width=390, height=844, standalone=false, embedded=false, signedOut=false,
    path='/', gatedRead=false, active=false, preference={}, deviceName='iPhone SE', platform,
    maxTouchPoints,
  }=options;
  const device=desktop?{}:devices[deviceName];
  const userAgent=options.userAgent??device.userAgent;
  const context=existingContext ?? await browser.newContext({
    ...device, userAgent:embedded?userAgent+' Instagram':userAgent,
    hasTouch:maxTouchPoints===undefined?device.hasTouch:maxTouchPoints>0,
    viewport:{width,height},reducedMotion:'reduce',serviceWorkers:'block',
  });
  await context.routeWebSocket('**', ws=>ws.close());
  await context.addInitScript(({user,token,signedOut,standalone,start,platform,maxTouchPoints})=>{
    if(!signedOut&&!localStorage.getItem('sb-local-install-fixture-auth-token')){
      localStorage.setItem('sb-local-install-fixture-auth-token',JSON.stringify({user,access_token:token,refresh_token:'synthetic',expires_at:Math.floor(Date.parse('2027-03-01T00:00:00Z')/1000),expires_in:3600,token_type:'bearer'}));
    }
    Date.now=()=>Number(localStorage.getItem('fixture:now')??start); if(standalone)Object.defineProperty(navigator,'standalone',{value:true}); delete window.PushManager;
    if(platform!==undefined)Object.defineProperty(navigator,'platform',{value:platform});
    if(maxTouchPoints!==undefined)Object.defineProperty(navigator,'maxTouchPoints',{value:maxTouchPoints});
  },{user,token,signedOut,standalone,start,platform,maxTouchPoints});
  const calls=[];
  let now=start, resolveRead;
  const readGate=new Promise(resolve=>{resolveRead=resolve;});
  let prefs={completed:false,dismissed:false,snoozedUntil:null,...preference};
  await context.route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url()),p=url.pathname;
    const send=data=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(data)});
    if(url.hostname==='local-install-fixture.supabase.co'){
      if(p.startsWith('/auth/v1/')) return send(p.endsWith('/user')?user:{user,access_token:token});
      if(p.startsWith('/rest/v1/rpc/')){
        const name=p.split('/').at(-1);
        if(name==='account_access_snapshot')return send({userId:user.id,revision:1,enabled:true,kid:false,status:'enabled',verified:true,email:user.email,emailDelivery:'sent'});
        if(name==='account_statement')return send({balance:'125.00',transactions:[],has_more:false,next_cursor:null});
        if(name==='platform_notification_center')return send({actionable:0,items:[]});
        if(name==='mobile_onboarding_preference'){
          const args=req.postDataJSON();
          calls.push(args.p_action);
          if(args.p_action==='read'&&gatedRead) await readGate;
          if(args.p_action==='snooze')prefs={...prefs,snoozedUntil:new Date(now+week).toISOString()};
          if(args.p_action==='dismiss')prefs={...prefs,dismissed:true};
          const eligible=!prefs.completed&&!prefs.dismissed&&(!prefs.snoozedUntil||Date.parse(prefs.snoozedUntil)<=now);
          return send({userId:user.id,version:1,eligible,...prefs});
        }
        return send([]);
      }
      if(p.startsWith('/rest/v1/')){
        const table=p.split('/').at(-1),single=(req.headers().accept??'').includes('object');
        if(table==='games'&&active)return send([{id:gameId,name:'Recovery fixture',status:'in_progress',game_type:'holm',real_money:false,buy_in:0,pot:0,created_at:'2026-01-01T00:00:00Z'}]);
        if(table==='players'&&active)return send([{id:'33333333-3333-4333-8333-333333333333',user_id:user.id,game_id:gameId,chips:20,legs:0,is_bot:false,sitting_out:false,created_at:'2026-01-01T00:00:00Z',profiles:{username:'Local Player'}}]);
        const value=table==='profiles'?{id:user.id,username:'Local Player',is_active:true,is_superuser:false,play_sounds:false}:null;
        return send(single?value:value?[value]:[]);
      }
      return route.abort();
    }
    if(url.origin!==origin)return route.abort();
    if(p.startsWith('/api/'))return send({});
    return route.continue();
  });
  const page=await context.newPage();
  page.setDefaultTimeout(9000);
  const errors=[];
  page.on('pageerror',error=>errors.push(String(error)));

  await page.goto(origin+path);
  return {page,context,calls,errors,resolveRead,prompt:page.getByRole('region',{name:promptName}),menu:page.getByRole('button',{name:'More options'}),setTime:async time=>{now=time;await page.evaluate(value=>localStorage.setItem('fixture:now',String(value)),time);}};
}

async function help({page,menu},label) {
  await menu.press('Enter');
  await page.getByRole('menuitem',{name:'Help',exact:true}).press('ArrowRight');
  await page.getByRole('menuitem',{name:label,exact:true}).press('Enter');
}
async function lobbyReady({page,menu}) {
  await expect(menu).toBeVisible();
  await expect(page.getByText('Create New Game',{exact:true})).toBeVisible();
}

try {
  for (const [width,height] of [[320,568],[390,844],[568,320]]) {
    const env=await open({width,height});
    await expect(env.prompt).toBeVisible().catch(async error=>{ console.log({url:env.page.url(),calls:env.calls,errors:env.errors,inputs:await env.page.evaluate(()=>({ua:navigator.userAgent, nav:performance.getEntriesByType('navigation').map(e=>e.type), hidden:document.hidden, href:location.href, push:'PushManager' in window})),body:(await env.page.locator("body").innerText()).slice(0,2500)});throw error; });
    assert.equal(await env.prompt.count(),1);
    assert.equal(await env.page.getByRole('dialog').count(),0);
    for(const button of await env.prompt.getByRole('button').all()){
      const b=await button.boundingBox();assert(b&&b.x>=0&&b.x+b.width<=width&&b.height>=44,JSON.stringify(b));
    }
    assert(await env.page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await env.prompt.getByRole('button',{name:'Yes'}).tap();
    const guide=env.page.getByRole('dialog',{name:'Install P-Town Poker'});
    await expect(guide.getByText(/Add to Home Screen.*Open as Web App/)).toBeVisible();
    await guide.getByRole('button',{name:'Close'}).tap();
    await expect(env.menu).toBeFocused();
    await expect(env.prompt).toHaveCount(0);
    assert.deepEqual(env.calls,['read']);
    assert.deepEqual(env.errors,[]);
    await env.context.close();
    console.log('PASS full lobby emulated Safari/layout/Yes/manual fallback '+width+'×'+height);
  }

  {
    const env=await open({
      deviceName:'iPad (gen 7)',width:820,height:1180,platform:'MacIntel',maxTouchPoints:5,
      userAgent:'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/26.0 Safari/605.1.15',
    });
    await expect(env.prompt).toBeVisible();
    await env.prompt.getByRole('button',{name:'Yes'}).tap();
    await expect(env.page.getByRole('dialog',{name:'Install P-Town Poker'}).getByText(/Add to Home Screen/)).toBeVisible();
    assert.deepEqual(env.calls,['read']);
    assert.deepEqual(env.errors,[]);
    await env.context.close();
    console.log('PASS full lobby iPad emulation with a desktop-style Safari user agent');
  }

  {
    const env=await open({gatedRead:true});
    await lobbyReady(env);
    await expect.poll(()=>env.calls.length).toBe(1);
    await env.page.getByRole('button',{name:'Profile Settings'}).click();
    await expect(env.page.getByRole('dialog',{name:'Settings'})).toBeVisible();
    env.resolveRead();
    await expect(env.prompt).toHaveCount(0);
    await env.page.getByRole('dialog',{name:'Settings'}).getByRole('button',{name:'Close'}).click();
    await expect(env.prompt).toBeVisible().catch(async error=>{ console.log({url:env.page.url(),calls:env.calls,errors:env.errors,inputs:await env.page.evaluate(()=>({ua:navigator.userAgent, nav:performance.getEntriesByType('navigation').map(e=>e.type), hidden:document.hidden, href:location.href, push:'PushManager' in window})),body:(await env.page.locator("body").innerText()).slice(0,2500)});throw error; });
    await env.page.reload();
    await lobbyReady(env);
    await expect(env.prompt).toHaveCount(0);
    assert.deepEqual(env.calls,['read']);
    assert.deepEqual(env.errors,[]);
    await env.context.close();
    console.log('PASS full lobby paints during delayed read, waits for modal, rapid reload dedupes');
  }

  {
    const env=await open();
    await expect(env.prompt).toBeVisible().catch(async error=>{ console.log({url:env.page.url(),calls:env.calls,errors:env.errors,inputs:await env.page.evaluate(()=>({ua:navigator.userAgent, nav:performance.getEntriesByType('navigation').map(e=>e.type), hidden:document.hidden, href:location.href, push:'PushManager' in window})),body:(await env.page.locator("body").innerText()).slice(0,2500)});throw error; });
    await env.prompt.getByRole('button',{name:'Maybe Later'}).click();
    await expect.poll(()=>env.calls.join(',')).toBe('read,snooze');
    await env.setTime(start+week-1);
    await env.page.reload();
    await lobbyReady(env);
    await expect(env.prompt).toHaveCount(0);
    await env.setTime(start+week);
    await expect(env.prompt).toHaveCount(0);
    await env.page.reload();
    await expect(env.prompt).toBeVisible().catch(async error=>{ console.log({url:env.page.url(),calls:env.calls,errors:env.errors,inputs:await env.page.evaluate(()=>({ua:navigator.userAgent, nav:performance.getEntriesByType('navigation').map(e=>e.type), hidden:document.hidden, href:location.href, push:'PushManager' in window})),body:(await env.page.locator("body").innerText()).slice(0,2500)});throw error; });
    await env.prompt.getByRole('button',{name:'No – Don’t show me this again'}).click();
    await expect.poll(()=>env.calls.join(',')).toBe('read,snooze,read,dismiss');
    await env.setTime(start+week*3);
    await env.page.reload();
    await lobbyReady(env);
    await expect(env.prompt).toHaveCount(0);
    await help(env,'Install');
    await expect(env.page.getByRole('dialog',{name:'Install P-Town Poker'})).toBeVisible();
    await env.page.getByRole('button',{name:'Close',exact:true}).click();
    await help(env,'Mobile setup tutorial');
    await expect(env.page.getByRole('dialog',{name:'Get the Most from P-Town Poker'})).toBeVisible();
    assert.deepEqual(env.calls,['read','snooze','read','dismiss']);
    assert.deepEqual(env.errors,[]);
    await env.context.close();
    console.log('PASS full lobby seven-day boundary, no mid-visit prompt, permanent dismissal and both manual Help actions');
  }

  for(const scenario of [
    {label:'unsupported desktop',desktop:true},{label:'embedded iPhone',embedded:true},{label:'standalone',standalone:true},
    {label:'recoverable membership',active:true},{label:'non-lobby route',path:'/arcade'},
    {label:'notification target',path:'/?adminPlayer='+gameId},
    {label:'signed out',signedOut:true},{label:'prior completion',preference:{completed:true},read:true},
    {label:'prior dismissal',preference:{dismissed:true},read:true},
  ]){
    const env=await open(scenario);
    if(scenario.signedOut)await env.page.waitForURL('**/auth');
    else if(scenario.path)await expect(env.menu).toBeVisible();
    else await lobbyReady(env);
    if(scenario.read)await expect.poll(()=>env.calls.join(',')).toBe('read');
    await expect(env.prompt).toHaveCount(0);
    if(!scenario.read)assert.deepEqual(env.calls,[]);
    if(scenario.standalone){
      await env.menu.press('Enter');
      await env.page.getByRole('menuitem',{name:'Help',exact:true}).press('ArrowRight');
      await expect(env.page.getByRole('menuitem',{name:'Install',exact:true})).toHaveCount(0);
    }
    assert.deepEqual(env.errors,[]);
    await env.context.close();
    console.log('PASS full app no automatic prompt for '+scenario.label);
  }

  {
    const env=await open({deviceName:'Pixel 7'});
    await lobbyReady(env);
    await env.page.evaluate(()=>{
      window.installGesture=[];
      const event = new Event('beforeinstallprompt',{cancelable:true});
      event.prompt=()=>{window.installGesture.push(navigator.userActivation.isActive);return Promise.resolve({outcome:'dismissed'});};
      window.dispatchEvent(event);
    });
    await expect(env.prompt).toBeVisible().catch(async error=>{ console.log({url:env.page.url(),calls:env.calls,errors:env.errors,inputs:await env.page.evaluate(()=>({ua:navigator.userAgent, nav:performance.getEntriesByType('navigation').map(e=>e.type), hidden:document.hidden, href:location.href, push:'PushManager' in window})),body:(await env.page.locator("body").innerText()).slice(0,2500)});throw error; });
    await env.prompt.getByRole('button',{name:'Yes'}).press('Enter');
    assert.deepEqual(await env.page.evaluate(()=>window.installGesture),[true]);
    await expect(env.prompt).toHaveCount(0);
    await expect(env.page.getByRole('dialog')).toHaveCount(0);
    await env.page.evaluate(()=>window.dispatchEvent(new Event('appinstalled')));
    await env.menu.press('Enter');
    await env.page.getByRole('menuitem',{name:'Help',exact:true}).press('ArrowRight');
    await expect(env.page.getByRole('menuitem',{name:'Install',exact:true})).toHaveCount(0);
    assert.deepEqual(env.calls,['read']);
    assert.deepEqual(env.errors,[]);
    await env.context.close();
    console.log('PASS full lobby emulated Android Chromium keyboard activation, simulated dismissal and installed signal');
  }

  {
    const env=await open({desktop:true,width:320,height:568,platform:'Win32',maxTouchPoints:10});
    await lobbyReady(env);
    await env.page.evaluate(()=>{
      window.installGesture=[];
      const event = new Event('beforeinstallprompt',{cancelable:true});
      event.prompt=()=>{window.installGesture.push(navigator.userActivation.isActive);return Promise.resolve({outcome:'dismissed'});};
      window.dispatchEvent(event);
    });
    await expect(env.prompt).toHaveCount(0);
    await help(env,'Install');
    assert.deepEqual(await env.page.evaluate(()=>window.installGesture),[true]);
    assert.deepEqual(env.calls,[]);
    assert.deepEqual(env.errors,[]);
    await env.context.close();
    console.log('PASS narrow desktop touch-browser emulation keeps native installation in Help');
  }

  if (process.env.INSTALL_CHECK_NATIVE === '1') {
    const context = await chromium.launchPersistentContext('', {
      channel: 'chrome',
      args: ['--bypass-app-banner-engagement-checks'],
      serviceWorkers: 'block',
    });
    try {
      await context.addInitScript(() => {
        window.trustedInstall = { seen: false, called: false, active: false };
        window.addEventListener('beforeinstallprompt', event => {
          if (!event.isTrusted) return;
          window.trustedInstall.seen = true;
          const prompt = event.prompt.bind(event);
          event.prompt = () => {
            window.trustedInstall.called = true;
            window.trustedInstall.active = navigator.userActivation.isActive;
            return prompt();
          };
        });
      });
      const env = await open({ desktop: true }, context);
      await lobbyReady(env);
      await env.page.waitForFunction(() => window.trustedInstall.seen, null, { timeout: 12000 });
      await expect(env.prompt).toHaveCount(0);
      assert.equal(await env.page.evaluate(() => window.trustedInstall.called), false);
      await help(env, 'Install');
      await env.page.waitForFunction(() => window.trustedInstall.called && window.trustedInstall.active);
      assert.deepEqual(env.calls, []);
      assert.deepEqual(env.errors, []);
      console.log('PASS genuine desktop Chrome event stays manual, with no offer or preference call');
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
  await new Promise(resolve=>server.close(resolve));
}
