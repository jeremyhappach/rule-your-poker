// The browser uses a fresh fixture user from the same rollback transaction as admin-proof.
import {createServer} from 'vite'
import {resolve} from 'node:path'
import {chromium} from '@playwright/test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

export async function adminBrowser(play,actor,member){
  const aliases={
    '@/lib/arcade/client':"export async function arcadeRequest(body){const r=await fetch('/fixture'+location.search,{method:'POST',body:JSON.stringify(body)});if(!r.ok)throw Error();return r.json()}",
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
          if(req.url==='/fixture'||req.url==='/fixture?member'){
            let raw=''
            for await(const chunk of req)raw+=chunk
            try{
              const v=await play(JSON.parse(raw),req.url.endsWith('?member')?member:actor)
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
    page.setDefaultTimeout(15000)
    page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
    await page.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort())
    await page.goto('http://127.0.0.1:4206/?member',{timeout:30000})
    await page.locator('.row').first().waitFor()
    assert.equal(await page.getByRole('link',{name:'Practice'}).count(),0)
    await page.goto('http://127.0.0.1:4206/')
    await page.locator('.row').first().waitFor({timeout:3500}).catch(async e=>{
      console.log(await page.evaluate(()=>[document.body.innerText,...[...document.querySelectorAll('*')].filter(el=>el.shadowRoot).map(el=>[el.getBoundingClientRect(),el.shadowRoot.querySelector('#panel')?.textContent])]))
      throw e
    })
    assert.equal(await page.locator('.row').count(),1)
    await page.getByRole('button',{name:/Tee Off/}).tap()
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
    await page.getByRole('link',{name:'Practice',exact:true}).tap()
    await page.getByText('Choose a shot').waitFor()
    const presets=page.locator('.practice-options button')
    assert.equal(await presets.count(),17)
    await page.getByText('Try a course file').tap()
    const input=page.getByLabel('Golf course package')
    const pkg=JSON.parse(readFileSync('src/lib/hillCountry/hill-country.json','utf8'))
    pkg.name='Admin practice'
    await input.setInputFiles({name:'practice.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(pkg))})
    await page.getByRole('button',{name:'Check and tee off'}).tap()
    await tap.waitFor()
    assert.equal(await page.locator('#hvTitle').textContent(),pkg.name)
    await page.locator('#hvBack').tap()
    for(const spot of ['Tee Off','Fairway','Rough','Sand','Pitch','Good sand','Settled sand','Flat fairway','Sloped fairway','Tiered green','Downhill putt','1 ft','3 ft','10 ft','30 ft','100 ft','200 ft']){
      await page.getByRole('button',{name:spot,exact:true}).tap()
      await tap.waitFor()
      assert.equal(await page.locator('#hvTarget').isVisible(),!spot.endsWith(' ft')&&!['Tiered green','Downhill putt'].includes(spot))
      if(spot==='10 ft'){
        await tap.tap()
        await page.waitForTimeout(375)
        await tap.tap()
        await page.locator('#hvReplay').waitFor()
        await page.locator('#hvReplay').waitFor({state:'hidden'})
      }
      await page.locator('#hvBack').tap()
      await page.getByText('Choose a shot').waitFor()
    }
    await page.getByRole('link',{name:'Solo',exact:true}).tap()
    await page.locator('#hvStroke').filter({hasText:'Stroke 2'}).waitFor()
    assert.equal(await page.locator('#hvMul').innerText(),lie)
    assert.deepEqual(errors,[])
    console.log('PASS · public Arcade shell, private practice, 17 practice presets, course preview, portrait and landscape, touch swing, reload and saved lie')
  }finally{await browser.close();await app.close()}
}
