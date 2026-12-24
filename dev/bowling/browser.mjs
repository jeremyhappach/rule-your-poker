import {strict as assert} from 'node:assert'
import {browserCheck} from '../throw-practice/browser.mjs'
await browserCheck({
  port:4231,game:'bowling',
  async inspect(p) {
    await p.tap('#start',{position:{x:50,y:19}})
    await p.tap('#line',{position:{x:65,y:20}})
    assert.notEqual(await p.inputValue('#start'),'6')
    assert.notEqual(await p.inputValue('#line'),'2')
  },
  async trigger(p) {
    await p.tap('#action')
    await p.waitForTimeout(370)
    await p.tap('#action')
    await p.waitForTimeout(300)
    await p.tap('#action')
  },
})
