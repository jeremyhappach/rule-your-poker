// Private, unranked Arcade playtest. Only serve allowlisted game assets.
// The invitation stays in the URL fragment until exchanged for a device cookie.
import {createServer} from 'node:http'
import {randomBytes} from 'node:crypto'
import {mkdirSync,readFileSync} from 'node:fs'
import {networkInterfaces} from 'node:os'
import {practiceStore} from '../../server/frolf/practice.mjs'

const port=Number(process.env.FROLF_PORT||4219)
const bind=process.env.FROLF_BIND||'127.0.0.1'
const base=new URL('../../',import.meta.url)
const dir=new URL('test-results/frolf/',base)
mkdirSync(dir,{recursive:true})
const store=practiceStore(new URL('practice.sqlite',dir))
const invites=randomBytes(24).toString('hex')
const devices=new Set()
const files=new Map()
function allow(path,names){
  for(const file of names.split(' '))files.set('/'+path+file,new URL(path+file,base))
}
allow('src/lib/frolf/','course.mjs specialty.mjs flight.mjs throws.mjs field.mjs rounds.mjs identity.mjs discs.mjs historic.mjs')
allow('src/components/frolf/','play.css comparison.mjs range.mjs rangeView.mjs private.mjs play.mjs projection.mjs sound.mjs view.mjs player.mjs mesh.mjs woods.mjs terrainCamera.mjs scorecard.mjs bags.mjs discStamp.mjs tilt.mjs tiltDefaults.mjs flightPreview.mjs historic.mjs')
allow('src/components/hillCountry/','tracking.mjs gestures.mjs contours.mjs impact.mjs puttDots.mjs')
allow('src/lib/hillCountry/','rules.mjs rounds.mjs')
for(const clip of ['birdie','par','bogey','double-bogey']){
  files.set('/ptown-links/'+clip+'.flac',new URL('public/ptown-links/'+clip+'.flac',base))
}
files.set('/arcade/frolf',new URL('src/components/frolf/index.html',base))
const mime={mjs:'text/javascript',css:'text/css',html:'text/html',flac:'audio/flac'}
const allowed=new Set(['localhost',bind,'127.0.0.1',...Object.values(networkInterfaces()).flat().map(i=>i.address)])
const server=createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'")
  function fail(status){res.writeHead(status);res.end()}
  if(!allowed.has(req.headers.host?.split(':')[0]))return fail(403)
  const file=files.get(req.url)
  if(req.method==='GET'&&file){
    try{
      const data=readFileSync(file)
      res.setHeader('Content-Type',mime[file.pathname.split('.').at(-1)])
      return res.end(data)
    }catch{return fail(404)}
  }
  if(req.method!=='POST'||req.url!=='/practice')return fail(404)
  if(req.headers.origin!=='http://'+req.headers.host||req.headers['content-type']!=='application/json')return fail(403)
  try{
    let raw=''
    for await(const chunk of req){
      raw+=chunk
      if(raw.length>2048)return fail(413)
    }
    const {invite,...cmd}=JSON.parse(raw)
    let owner=req.headers.cookie?.match(/(?:^|; )frolf=([a-f0-9]{48})(?:;|$)/)?.[1]
    if(!devices.has(owner)){
      if(invite!==invites||cmd.op!=='read')return fail(403)
      owner=randomBytes(24).toString('hex')
      devices.add(owner)
      res.setHeader('Set-Cookie','frolf='+owner+'; HttpOnly; SameSite=Strict; Path=/practice')
    }
    res.setHeader('Content-Type','application/json')
    res.end(JSON.stringify(store.request(owner,cmd)))
  }catch{return fail(409)}
})
server.listen(port,bind,()=>{
  console.log('http://'+bind+':'+port+'/arcade/frolf#'+invites)
  if(bind==='0.0.0.0')console.log('Use the computer’s private Wi-Fi address on your phone or 127.0.0.1 on this computer.')
})
