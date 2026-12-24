import {strict as assert} from 'node:assert'
import {browserCheck} from '../throw-practice/browser.mjs'
await browserCheck({
  port:4232,game:'darts',
  async inspect(p) {
    await p.tap('#variant')
    await p.getByText('Cricket',{exact:true}).tap()
    await p.tap('#solo')
    await p.waitForSelector('.marks')
    await p.tap('#scene')
    assert.equal(await p.textContent('#target'),'Bull')
    await p.tap('[aria-label="Aim right"]')
  },
  async trigger(p) {
    await p.tap('#action')
    await p.waitForTimeout(610)
    await p.tap('#action')
  },
})
