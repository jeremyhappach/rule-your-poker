import {originalsFunctions,migratedFunction} from './source-functions.mjs';
import {connect} from '../async-words/local.mjs';
import {build} from 'esbuild';
import {readFileSync as read,writeFileSync as write,mkdirSync,existsSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {chromium,expect} from '@playwright/test';
import {createReviewServer} from '../async-combined/review-server.mjs';
import assert from 'node:assert/strict';
const out='qualification.local/async-performance';mkdirSync(out,{recursive:true});
await build({entryPoints:['server/delayed/service.ts'],outfile:out+'/service.mjs',bundle:true,platform:'node',format:'esm'});
const {delayedOperation}=await import('../../'+out+'/service.mjs');
const port=process.argv.includes('--smoke')?15467:15466;
const server=await createReviewServer({port,preview:true,cacheDir:out+'/vite-'+port});
await server.watcher.close();
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'});
const smoke=process.argv.includes('--smoke');
const args=process.argv.slice(2).filter(a=>a!=='--smoke');
const selected=args.length?args:['quintzee','run21','tri-towers','chucky-showdown'];
const results=existsSync(out+'/browser-results.json')?JSON.parse(read(out+'/browser-results.json','utf8')).filter(r=>!selected.includes(r.game)):[];
async function run(game){
 const db=await connect('async_sealed_race_1795896523617'),a=randomUUID(),b=randomUUID(),match=randomUUID(),child=randomUUID();
 const evidence={game,device:'desktop Edge, 390x844 touch emulation',actions:[],errors:[],rounds:[]};results.push(evidence);
 const rpc=async(name,args={})=>{await db.query('UPDATE private.delayed_words_health SET last_tick=clock_timestamp()');return(await db.query('SELECT public.'+name+'('+Object.keys(args).map((k,i)=>k+'=>$'+(i+1)).join(',')+') v',Object.values(args).map(v=>Array.isArray(v)?v:v&&typeof v==='object'?JSON.stringify(v):v))).rows[0].v;};
 const state=who=>delayedOperation(rpc,who,{op:'state',flowVersion:'delayed/sealed/1',game,childId:child});
 const action=async(who,intent)=>{const s=await state(who);return delayedOperation(rpc,who,{op:'action',flowVersion:'delayed/sealed/1',game,childId:child,requestId:randomUUID(),revision:s.revision,segment:s.segment,intent});};
 let page;
 try{
  await db.query('BEGIN');await db.query(read('supabase/delayed/sealed-board-step.sql','utf8'));await db.query(originalsFunctions());
  if(game==='mega-card-golf')await db.query(migratedFunction('supabase/migrations/20261127225944_async_simultaneous_sealed_rounds.sql','private.mega_delayed_guard'));
  const lifecycle=read('supabase/delayed/canonical-lifecycle.sql','utf8');const start=lifecycle.indexOf('CREATE OR REPLACE FUNCTION private.delayed_words_reveal_state');await db.query(lifecycle.slice(start,lifecycle.indexOf('CREATE OR REPLACE FUNCTION',start+10)));
  await db.query("UPDATE private.delayed_words_health SET enabled=true,last_tick=clock_timestamp();UPDATE private.delayed_recovery_state SET enabled=true,last_success=clock_timestamp(),failure=NULL;UPDATE private.delayed_release SET admission_enabled=true");
  await db.query("ALTER TABLE private.delayed_children DROP CONSTRAINT delayed_children_game_type_check;ALTER TABLE private.delayed_children ADD CONSTRAINT delayed_children_game_type_check CHECK(game_type IN('chess','ptown-words','run21','tri-towers','quintzee','boxdrop','mega-card-golf','take-two','crib-lab','chucky-showdown','five-alive'))");
  if(game==='mega-card-golf')await db.query("INSERT INTO private.arcade_rulesets(id,game,config,enabled) VALUES('mega-card-golf/4','mega-card-golf','{\"engine\":\"mega-card-golf/4\",\"opening\":\"sequential\",\"finalDraw\":\"stand-pat-or-replace\",\"standPat\":\"playable-hole\",\"score\":\"canonical-golf\"}',true) ON CONFLICT(id) DO UPDATE SET enabled=true");
  for(const id of [a,b]){await db.query('INSERT INTO auth.users(id) VALUES($1)',[id]);await db.query('UPDATE public.account_access SET enabled=true,ever_enabled=true WHERE user_id=$1',[id]);await db.query('UPDATE public.profiles SET is_active=true WHERE id=$1',[id]);}
  const config=game==='mega-card-golf'?(await db.query('SELECT private.mega_competition_config() config')).rows[0].config:['chucky-showdown','crib-lab'].includes(game)?(await db.query("SELECT jsonb_build_object('game',game,'ruleset',id,'gameplay',config) config FROM private.arcade_rulesets WHERE id=$1",[game==='crib-lab'?'crib-lab/2':'chucky-showdown/3'])).rows[0].config:(await db.query('SELECT config FROM private.delayed_children WHERE game_type=$1 ORDER BY revision DESC LIMIT 1',[game])).rows[0].config;
  evidence.rules=config.ruleset??config.version;
  const offer=[{game,stake:3,config}];await db.query("INSERT INTO private.delayed_matches(id,organizer,opponent,real_money,status,offer,offer_hash,policy_version,accepted_at) VALUES($1,$2,$3,false,'active',$4::jsonb,md5(($4::jsonb)::text),'delayed/sealed/1',clock_timestamp())",[match,a,b,JSON.stringify(offer)]);
  await db.query("INSERT INTO private.delayed_children(id,match_id,ordinal,game_type,stake,config,starter,actor,segment,revision,available_at) VALUES($1,$2,1,$3,3,$4,$5,$5,1,1,clock_timestamp())",[child,match,game,config,a]);
  await db.query('UPDATE private.delayed_children c SET state=private.delayed_sealed_initial(c,m) FROM private.delayed_matches m WHERE c.id=$1 AND m.id=c.match_id',[child]);
  if(game==='take-two')await db.query('INSERT INTO private.delayed_take_two_deals(child_id,round,deck) SELECT $1,i,private.take_two_shuffle() FROM generate_series(1,3)i',[child]);
  page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  page.setDefaultTimeout(12000);page.on('pageerror',e=>evidence.errors.push(e.message));
  await page.addInitScript(()=>{window.__frames=[];window.__long=[];let at=performance.now();function frame(t){window.__frames.push(t-at);at=t;requestAnimationFrame(frame);}requestAnimationFrame(frame);new PerformanceObserver(l=>window.__long.push(...l.getEntries().map(e=>e.duration))).observe({type:'longtask',buffered:true});});
  await page.route('**/*',async route=>{
   const url=new URL(route.request().url());if(url.hostname!=='127.0.0.1')return route.abort();
   if(url.pathname.endsWith('/dev/async-combined/review-auth.ts'))return route.fulfill({contentType:'text/javascript',body:`export const useAuthGuard=()=>({user:{id:${JSON.stringify(a)}},isReady:true});`});
   if(url.pathname.endsWith('/dev/async-combined/review-transport.ts'))return route.fulfill({contentType:'text/javascript',body:"async function send(body){const r=await fetch('/fixture-review-api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const v=await r.json();if(!r.ok)throw Error(v.error);return v;}export const delayedRpc=(name,args={})=>send({name,args});export const delayedRequest=send;export class DelayedRequestError extends Error{};export const gameName=g=>g;export const signed=String;export const supabase={rpc:async(name,args)=>({data:await send({name,args}),error:null}),from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:{username:'Fixture'}})})})}),channel:()=>{const c={on:()=>c,subscribe:cb=>{cb?.('SUBSCRIBED');return c;},presenceState:()=>({}),track:async()=>{},untrack:async()=>{}};return c;},removeChannel:async()=>{}};"});
   if(url.pathname!=='/fixture-review-api')return route.continue();
   const body=route.request().postDataJSON(),at=performance.now();
   if(body.name==='notification_preferences')return route.fulfill({json:{invitations:true,asyncDefault:true,quietEnabled:false}});
   if(body.name==='async_push_preference')return route.fulfill({json:false});
   if(body.name==='notification_list')return route.fulfill({json:[]});
   try{await db.query("SELECT set_config('request.jwt.claim.sub',$1,true)",[a]);const value=body.name?await rpc(body.name,body.args):await delayedOperation(rpc,a,body);evidence.actions.push({op:body.name??body.intent?.type??body.op,ms:Math.round(performance.now()-at)});await route.fulfill({json:value});}
   catch(e){evidence.errors.push(e.message);await route.fulfill({status:400,json:{error:e.message}});}
  });
  // Finish a peer round through the same API. Its saved result remains sealed
  // until the next explicit round entry. Own actions below use the actual UI.
  async function peer(){
   let s=await state(b);if(s.actor!==b||s.terminal&&!s.bonusAvailable)return;
   const round=s.round;if(!s.board)s=await action(b,{type:'start'});
   for(let i=0;i<600;i++){
    s=await state(b);if(s.round!==round||!s.board||s.terminal&&!s.bonusAvailable)return;
    if(game==='run21'){if(s.board.startedAt>Date.now()){await new Promise(r=>setTimeout(r,100));continue;}await action(b,{type:'collect'});return;}
    if(game==='tri-towers'){if(s.board.phase==='ready'){await action(b,{type:'draw'});continue;}if(s.board.phase==='playing'){await action(b,{type:'take_score'});return;}}
    if(game==='quintzee'&&['playing','ready'].includes(s.board.phase)){
     if(!s.board.dice.length){await action(b,{type:'roll',items:[]});continue;}
     const categories=['ones','twos','threes','fours','fives','sixes','three_of_a_kind','four_of_a_kind','yahtzee','full_house','large_straight','chance'];
     const index=categories.findIndex(c=>s.board.scores[c]===undefined);if(index>=0){await action(b,{type:(s.board.potentials?.[categories[index]]??0)>0?'score':'score_zero',items:[index]});continue;}
    }
    if(game==='chucky-showdown'&&s.board.phase==='fold_stay'){await action(b,{type:'fold'});continue;}
    if(game==='chucky-showdown'&&s.board.phase==='choose'){await action(b,{type:'press',level:s.board.uses.findIndex(n=>n>0)+1});continue;}
    if(['boxdrop','take-two'].includes(game)&&s.board.phase==='playing'){await action(b,{type:'take_score'});return;}
    if(game==='mega-card-golf'){
     if(s.board.phase==='opening'){await action(b,{type:'open',indices:[s.board.cards.findIndex(c=>c===null)]});continue;}
     if(s.board.phase==='playing'){await action(b,{type:s.board.pending===null?'draw':'stand-pat'});continue;}
    }
    if(game==='crib-lab'){
     if(s.board.transition){await new Promise(r=>setTimeout(r,100));continue;}
     if(s.board.phase==='discard'){const h=s.board.discardMasks.findIndex(mask=>mask!==3);if(h>=0){const index=s.board.discardMasks[h]&1?1:0;await action(b,{type:'select',items:[h,index]});}else await action(b,{type:'lock',items:[]});continue;}
     if(s.board.phase==='stock'){await action(b,{type:'pass',items:[]});continue;}
     if(s.board.phase==='swap'){await action(b,{type:'stand',items:[]});continue;}
    }
    await new Promise(r=>setTimeout(r,100));
   }throw Error('peer round did not finish');
  }
  for(let round=1;round<=(smoke?2:game==='run21'?12:4);round++){
   let s=await state(a);if(s.terminal&&!s.bonusAvailable)break;
   if(round%2===0)await peer();
   const entry=performance.now();await page.goto('http://127.0.0.1:'+port+'/delayed/'+match+'/play/'+child+'?round='+round);
   if(game==='quintzee'){
    for(let category=0;category<12;category++){
     const roll=page.locator('.q-roll');await expect(roll).toBeEnabled({timeout:25000});
     if((await roll.textContent()).trim()==='Start'){await roll.click();await expect(roll).toBeEnabled({timeout:25000});}
     await roll.click();await expect(page.locator('.q-dice button').first()).toBeEnabled({timeout:15000});
     const die=page.locator('.q-dice button').first(),before=await die.getAttribute('aria-label');await die.click();await expect(die).toHaveAttribute('aria-pressed','true');await roll.click();await expect(page.locator('.q-category[data-banked="false"] button').first()).toBeEnabled({timeout:15000});
     assert.equal((await die.getAttribute('aria-label')).split(',')[0],before.split(',')[0]);
     const select=page.locator('.q-category[data-banked="false"] button').first();await select.click();
     const confirm=page.getByRole('button',{name:'Confirm 0',exact:true});if(await confirm.count())await confirm.click();
     await page.waitForTimeout(150);
     console.log('Scored',game,'round',round,'category',category+1);
    }
   }else if(game==='run21'){
    for(let i=0;i<52;i++){
     const places=page.locator('.run21-column');if(i===0)await expect(page.locator('.run21-column:not([disabled])').first()).toBeEnabled({timeout:25000});
     const current=await state(a),board=current.board;if(!board||board.result||!board.current)break;
     const sum=cards=>{let n=cards.reduce((s,c)=>s+(c.rank==='A'?1:['J','Q','K'].includes(c.rank)?10:Number(c.rank)),0);for(const c of cards)if(c.rank==='A'&&n+10<=21)n+=10;return n;};
     if(board.columns.reduce((n,c)=>n+sum(c),0)>=97)break;
     const enabled=await places.evaluateAll(els=>els.map(e=>!e.disabled));
     const totals=board.columns.map((c,i)=>enabled[i]?sum([...c,board.current]):Infinity);const best=Math.max(...totals.filter(n=>n<=21));
     if(!Number.isFinite(best)){const pass=page.getByRole('button',{name:'Pass',exact:true});if(await pass.count()&&await pass.isEnabled())await pass.click();else break;}
     else await places.nth(totals.indexOf(best)).click();
     await page.waitForTimeout(120);if(!page.url().includes('/play/'))break;
    }
    const collect=page.getByRole('button',{name:/Take Win|Give Up/});if(await collect.count()&&await collect.isEnabled())await collect.click();
   }else if(game==='tri-towers'){
    for(let i=0;i<400;i++){
     const take=page.getByRole('button',{name:'Take Score'}),cards=page.locator('[data-tri-card][data-legal="true"]:not([disabled]):not([data-pending="true"])'),draw=page.locator('.tri-stock[data-empty="false"]:not([disabled])');
     if(await cards.count())await cards.first().click();else if(await draw.count())await draw.click();else if(await take.count()&&await take.isEnabled()){await take.click();break;}else await page.waitForTimeout(100);
     await expect(page.locator('[data-tri-card][data-pending="true"]')).toHaveCount(0);
     if(!page.url().includes('/play/'))break;
    }
   }else if(game==='boxdrop'){
    await expect(page.locator('.box-shaft').first()).toBeEnabled({timeout:25000});
    await page.locator('.box-shaft').first().click();await expect(page.locator('.box-shaft').first()).toBeEnabled();
    await page.locator('.box-recycle').click();await expect(page.locator('.box-bank')).toBeEnabled();await page.locator('.box-bank').click();
   }else if(game==='take-two'){
    await expect(page.locator('.take-bank')).toBeEnabled({timeout:25000});
    let current=await state(a);
    for(let i=0;i<12&&!current.board.legalPairs.length;i++){await page.locator('.take-stock').click();await expect(page.locator('.take-stock')).toBeEnabled();current=await state(a);}
    assert(current.board.legalPairs.length,'No legal pair in smoke fixture');
    for(const index of current.board.legalPairs[0]){if(index===-1)await page.locator('.take-current').click();else{const p=current.board.layout[index];await page.getByRole('button',{name:new RegExp('^Row '+(p.row+1)+', card '+(p.column+1)+':')}).click();}}
    await expect(page.locator('.take-bank')).toBeEnabled();await page.locator('.take-stock').click();await expect(page.locator('.take-bank')).toBeEnabled();await page.locator('.take-bank').click();
   }else if(game==='mega-card-golf'){
    await page.getByRole('button',{name:'Card 1 · concealed',exact:true}).click({timeout:25000});
    await page.getByRole('button',{name:'Card 2 · concealed',exact:true}).click();
    const reveal=page.getByRole('button',{name:'Reveal selected'});if(await reveal.count())await reveal.click();
    const stand=page.getByRole('button',{name:'Stand Pat',exact:true});await expect(stand).toBeEnabled({timeout:20000});await stand.click();await page.getByRole('button',{name:'Tap In?',exact:true}).click();
   }else if(game==='crib-lab'){
    await expect(page.getByRole('group',{name:'Hand 1',exact:true}).getByRole('button').first()).toBeEnabled({timeout:25000});
    for(let h=1;h<=5;h++)for(let card=0;card<2;card++){const button=page.getByRole('group',{name:'Hand '+h,exact:true}).getByRole('button').nth(card);await expect(button).toBeEnabled();await button.click();await expect(button).toHaveAttribute('aria-pressed','true');}
    await page.getByRole('button',{name:'Lock Discards',exact:true}).click();
    for(let i=0;i<1800&&page.url().includes('/play/');i++){
     const pass=page.getByRole('button',{name:'Pass',exact:true}),stand=page.getByRole('button',{name:'Stand Pat',exact:true});
     if(await pass.count()&&await pass.isEnabled())await pass.click();else if(await stand.count()&&await stand.isEnabled())await stand.click();else await page.waitForTimeout(100);
    }
   }else{
    let pressed=false;
    for(let i=0;i<1800&&page.url().includes('/play/');i++){const stay=page.getByRole('button',{name:/^STAY/}),fold=page.getByRole('button',{name:/^Fold \(/}),level=page.locator('.cs-levels button:not([disabled])').first();if(pressed&&await fold.count()&&await fold.isEnabled())await fold.click();else if(await stay.count()&&await stay.isEnabled())await stay.click();else if(await level.count()){await level.click();pressed=true;}else await page.waitForTimeout(100);}
   }
   await page.waitForFunction(()=>!location.pathname.includes('/play/')||[...document.querySelectorAll('button')].some(b=>b.textContent.trim()==='Skip'),null,{timeout:35000});
   if(page.url().includes('/play/'))await page.getByRole('button',{name:'Skip',exact:true}).click();
   await page.waitForURL(url=>!url.pathname.includes('/play/'),{timeout:15000});
   evidence.rounds.push({round,peerFirst:round%2===0,elapsedMs:Math.round(performance.now()-entry),destination:page.url().includes('review=')?'final review':'match lobby'});
   console.log('Finished',game,'round',round);
   if(round%2)await peer();
   s=await state(a);if(s.terminal&&!s.bonusAvailable)break;
  }
  evidence.terminal=(await state(a)).terminal;if(!smoke)assert.equal(evidence.terminal,true);evidence.scope=smoke?'native normal round smoke':'native full playthrough';await page.screenshot({path:out+'/'+game+'.png'});
  const perf=await page.evaluate(()=>({frames:window.__frames,long:window.__long}));perf.frames.sort((a,b)=>a-b);evidence.frameP95=perf.frames[Math.floor(perf.frames.length*.95)];evidence.longTasks=perf.long;
  evidence.status='PASS';
 }catch(e){evidence.status='FAIL';evidence.failure=e.message;evidence.last=await state(a).catch(e=>({error:e.message}));if(page)await page.screenshot({path:out+'/'+game+'-failure.png'}).catch(()=>{});}
 finally{if(page)await page.close();await db.query('ROLLBACK');await db.end();const prior=existsSync(out+'/browser-results.json')?JSON.parse(read(out+'/browser-results.json','utf8')).filter(r=>r.game!==game):[];write(out+'/browser-results.json',JSON.stringify([...prior,evidence],null,2));console.log(JSON.stringify(evidence));}
}
try{for(const game of selected)await run(game);}finally{await browser.close();await server.close();}
if(results.some(r=>r.status!=='PASS'))process.exitCode=1;
