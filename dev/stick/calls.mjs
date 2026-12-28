// node dev/stick/calls.mjs — touch the real controls with local transport only.
import assert from 'node:assert/strict'
import {withTables} from './browser.mjs'
import {describe,play,rack,version} from '../../src/lib/stick/engine.mjs'

const seed='00112233'
const before={...rack(seed),groups:['SOLIDS','STRIPES'],breaking:false,hand:null}
const cases=[
 ['bank',['top rail'],[7,'T']],
 ['direct',[],[7]],
 ['kick',['Start at cue','top rail','Ball 7'],['T',7]],
 ['combination',['Start at cue','Ball 1','Ball 7'],[1,7]],
 ['first ball shortcut',['Ball 1','Ball 7'],[1,7]],
 ['carom',['Off','Ball 1'],[7,'o1']],
 ['multi-rail',['Ball 7','top rail','right rail','Undo','left rail','top rail','bottom rail','right rail'],[7,'T','L','T','B','R']],
]

async function service(client,actor,mode,id,cmd){
 const {view}=client
 if(cmd.op==='state')return view
 if(cmd.op==='submit'){
  assert.equal(mode,'async')
  assert(view.submit)
  assert.equal(cmd.seq,view.seq)
  return {...view,seq:view.seq+1,visit:view.visit+1,turn:1,waiting:true,submit:false,replay:[],watched:0,shots:0}
 }
 assert.equal(cmd.op,'play')
 assert.equal(cmd.seq,view.seq)
 const {board,label,pass,won}=play(before,0,cmd.input,seed)
 const delivery={actor,before,input:cmd.input,key:cmd.requestId,board,label}
 client.view={...view,board,seq:view.seq+1,shots:1,delivery,submit:mode==='async'&&(pass||won!==null)}
 return client.view
}

await withTables(service,async({page,btn,shot,sent})=>{
 for(const mode of ['async','live'])for(const [kind,taps,route] of cases){
  const asyncMode=mode==='async',matchId=asyncMode?'match':undefined
  const client={view:{version,id:'rack',matchId,mode,seq:8,turn:0,side:0,visit:3,board:before,shots:0,stake:5,
   watched:asyncMode?1:0,replay:asyncMode?[{actor:'other',label:'Wrong pocket or route'}]:[]}}
  const start=sent.length
  const p=await page('me',mode,'rack',matchId,client)
  if(kind==='multi-rail')await p.setViewportSize({width:320,height:568})
  const tap=name=>btn(p,name).tap()
  const expected={ball:7,pocket:5,route}
  const initial=await p.locator('.stick-frame').boundingBox()
  await tap('Shoot');await tap('Call shot');await tap('Ball 7');await tap('bottom right')
  if(taps.length)await tap('Add route')
  for(const name of taps)await tap(name)
  assert.equal(await p.locator('.stick-status').textContent(),describe(expected))
  assert.equal(await p.locator('.stick-gold').count(),1)
  await tap('Confirm call')
  assert.equal(await p.getByRole('dialog').count(),0)
  assert(await btn(p,'Pull down for power').isEnabled())
  assert.deepEqual(sent.slice(start).map(c=>c.op),['state'])
  assert.deepEqual(await p.locator('.stick-frame').boundingBox(),initial)
  await tap('Explore');await tap('Zoom in');await tap('Return')
  assert.deepEqual(await p.locator('.stick-frame').boundingBox(),initial)
  await tap('Shoot')
  assert.deepEqual(await p.locator('.stick-frame').boundingBox(),initial)
  await tap('Fine aim left')
  await shot(p)
  if(asyncMode)await btn(p,'Back to Lobby').waitFor()
  else await btn(p,'Explore').waitFor()
  const commands=sent.slice(start)
  assert.deepEqual(commands.map(c=>c.op),asyncMode?['state','play','submit']:['state','play'])
  assert.deepEqual(commands[1].input.call,expected)
  await p.close()
  console.log('PASS',mode,kind,JSON.stringify(expected))
 }
})
