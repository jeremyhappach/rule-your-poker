import assert from 'node:assert/strict';
import {expect} from '@playwright/test';

const lane = (score, selected, at) => ({score,points:score,bonus:0,natural:false,category:'Pair',vector:[1,3,8],selected,completedAt:at});
// Saved projections, intentionally independent of the client presentation.
export function carryStart(initial) {
  return {...initial, current:null, placements:12, lanes:[[0,13,6],[null,1,14,27,40],[null,null,2,15,28,41,8]],
    laneResults:[lane(200,[0,1,2],initial.startedAt),null,null]};
}
export function acceptFirst(board) {
  const at=Date.now();
  return {...board,carryChoices:[[2],null],lanes:[board.lanes[0],[6,1,14,27,40],board.lanes[2]],
    laneResults:[board.laneResults[0],lane(200,[0,1,2,3,4],at),null]};
}
export function completed(initial,at) {
  const second=acceptFirst(carryStart(initial));
  return {...second,phase:'stage_complete',score:1000,banked:1000,carryChoices:[[2],[1,4]],
    lanes:[second.lanes[0],second.lanes[1],[1,40,2,15,28,41,8]],
    laneResults:[...second.laneResults.slice(0,2),lane(300,[0,1,2,3,4],at)],
    result:{reason:'filled',scoreBefore:0,roundScore:1000,base:900,allBonus:200,timeBonus:100,score:1000,completedAt:at,remainingMs:50000},
    deadline:at+9000};
}

export async function touchDrag(page) {
  const cdp=await page.context().newCDPSession(page);
  const center=async locator=>{const r=await locator.boundingBox();assert(r);return {x:r.x+r.width/2,y:r.y+r.height/2};};
  return async (from,to,cancel=false) => {
    const a=await center(from),b=await center(to);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[a]});
    for(const f of [.25,.6,1])await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f}]});
    await cdp.send('Input.dispatchTouchEvent',{type:cancel?'touchCancel':'touchEnd',touchPoints:[]});
  };
}

export async function exercise(page,requests) {
  await page.evaluate(()=>{window.carryEvents=[];for(const type of ['pointerdown','pointerup','click','pointercancel']){
    document.addEventListener(type,e=>window.carryEvents.push([type,e.target.closest?.('button')?.getAttribute('aria-label'),e.pointerType]),true);
  }});
  const button = name => page.getByRole('button',{name,exact:true});
  const source = (row,n) => button('Carry '+row+' lane card '+n);
  const target = (row,n) => button('Drop carry into '+row+' lane slot '+n);
  const carries = () => requests.filter(r=>r.intent?.type==='carry');
  const drag=await touchDrag(page);
  await page.getByRole('link',{name:'Play Round 1',exact:true}).click();
  await expect(source(3,3)).toBeVisible();
  await expect(button('Confirm')).toHaveCount(0);
  await drag(source(3,3),page.locator('.drop357-label').last());
  await drag(source(3,3),target(5,1),true);
  assert.equal(carries().length,0);
  await drag(source(3,3),target(5,1));
  await expect(button('Reconnect')).toBeVisible();
  await button('Reconnect').click();
  await expect(source(5,5)).toBeEnabled();
  const first=carries().filter(c=>c.intent.items[0]===0);
  assert(first.length>=1&&first.every(c=>c.requestId===first[0].requestId));
  assert.deepEqual(first[0].intent.items,[0,2]);
  await drag(source(5,5),target(7,2));
  const undo=button('Undo carry in 7 lane slot 2');
  await expect(undo).toBeVisible();
  await undo.tap();
  await expect(target(7,2)).toBeVisible();
  // Native keyboard activation is also the two-tap fallback.
  await source(5,5).focus();await page.keyboard.press('Space');
  await target(7,2).focus();await page.keyboard.press('Enter');
  await expect(undo).toBeVisible();
  await page.reload();
  await expect(undo).toBeVisible();
  await drag(source(5,5),target(7,1));
  assert.equal(carries().filter(c=>c.intent.items[0]===1).length,0);
  await page.evaluate(()=>{
    window.ownFrames=[];window.opponentFrames=[];
    const sample=()=>{
      const pill=document.querySelector('.drop357-board .async-score-comparison [data-active=true] strong');
      const label=document.querySelector('.drop357-replay-award strong');
      const own=document.querySelector('.drop357-board .async-score-comparison [data-active=false] strong');
      if(pill&&label){
        const frame={score:Number(pill.textContent.replaceAll(',','')),label:label.textContent,
          faces:document.querySelectorAll('.drop357-slot [data-playing-card-face]').length};
        if(own)window.opponentFrames.push({...frame,own:Number(own.textContent.replaceAll(',',''))});
        else window.ownFrames.push(frame);
      }
    };
    new MutationObserver(sample).observe(document.body,{subtree:true,childList:true,attributes:true,characterData:true});
  });
  await drag(source(5,2),target(7,1));
  await expect(page.getByText('Round complete',{exact:true})).toBeVisible({timeout:14000});
  const final=carries().filter(c=>c.intent.items[0]===1);
  assert.equal(final.length,1);assert.deepEqual(final[0].intent.items,[1,1,4]);
  const actionCount=requests.filter(r=>r.op==='action').length;
  const frames=await page.evaluate(()=>window.ownFrames);
  assert(frames.length>10);assert.equal(frames[0].score,0);assert.equal(frames.at(-1).score,1000);
  assert(frames.every((f,i)=>!i||f.score>=frames[i-1].score));
  assert.deepEqual([...new Set(frames.map(f=>f.label))],['3-card hand','5-card hand','7-card hand','Time bonus','All filled','Round complete']);
  assert(frames.every(f=>f.faces===15),'all own printed cards stay visible');
  assert.equal(requests.some(r=>r.name==='delayed_review_begin'),false);
  await expect.poll(()=>requests.some(r=>r.name==='delayed_review_ack'&&r.args.p_event==='other-1'),{timeout:30000}).toBe(true);
  await expect(page.getByRole('link',{name:'Play Round 2',exact:true})).toBeVisible();
  const opponent=await page.evaluate(()=>window.opponentFrames);
  assert(opponent.length>0&&opponent.every(f=>f.own===1000));
  assert(opponent.some(f=>f.score>0&&f.score<1000)&&opponent.at(-1).score===1000);
  assert(opponent.some(f=>f.faces<15)&&opponent.some(f=>f.faces===15));
  assert.equal(requests.filter(r=>r.op==='action').length,actionCount);
  return {touch:true,keyboard:true,reloadedStage:true,recoveredCarry:true,distinctCarryCommands:2,ownFrames:frames.length,ownFinal:1000,opponentTransition:true};
}
