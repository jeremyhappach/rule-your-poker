// Local-only review. No session, game mutation, service key or database.
import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import {extname} from 'node:path'
import {fileURLToPath} from 'node:url'

const root=new URL('../../../../',import.meta.url)
const source=new URL('test-results/bradley/new/',root)
const files=new Map()
function add(prefix,base,names){
  for(const name of names.split(' '))files.set(prefix+name,new URL(name,base))
}
add('/',new URL('./',import.meta.url),'index.html style.css review.mjs map.mjs icon.svg')
add('/',new URL('./',import.meta.url),'classic.html classic.css classic.mjs classic-scene.mjs play.mjs route-98.json')
for(let i=1;i<=18;i++)files.set('/classic.html?hole='+i,files.get('/classic.html'))
files.set('/classic.html?tee=previous',files.get('/classic.html'))
add('/',source,'classic.json')
add('/',source,'survey.json aerial.jpg 1997.jpg')
for(let i=2;i<=19;i++)add('/',source,'guide-'+String(i).padStart(2,'0')+'.jpg')
files.set('/1998.json',new URL('src/lib/hillCountry/bradley-1998.json',root))
files.set('/course.json',new URL('../ledgestone-2025.json',import.meta.url))
for(const [folder,names] of Object.entries({
  'lib/frolf':'course.mjs historic.mjs discs.mjs specialty.mjs flight.mjs field.mjs rounds.mjs identity.mjs',
  'lib/hillCountry':'rules.mjs rounds.mjs',
  'components/frolf':'view.mjs historic.mjs mesh.mjs player.mjs woods.mjs terrainCamera.mjs',
  'components/hillCountry':'tracking.mjs'
})){
  const path='src/'+folder+'/'
  add('/'+path,new URL(path,root),names)
}
const mime={'.mjs':'text/javascript','.html':'text/html','.css':'text/css','.jpg':'image/jpeg','.json':'application/json','.svg':'image/svg+xml'}
export function server(){
  return createServer((req,res)=>{
    res.setHeader('Cache-Control','no-store')
    res.setHeader('Cross-Origin-Resource-Policy','same-origin')
    res.setHeader('Content-Security-Policy',"default-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'")
    res.setHeader('Referrer-Policy','no-referrer')
    res.setHeader('X-Content-Type-Options','nosniff')
    const fail=status=>{res.writeHead(status);res.end()}
    if(!['127.0.0.1','localhost'].includes(req.headers.host?.split(':')[0]))return fail(403)
    const file=files.get(req.url==='/'?'/index.html':req.url)
    if(req.method!=='GET'||!file)return fail(404)
    try{
      const body=readFileSync(file)
      res.setHeader('Content-Type',mime[extname(file.pathname)]+'; charset=utf-8')
      res.end(body)
    }catch{fail(404)}
  })
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  const port=Number(process.env.BRADLEY_PORT||4268)
  server().listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port+'/'))
}
