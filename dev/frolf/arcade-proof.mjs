import {readFileSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {chromium,devices} from '@playwright/test'
import {createServer} from 'vite'
import assert from 'node:assert/strict'
import {hillArcade} from '../../server/hillCountry/arcade.mjs'

const database=process.env.LINKS_TEST_DB
assert.match(database,/^links_table_20261221_[0-9]+$/)
const {default:pg}=await import(pathToFileURL(process.env.PTOWN_LOCAL_PG))
const db=new pg.Client({host:'127.0.0.1',port:15439,user:'tri_test',database})
const user=randomUUID()
const rpc=async(name,args)=>{
 assert.equal(name,'arcade_hill_country')
 return (await db.query('select public.arcade_hill_country($1,$2,$3,$4,$5,$6,$7) v',
  ['p_actor','p_action','p_run','p_version','p_revision','p_state','p_expiry'].map(k=>args[k]))).rows[0].v
}
const fixtures={
 '@/hooks/useAuthGuard':"export const useAuthGuard=()=>({isReady:true,user:{id:'fixture'}})",
 '@/lib/arcade/lobbyLayoutClient':"export const loadLobbyLayout=async()=>({revision:1,layout:{originals:[],other:[]}})",
 '@/lib/arcade/artwork':"export * from '/src/lib/arcade/artwork.ts';export const loadArtwork=async()=>[]",
 '@/lib/arcade/client':"export async function arcadeRequest(body){const r=await fetch('/fixture',{method:'POST',body:JSON.stringify(body)});if(!r.ok)throw Error('Request rejected');return r.json()}"
}
const app=await createServer({configFile:false,appType:'custom',server:{host:'127.0.0.1',port:4236,strictPort:true},
 esbuild:{jsx:'automatic'},resolve:{alias:{...Object.fromEntries(Object.keys(fixtures).map(k=>[k,'fixture:'+k])),'@':resolve('src')}},
 plugins:[{name:'frolf-test',enforce:'pre',resolveId(source){if(source.startsWith('fixture:'))return '\0'+source.slice(8)},
 load(id){if(id.startsWith('\0'))return fixtures[id.slice(1)]},
 configureServer(server){
  server.middlewares.use(async(req,res,next)=>{
   if(req.url==='/arcade'||req.url==='/arcade/frolf'||req.url.startsWith('/arcade/frolf/run/')){
    res.setHeader('Content-Type','text/html')
    return res.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}*{box-sizing:border-box}</style><div id="root"></div><script type="module" src="/dev/frolf/arcade-entry.jsx"></script>')
   }
   if(req.url==='/fixture'){
    let raw=''
    for await(const chunk of req)raw+=chunk
    try{
     const v=await hillArcade(rpc,user,JSON.parse(raw))
     res.setHeader('Content-Type','application/json')
     res.end(JSON.stringify(v))
    }catch(e){console.log(e.message,e.where);res.statusCode=403;res.end()}
    return
   }
   next()
  })
 }
 }]})
const browser=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader']})
try{
 await db.connect()
 await db.query('begin')
 for(const name of ['20261221213037_links_mount_hawley_front','20261221223645_links_mount_hawley_rounds','20261222015502_frolf_bradley_rounds'])
  await db.query(readFileSync('supabase/migrations/'+name+'.sql','utf8').replaceAll('\r',''))
 await db.query('insert into auth.users(id) values($1)',[user])
 await db.query('insert into public.account_access(user_id,enabled,ever_enabled) values($1,true,true) on conflict(user_id) do update set enabled=true,ever_enabled=true',[user])
 await db.query("insert into public.profiles(id,username,is_active) values($1::uuid,'Disc '||$1::uuid::text,true) on conflict(id) do update set is_active=true",[user])
 await app.listen()
 const page=await browser.newPage({...devices['iPhone 13'],deviceScaleFactor:1})
 page.setDefaultTimeout(12000)
 page.on('pageerror',e=>console.log('runtime',e.message))
 page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,120))})
 const at=id=>page.locator('#'+id)
 const lobby='http://127.0.0.1:4236/arcade/frolf'
 await page.goto('http://127.0.0.1:4236/arcade')
 const tile=page.getByRole('link',{name:'P-Town Frolf leaderboard'})
 await tile.waitFor()
 if(process.env.FROLF_TILE_CAPTURE)await tile.locator('..').screenshot({path:process.env.FROLF_TILE_CAPTURE})
 await tile.tap()
 await page.waitForURL(lobby)
 const created=page.waitForResponse(r=>r.url().endsWith('/fixture')&&r.request().postDataJSON().op==='create')
 await page.getByText('Play Bradley Park').tap()
 const run=lobby+'/run/'+(await (await created).json()).id
 await page.waitForURL(run,{timeout:3500})
 await at('skip').tap()
 await at('action').waitFor()
 assert.match(await at('distance').innerText(),/274/)
 await at('explore').tap()
 await at('landing').tap()
 await at('return').tap()
 await at('zoom').tap()
 await at('zoom').tap()
 await page.setViewportSize({width:844,height:390})
 await at('switch').tap()
 for(const id of ['action','scene','discChoice','handChoice']){
  const box=await at(id).boundingBox()
  console.log(id,box)
  assert(box&&box.y>=0&&box.y+box.height<=391&&box.height>10)
 }
 await page.setViewportSize({width:390,height:844})
 await at('switch').tap()
 await at('action').tap()
 await page.getByText('Lock power',{exact:true}).waitFor()
 await page.waitForTimeout(600)
 await at('action').tap()
 await page.waitForTimeout(840)
 await at('action').tap()
 await at('next').waitFor({timeout:20000})
 await at('next').tap()
 const remaining=await at('distance').innerText()
 await page.reload()
 await at('action').waitFor()
 assert.equal(await at('skip').isVisible(),false)
 assert.equal(await at('distance').innerText(),remaining)
 await at('club').tap()
 await page.waitForURL(lobby)
 await page.getByText(/Resume ·/).tap()
 await page.waitForURL(run)
 await at('action').waitFor()
 assert.equal(await at('distance').innerText(),remaining)
 assert.equal(await at('count').innerText(),'2')
 console.log('PASS Arcade tile, start, portrait, landscape, explore, throw, reload, resume',remaining)
}finally{
 await browser.close()
 await app.close()
 await db.query('rollback')
 await db.end()
}
