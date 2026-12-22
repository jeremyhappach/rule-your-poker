// Loopback-only, disposable Links Practice. No Supabase credentials, scores,
// multiplayer or persistent sessions. Serve only this review's allowlisted files.
import {createServer} from 'node:http'
import {randomBytes,randomUUID} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {validate} from '../../../server/hillCountry/import.mjs'
import {exercise} from '../../../server/hillCountry/practice.mjs'
import {mount} from '../../../server/hillCountry/import.mjs'
import {practiceNine} from './round.mjs'

const here=path=>new URL(path,import.meta.url)
const read=path=>readFileSync(here(path))
const dir='../../../src/components/hillCountry/'
const pack=JSON.parse(read('hole-1.json'))
validate(pack)
const user=randomUUID(),key=randomBytes(32)
const nine=practiceNine(user)
const game=read(dir+'index.html').toString()
  .replace('id="hillview"','id="study"').replace('href="/tee.png"','href="data:,"')
  .replace('src="/client.mjs"','src="/practice-entry.mjs"')
const files=new Map()
for(const file of ['nine.html','nine.mjs','NAIP-front.png'])files.set('/'+file,here(file))
for(const file of ['review.html','review.mjs','scene.mjs','practice-entry.mjs','prairie-sky.png','canopy.png','NAIP-2019.png']){
  files.set('/'+file,here(file))
}
for(const file of ['client','selection','card','art','camera','contours','course','gestures','impact','landscape','swing','tracking']){
  files.set('/src/components/hillCountry/'+file+'.mjs',here(dir+file+'.mjs'))
}
files.set('/src/lib/hillCountry/rounds.mjs',here('../../../src/lib/hillCountry/rounds.mjs'))
files.set('/src/lib/frolf/identity.mjs',here('../../../src/lib/frolf/identity.mjs'))
files.set('/play.css',here(dir+'play.css'))
files.set('/src/lib/hillCountry/rules.mjs',here('../../../src/lib/hillCountry/rules.mjs'))
files.set('/preview-audio.mjs',here('../preview-audio.mjs'))
for(const audio of ['announcer.wav','ball-in-cup.wav','duff.wav','birdie.flac','bogey.flac','double-bogey.flac',
  'impact-clean.flac','impact-duff.flac','impact-putt.flac','par.flac']){
  files.set('/ptown-links/'+audio,here('../../../public/ptown-links/'+audio))
}
files.set('/ptown-links/mount-hawley-geometry.json',here('../../../public/ptown-links/mount-hawley-geometry.json'))
const mime={mjs:'text/javascript',json:'application/json',png:'image/png',html:'text/html; charset=utf-8',
  css:'text/css',wav:'audio/wav',flac:'audio/flac'}
const port=Number(process.env.HAWLEY_PORT??4177)
const origin='http://127.0.0.1:'+port
createServer(async(req,res)=>{
  const reply=(code,type,content)=>{
    res.writeHead(code,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',
      'Cross-Origin-Resource-Policy':'same-origin','X-Frame-Options':'DENY'})
    res.end(content)
  }
  try{
    if(req.headers.host!==origin.slice(7))return reply(403,'text/plain','Local preview only')
    const {pathname}=new URL(req.url,origin)
    if(req.method==='POST'&&['/exercise','/nine'].includes(pathname)&&req.headers.origin===origin){
      let raw=''
      req.setEncoding('utf8')
      for await(const part of req){
        raw+=part
        if(raw.length>260000)return reply(413,'text/plain','Card too large')
      }
      const body=JSON.parse(raw)
      if(pathname==='/nine')return reply(200,mime.json,JSON.stringify(nine(body)))
      if(body.op==='preview')body.package=pack
      else if(!['begin','finish','read'].includes(body.op))throw Error('Preview only')
      const card=exercise(user,{...body,practice:true},key,Date.now())
      return reply(200,mime.json,JSON.stringify(card))
    }
    if(req.method==='GET'){
      if(['/front','/back'].includes(pathname))return reply(200,mime.html,readFileSync(here('nine.html')))
      if(pathname==='/course.json')return reply(200,mime.json,JSON.stringify(mount))
      if(['/play','/club','/examples'].includes(pathname))return reply(200,mime.html,game)
      const file=files.get(pathname==='/'?'/review.html':pathname)
      if(file)return reply(200,mime[file.pathname.split('.').at(-1)],readFileSync(file))
    }
    reply(404,'text/plain','Unknown preview resource')
  }catch(err){
    console.warn(err.message)
    reply(400,'text/plain','Invalid practice request')
  }
}).listen(port,'127.0.0.1',()=>console.log('Mount Hawley Practice '+origin))
