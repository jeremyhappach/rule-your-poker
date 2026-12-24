import {createServer} from 'node:http'
import {readFileSync,readdirSync} from 'node:fs'
import {isIPv4} from 'node:net'
import {networkInterfaces} from 'node:os'
import {randomUUID} from 'node:crypto'
import {session} from './session.mjs'
import {throwMedia} from '../../src/lib/arcade/throwMedia.mjs'

const port=Number(process.env.PREVIEW_PORT||4248)
const wifi=process.argv[2]
const hosts=['127.0.0.1']
if(wifi){
  if(!isIPv4(wifi)||!(/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(wifi))||
     !Object.values(networkInterfaces()).flat().some(i=>i.address===wifi))throw Error('Choose a private local interface')
  hosts.push(wifi)
}
const base='test-results/throw-tuning/site/'
const files=new Map()
const types={html:'text/html; charset=utf-8',js:'text/javascript',css:'text/css',woff2:'font/woff2'}
const index=readFileSync(base+'dev/throw-tuning/index.html')
for(const name of readdirSync(base+'assets')){
  const type=types[name.split('.').at(-1)]
  if(type)files.set('/assets/'+name,{type,body:readFileSync(base+'assets/'+name)})
}
for(const asset of Object.values(throwMedia))files.set('/api/arcade?linksAsset='+asset.key,
  {type:asset.type,body:readFileSync(asset.path)})
const sessions=new Map()
const cookie='ptown-tuning-'+port
function serve(host){
  const origin='http://'+host+':'+port
  const server=createServer(async(req,res)=>{
    res.setHeader('Referrer-Policy','no-referrer')
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('Cache-Control','no-store')
    res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'")
    const fail=status=>{res.writeHead(status);res.end()}
    if(req.headers.host!==host+':'+port || (host!==hosts[0] &&
       !req.socket.remoteAddress.startsWith(host.slice(0,host.lastIndexOf('.')+1))))return fail(403)
    const path=req.url.split('?')[0]
    const sid=req.headers.cookie?.split('; ').find(c=>c.startsWith(cookie+'='))?.slice(cookie.length+1)
    if(req.method==='GET'){
      const file=files.get(req.url)
      if(file){res.setHeader('Content-Type',file.type);return res.end(file.body)}
      if(!/^\/(arcade(\/(bowling|darts)(\/run\/[a-f0-9-]{36})?)?)?$/.test(path))return fail(404)
      if(!sessions.has(sid)){
        if(sessions.size>=32)return fail(503)
        const id=randomUUID()
        sessions.set(id,session())
        res.setHeader('Set-Cookie',cookie+'='+id+'; Path=/; HttpOnly; SameSite=Strict')
      }
      res.setHeader('Content-Type',types.html)
      return res.end(index)
    }
    if(req.method!=='POST'||req.url!=='/api/arcade'||req.headers.origin!==origin||
       !sessions.has(sid)||req.headers['content-type']!=='application/json')return fail(403)
    res.setHeader('Content-Type','application/json')
    try{
      let raw=''
      for await(const chunk of req){
        raw+=chunk
        if(raw.length>2048)return fail(413)
      }
      res.end(JSON.stringify(sessions.get(sid).request(JSON.parse(raw))))
    }catch(e){
      res.statusCode=409
      res.end(JSON.stringify({error:e.message==='arcade:not_found'?e.message:'arcade:stale_action'}))
    }
  })
  server.listen(port,host,()=>console.log('Preview '+origin+'/arcade'))
}
hosts.forEach(serve)
