// Build a portable copy of the in-game comparison, then exercise every preset.
import {build} from 'esbuild'
import {mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from '@playwright/test'
import assert from 'node:assert/strict'
import {scenes} from '../../src/components/frolf/range.mjs'

const dir=resolve('test-results/frolf')
mkdirSync(dir,{recursive:true})
const file=resolve(dir,'Frolf-flight-comparison.html')
const {outputFiles}=await build({stdin:{contents:`
import {mountComparison} from './src/components/frolf/comparison.mjs'
mountComparison(document.querySelector('section'))`,resolveDir:process.cwd()},
  format:'iife',bundle:true,write:false,minify:true})
writeFileSync(file,`<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>P-Town Frolf · Compare flights</title>
<style>body{background:#091f20;color:#f2faf6;font:16px system-ui;padding:0 12px;margin:0 auto;max-width:960px}
h1{letter-spacing:-.04em;margin:12px 0 18px}small{display:block;font:bold 13px system-ui;letter-spacing:.14em;color:#cbfa71}
section{margin-bottom:24px}</style><main><h1><small>P-TOWN FROLF</small>Compare flights</h1>
<section></section></main><script>${outputFiles[0].text}</script></html>`)
const browser=await chromium.launch({channel:'msedge'})
try{
  const page=await browser.newPage({viewport:{width:1100,height:910}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto(pathToFileURL(file).href)
  await page.locator('#play').click()
  for(const name of Object.keys(scenes)){
    await page.locator('#scene').selectOption(name)
    const time=page.locator('#time')
    await time.evaluate((el,n)=>{el.value=n;el.dispatchEvent(new Event('input'))},name==='tree'?1550:2300)
    assert.equal(await page.locator('#lines button').count(),name==='stability'?2:4)
    if(['tree','fairway','stability'].includes(name))await page.screenshot({path:dir+'/'+name+'.png',fullPage:true})
  }
  await page.setViewportSize({width:375,height:812})
  await page.locator('#scene').selectOption('side')
  await page.locator('#wind').selectOption('3')
  await page.locator('#mold').selectOption('xclone')
  await page.locator('#lines button').first().click()
  await page.locator('#power').press('ArrowLeft')
  await page.locator('nav button').last().click()
  assert.match(await page.locator('#percent').innerText(),/99%/)
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  await page.screenshot({path:dir+'/phone.png',fullPage:true})
  assert.deepEqual(errors,[])
  console.log('PASS 12 comparison scenarios and phone controls',file)
}finally{await browser.close()}
