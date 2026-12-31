// Run from the repo root. Mount the real board and replay with a local
// transport and the same darts/2 vectors used in the database rollback proof.
import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {chromium,devices} from '@playwright/test'
import {scoreVisits} from './money-proof.mjs'
import {dartsMatch} from '../../server/arcade/dartsMatch.mjs'

const id=crypto.randomUUID(),matchId=crypto.randomUUID(),users=[crypto.randomUUID(),crypto.randomUUID()]
const players=[{id:users[0],name:'Morgan'},{id:users[1],name:'Casey'}]
function fixture(variant){
 const {cmds}=scoreVisits(variant)
 return {mode:'async',id,users,turn:1,visit:2,phase:'play',review:true,rules:{variant,version:'darts/2'},
  last:cmds.slice(0,3).map((c,i)=>({...c.play.shot,key:crypto.randomUUID(),seq:3+i*2})),open:[],cards:[cmds[2].play.card,null]}
}
let state=fixture('Cricket'),revision=7
const rpc=async(_,cmd)=>{
 if(cmd.p_op==='review'){
  assert.equal(cmd.p_revision,revision)
  assert.equal(state.review,true)
  state.review=false
  revision++
 }else assert.equal(cmd.p_op,'state')
 return {matchId,revision,state,side:1}
}
const vite=await createServer({server:{host:'127.0.0.1',port:4392,strictPort:true,open:false},logLevel:'error'})
await vite.listen()
const browser=await chromium.launch({channel:'msedge',headless:true})
try{
 const page=await browser.newPage({...devices['iPhone 13'],deviceScaleFactor:1})
 page.setDefaultTimeout(14000)
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
 await page.exposeFunction('request',cmd=>dartsMatch(rpc,users[1],cmd))
 await page.exposeFunction('roster',()=>players)
 await page.route('**/src/lib/arcade/client.ts*',route=>route.fulfill({contentType:'text/javascript',body:'export const arcadeRequest=window.request'}))
 await page.route('**/score-fixture',async route=>{
  const html=await vite.transformIndexHtml('/score-fixture',`
   <meta name="viewport" content="width=device-width,initial-scale=1"><div id="root"></div>
   <script type="module">
    import {createElement} from 'react'
    import {createRoot} from 'react-dom/client'
    import {DartsBoard} from '/src/components/darts/DartsMatch.tsx'
    createRoot(document.getElementById('root')).render(createElement(DartsBoard,{
     ...${JSON.stringify({id,matchId,userId:users[1]})},players:await window.roster(),onView(){},onPresented(){}
    }))
   </script>`)
  await route.fulfill({contentType:'text/html',body:html})
 })
 const url='http://127.0.0.1:4392/score-fixture'
 const ready=()=>page.getByRole('button',{name:'Start throw'}).waitFor()
 async function cricket(){
  assert.deepEqual(await page.locator('.readout strong').allTextContents(),['0','20'])
  for(const row of ['.readout','.marks']){
   assert.deepEqual(await page.locator(row+' [data-player]').allTextContents(),[players[1].name,players[0].name])
  }
  assert.deepEqual(await page.locator('.marks b').allTextContents(),[...Array(7).fill('·'),'⊗','╱',...Array(5).fill('·')])
 }
 await page.goto(url)
 await page.getByRole('button',{name:'Opponent’s throw'}).waitFor()
 await page.reload()
 const ok=page.getByRole('button',{name:'OK',exact:true})
 await ok.waitFor()
 await cricket()
 await ok.tap()
 await ready()
 await cricket()
 await page.goto('about:blank')
 await page.goto(url)
 await ready()
 await cricket()
 await page.screenshot({path:'test-results/darts/cricket-scores.png'})
 players[0].name='Morgan <b> & a long display name'
 players[1].name='Casey with a long display name'
 await page.reload()
 await ready()
 await cricket()
 for(const [width,height] of [[320,520],[375,620],[390,780],[430,850],[768,960]]){
  await page.setViewportSize({width,height})
  const info=await page.locator('#score').evaluate(score=>{
   const [a,b]=score.querySelectorAll('strong')
   return {equal:getComputedStyle(a).fontSize===getComputedStyle(b).fontSize,
    above:Math.max(a.getBoundingClientRect().bottom,b.getBoundingClientRect().bottom)<=score.querySelector('.marks').getBoundingClientRect().top,
    fits:score.scrollWidth<=score.clientWidth&&score.getRootNode().getElementById('scene').clientHeight>100}
  })
  assert.deepEqual(info,{equal:true,above:true,fits:true})
 }
 for(const variant of ['301','501']){
  state=fixture(variant)
  state.review=false
  await page.reload()
  await ready()
  assert.equal(await page.locator('.readout strong').textContent(),variant)
  assert.equal(await page.locator('.readout aside').textContent(),'Visit 1'+players[0].name+' '+(Number(variant)-99))
  assert(await page.locator('.readout').evaluate(el=>el.scrollWidth<=el.clientWidth))
 }
 assert.deepEqual(errors,[])
 console.log('PASS: Cricket replay reload, OK, re-entry, names, five sizes, X01 scores')
}finally{await browser.close();await vite.close()}
