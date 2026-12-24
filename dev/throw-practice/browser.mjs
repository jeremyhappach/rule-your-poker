import {strict as assert} from 'node:assert'
import {chromium,devices} from '@playwright/test'

// Exercise real touch events and the private server, including a second isolated browser context.
export async function browserCheck({port, game, trigger, inspect}) {
  const browser = await chromium.launch({channel:'msedge'})
  const errors = []
  const page = async url => {
    const p = await browser.newPage({...devices['iPhone 13'],deviceScaleFactor:1})
    p.setDefaultTimeout(15500)
    p.on('pageerror',e=>errors.push(e.message))
    p.on('console',m=>{if (m.type()==='error') errors.push(m.text())})
    await p.goto(url)
    await p.waitForSelector('#action:enabled')
    return p
  }
  const checkButton = (p,text) => p.waitForFunction(t=>document.querySelector('#action').textContent===t,text)
  async function shot(p) {
    const reply = p.waitForResponse(r=>r.request().method()==='POST' && r.request().postDataJSON().op==='throw')
    await trigger(p)
    const response = await reply
    assert.equal(response.status(),200)
    const view = await response.json()
    await checkButton(p,'Skip')
    await p.tap('#action')
    return view
  }
  try {
    const host = await page('http://127.0.0.1:'+port+'/')
    await host.tap('#sound')
    await host.tap('#fast')
    await inspect(host)
    for (const [width,height] of [[320,568],[375,667],[390,844],[430,932]]) {
      await host.setViewportSize({width,height})
      const size = await host.evaluate(()=>{
        const rect = selector=>document.querySelector(selector).getBoundingClientRect()
        return {width:document.documentElement.scrollWidth, height:document.documentElement.scrollHeight,
          play:rect('#scene').height, bottom:rect('#action').bottom}
      })
      assert.ok(size.play>=188 && size.width===width && size.height===height && size.bottom<=height,JSON.stringify(size))
      await host.screenshot({path:'test-results/'+game+'/'+width+'.png'})
    }
    const first = await shot(host)
    assert.equal(first.seq,1)
    await host.reload()
    await host.waitForSelector('#action:enabled')
    assert.equal(await host.getAttribute('#sound','aria-pressed'),'false')
    assert.equal(await host.getAttribute('#fast','aria-pressed'),'true')
    assert.equal((await shot(host)).seq,2)
    await host.tap('#fast')
    await host.tap('#menu')
    await host.tap('#sealed')
    await host.waitForSelector('#guest[href]')
    const url = await host.getAttribute('#guest','href')
    await host.tap('#resume')
    const other = await page(url)
    async function turn(p,last) {
      for (let i=0;i<3;i++) {
        const v = await shot(p)
        if (v.sealed || !v.open.length) {
          assert.equal(v.waiting,!last)
          assert.equal(!!v.review,last)
          return v
        }
      }
      assert.fail('Turn did not advance')
    }
    const sealed = await turn(host,false)
    await checkButton(host,'Game menu')
    const paired = await turn(other,true)
    assert.deepEqual(paired.review,sealed.open)
    await checkButton(host,'Skip')
    await host.tap('#action')
    await checkButton(other,'Skip')
    await other.tap('#action')
    await host.tap('#menu')
    await host.tap('#replay')
    await checkButton(host,'OK')
    await host.tap('#action')
    await host.waitForSelector('#controls:not([inert])')
    assert.deepEqual(errors,[])
    console.log(game+' touch controls, four portrait sizes, reload, mute, fast, sealed review, skip and OK passed')
  } finally { await browser.close() }
}
