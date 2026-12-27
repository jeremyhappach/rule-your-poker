// Native touch, keyboard, refresh and lobby checks on actual Async routes.
// The rollback suite separately exercises the installed server clock owners.
import {chromium,expect} from '@playwright/test';
import {mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {createReviewServer} from './review-server.mjs';
import {initialSibling} from './sibling-completion-fixtures.mjs';
const out=resolve('qualification.local/turn-pause');
mkdirSync(out,{recursive:true});
const port=15463;
const server=await createReviewServer({port,preview:true,cacheDir:resolve(out,'vite')});
const browser=await chromium.launch({headless:true,channel:'chrome'});
try{
 for(const game of ['quintzee','boxdrop','run21']){
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',err=>{errors.push(err.message);console.error(err.message);});
  const expiresAt=new Date(Date.now()+72*3600e3).toISOString();
  const flowVersion='delayed/sealed/1',snapshot={...initialSibling(game,Date.now()),expiresAt,flowVersion};
  if(game==='quintzee')snapshot.board.rollsRemaining=2;
  let turnPause,remaining,reads=0,writes=0;
  const home=()=>({id:'match',status:'active',revision:snapshot.revision,policyVersion:flowVersion,
   organizer:'me',opponent:'other',players:[{id:'me',name:'Hap'},{id:'other',name:'Opponent'}],
   realMoney:false,held:false,net:0,completed:0,exposure:5,acceptedAt:new Date().toISOString(),
   invitationExpiresAt:expiresAt,serverAt:Date.now(),receipt:null,reviewsComplete:false,
   lineup:[{id:'child',ordinal:1,game,stake:5,flowVersion,segment:1,round:1,regularRounds:2,
     revision:snapshot.revision,terminal:false,playable:true,actor:'me',completedRounds:{me:0,other:0},
     expiresAt,playableDeadline:turnPause?expiresAt:new Date(snapshot.board.deadline).toISOString(),
     reviewCount:0,scores:snapshot.totals,pendingResults:{other:0},config:snapshot.config,turnPause}]});
  await page.route('**/*',async route=>{
   const url=new URL(route.request().url());
   if(url.hostname!=='127.0.0.1')return route.abort();
   if(url.pathname.endsWith('/review-transport.ts')){
    const res=await route.fetch();
    return route.fulfill({response:res,body:(await res.text())+
      '\nsupabase.rpc=async()=>({data:null,error:null});supabase.from=()=>{const q={select:()=>q,eq:()=>q,maybeSingle:async()=>({data:null})};return q;};'});
   }
   if(url.pathname!=='/fixture-review-api')return route.continue();
   const {name,args,op}=route.request().postDataJSON();
   const reply=json=>route.fulfill({json});
   if(name==='delayed_home')return reply(home());
   if(name==='delayed_reviews')return reply({orderedReviews:true,events:[],terminal:false,actor:'me',segment:1,
     started:true,expiresAt,held:false,serverAt:Date.now()});
   if(name==='delayed_turn_pause'){
    expect(args.p_revision).toBe(snapshot.revision);
    snapshot.revision++;writes++;
    if(args.p_pause){
     remaining=snapshot.board.deadline-Date.now();
     turnPause={revision:snapshot.revision,round:1,segment:1,expiresAt};
     if(game==='quintzee')snapshot.board.held=args.p_detail.held;
    }else{
     turnPause=undefined;snapshot.board.deadline=Date.now()+remaining;
    }
    return reply({revision:snapshot.revision});
   }
   if(op==='state'){reads++;return reply({...snapshot,serverAt:Date.now()});}
   if(op)errors.push('Unexpected command '+op);
   return reply({});
  });
  const pause=page.getByRole('button',{name:'Pause game'}),resume=page.getByRole('button',{name:'Resume',exact:true});
  const die=page.getByRole('button',{name:/^Die 1:/});
  await page.goto('http://127.0.0.1:'+port+'/delayed/match/play/child?round=1',{waitUntil:'domcontentloaded'});
  await expect(pause).toBeEnabled({timeout:30000});
  // Opening Rules withdraws the action while the same board stays mounted.
  const geometry=()=>page.locator('.compact-gameplay-header,.fullscreen-game-toolbar,[data-fullscreen-board-slot],.gameplay-pause').evaluateAll(
   nodes=>nodes.map(node=>node.getBoundingClientRect().toJSON()));
  const before=await geometry();
  expect(before).toHaveLength(3);
  await page.locator('.compact-gameplay-tools nav button,.fullscreen-game-toolbar nav button').first().tap();
  await expect(page.locator('.fullscreen-game-panel')).toBeVisible();
  const hidden=page.locator('.gameplay-pause button');
  await expect(hidden).toHaveCSS('visibility','hidden');
  await expect(hidden).toBeDisabled();
  expect(await geometry()).toEqual(before);
  await page.keyboard.press('Escape');
  await expect(pause).toBeEnabled();
  expect(await geometry()).toEqual(before);
  expect(writes).toBe(0);
  if(game==='quintzee'){
   await expect(die).toBeEnabled();await die.tap();await expect(die).toHaveAttribute('aria-pressed','true');
  }
  await page.screenshot({path:out+'/'+game+'.png'});
  await pause.tap();
  await expect(resume).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toContainText('Round 1 · Paused');
  await expect(page.locator('[data-fullscreen-board-slot],.q-dice,.compact-gameplay-scores')).toHaveCount(0);
  const rect=await page.getByRole('dialog').boundingBox();
  expect(rect).toMatchObject({x:0,y:0,width:390,height:844});
  await page.screenshot({path:out+'/paused.png'});
  const prior=reads;
  await page.reload({waitUntil:'domcontentloaded'});
  await expect(resume).toBeVisible({timeout:15000});
  await page.getByRole('link',{name:'Back to Match'}).tap();
  await page.getByRole('link',{name:'Resume Round 1'}).tap();
  await expect(resume).toBeVisible();
  expect(reads).toBe(prior);
  await resume.tap();
  await expect(pause).toBeEnabled({timeout:10000});
  if(game==='quintzee')await expect(die).toHaveAttribute('aria-pressed','true');
  expect(writes).toBe(2);expect(errors).toEqual([]);
  console.log('PASS',game,'touch, full cover, reload, lobby, explicit resume');
  await page.close();
 }
}finally{await browser.close();await server.close();}
