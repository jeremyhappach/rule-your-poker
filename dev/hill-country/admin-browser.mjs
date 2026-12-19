// The browser uses a fresh fixture user from the same rollback transaction as admin-proof.
import {createServer} from 'vite'
import {resolve} from 'node:path'
import {chromium} from '@playwright/test'
import assert from 'node:assert/strict'

export async function adminBrowser(play,actor){
  const aliases={
    '@/hooks/useIsAdmin':"export const useIsAdmin=()=>({isAdmin:location.search!=='?member',loading:false})",
    '@/lib/arcade/client':"export async function arcadeRequest(body){const r=await fetch('/fixture',{method:'POST',body:JSON.stringify(body)});if(!r.ok)throw Error();return r.json()}",
    '@/components/GameplaySoundButton':"export const GameplaySoundButton=()=>null"
  }
  const app=await createServer({configFile:false,appType:'custom',server:{host:'127.0.0.1',port:4206,strictPort:true},
    esbuild:{jsx:'automatic'},resolve:{alias:{...Object.fromEntries(Object.keys(aliases).map(k=>[k,'fixture:'+k])),'@':resolve('src')}},
    plugins:[{
      name:'hill-admin-fixture',enforce:'pre',
      resolveId(source){if(source.startsWith('fixture:'))return '\0'+source.slice(8)},
      load(id){if(id[0]==='\0'&&aliases[id.slice(1)])return aliases[id.slice(1)]},
      configureServer(server){
        server.middlewares.use(async(req,res,next)=>{
          if(req.url==='/'||req.url==='/?member'){
            res.setHeader('Content-Type','text/html')
            return res.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}*{box-sizing:border-box}</style><div id="root"></div><script type="module" src="/fixture-entry.js"></script>')
          }
          if(req.url==='/fixture-entry.js'){
            const {code}=await server.transformRequest('/dev/hill-country/admin-entry.jsx')
            res.setHeader('Content-Type','text/javascript');return res.end(code)
          }
          if(req.url==='/fixture'){
            let raw=''
            for await(const chunk of req)raw+=chunk
            try{
              const v=await play(JSON.parse(raw),actor)
              res.setHeader('Content-Type','application/json')
              res.end(JSON.stringify(v))
            }catch(e){console.log(e.message);res.statusCode=403;res.end()}
            return
          }
          next()
        })
      }
    }]})
  await app.listen()
  const browser=await chromium.launch({channel:'msedge',headless:true})
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
    const errors=[]
    page.setDefaultTimeout(8000)
    page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
    await page.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort())
    await page.goto('http://127.0.0.1:4206/?member')
    await page.getByText('This game is unavailable.').waitFor()
    assert.equal(await page.locator('#hvGame').count(),0)
    await page.goto('http://127.0.0.1:4206/')
    await page.locator('.row').first().waitFor({timeout:3500}).catch(async e=>{
      console.log(await page.evaluate(()=>[document.body.innerText,...[...document.querySelectorAll('*')].filter(el=>el.shadowRoot).map(el=>[el.getBoundingClientRect(),el.shadowRoot.querySelector('#panel')?.textContent])]))
      throw e
    })
    assert.equal(await page.locator('.row').count(),1)
    await page.locator('.row').first().tap()
    const tap=page.locator('#hvTap')
    await tap.waitFor()
    const scene=page.locator('#hvTall')
    await scene.evaluate(el=>el.decode())
    assert.ok(await scene.evaluate(el=>el.naturalWidth>0))
    for(const [width,height] of [[320,568],[844,390],[390,844]]){
      await page.setViewportSize({width,height})
      const rect=await tap.boundingBox()
      assert.ok(rect.height>=44&&rect.y>=0&&rect.y+rect.height<=height+1,'Tap fits '+JSON.stringify(rect))
    }
    await tap.tap();await page.waitForTimeout(900);await tap.tap();await page.waitForTimeout(1190);await tap.tap()
    await page.locator('#hvStroke').filter({hasText:'Stroke 2'}).waitFor()
    const lie=await page.locator('#hvMul').innerText()
    await page.reload()
    await page.locator('#hvStroke').filter({hasText:'Stroke 2'}).waitFor()
    assert.equal(await page.locator('#hvMul').innerText(),lie)
    assert.deepEqual(errors,[])
    console.log('PASS · non-admin denial, admin-only Arcade shell, portrait and landscape, touch swing, reload')
  }finally{await browser.close();await app.close()}
}
