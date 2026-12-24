import {createServer} from 'node:http'
import {isIPv4} from 'node:net'
import {mkdirSync, readFileSync} from 'node:fs'
import {practiceStore} from './store.mjs'

export function serve(game, port, files) {
  const root = new URL('../../', import.meta.url)
  const dir = new URL('test-results/'+game.id+'/', root)
  mkdirSync(dir, {recursive:true})
  const store = practiceStore(game, new URL('practice.sqlite', dir))
  const bind = process.env.PRACTICE_BIND || '127.0.0.1'
  if (!isIPv4(bind) || !/^(127\.0\.0\.1$|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(bind)) {
    throw Error('Use an explicit private IPv4 address')
  }
  const routes = new Map()
  for (const name of ['index.html','practice.css','app.mjs', 'meter.mjs']) {
    routes.set(name === 'index.html' ? '/' : '/'+name, new URL(name, import.meta.url))
  }
  for (const path of [...files,'src/components/hillCountry/tracking.mjs','src/lib/hillCountry/rules.mjs',
    'src/lib/canonicalShell/compactGameplayHeader.css','src/assets/audio/peg-wood.wav',
    'src/assets/audio/dice-land.wav','src/assets/audio/chip-single.wav']) {
    routes.set('/'+path, new URL(path, root))
  }
  const types = {mjs:'text/javascript', html:'text/html; charset=utf-8', css:'text/css', wav:'audio/wav'}
  const waiting = new Map()
  const server = createServer(async (req,res) => {
    res.setHeader('Cache-Control','no-store')
    res.setHeader('Referrer-Policy','no-referrer')
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'")
    const fail = status => {res.writeHead(status); res.end()}
    const host = req.headers.host
    if (host !== bind+':'+port && host !== 'localhost:'+port) return fail(403)
    const file = routes.get(req.url)
    if (req.method === 'GET' && file) {
      res.setHeader('Content-Type',types[file.pathname.split('.').at(-1)])
      const data = readFileSync(file)
      return res.end(req.url === '/' ? data.toString().replaceAll('GAME_ID',game.id) : data)
    }
    if (req.method !== 'POST' || req.url !== '/practice') return fail(404)
    if (req.headers.origin !== 'http://'+host || req.headers['content-type'] !== 'application/json') return fail(403)
    try {
      let raw = ''
      for await (const chunk of req) {
        raw += chunk
        if (raw.length > 2048) return fail(413)
      }
      const cmd = JSON.parse(raw)
      const watch = cmd.op === 'watch'
      const state = store.request(watch ? {...cmd, op:'read'} : cmd)
      res.setHeader('Content-Type','application/json')
      // One pending read per waiting tab. Wake it on a committed turn, including
      // the case where the rival finished before the tab connected.
      if (watch && state.waiting) {
        const listeners = waiting.get(cmd.id) ?? new Set()
        waiting.set(cmd.id, listeners)
        const notify = () => res.end(JSON.stringify(store.request({...cmd, op:'read'})))
        listeners.add(notify)
        res.on('close', () => {
          listeners.delete(notify)
          if (!listeners.size) waiting.delete(cmd.id)
        })
        return
      }
      if (cmd.op === 'throw' && (state.waiting || state.result || (!state.open.length && state.mode === 'sealed'))) {
        for (const notify of waiting.get(cmd.id) ?? []) notify()
      }
      res.end(JSON.stringify(state))
    } catch {
      fail(409)
    }
  })
  server.listen(port, bind, () => console.log('http://'+bind+':'+port+'/'))
  return server
}
