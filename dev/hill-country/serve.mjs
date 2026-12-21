import {createServer} from 'node:http'
import {randomUUID} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {networkInterfaces} from 'node:os'
import {database} from './database.mjs'
import {practice} from './practice.mjs'
import {check} from '../../src/lib/hillCountry/rules.mjs'
import {apply,create,recover,due,digest,summary,token,view,uid} from '../../server/hillCountry/game.mjs'

const db=database(process.env.GOLF_DATABASE), port=Number(process.env.GOLF_PORT||4198)
await db.init()
const peers=new Map(), alarms=new Map()
const gate=process.env.GOLF_DOOR||token()
check(/^[0-9a-f]{48}$/.test(gate),'Invalid playtest invitation')
if(!process.env.GOLF_DOOR)console.log('Private entry: http://'+(process.env.GOLF_BIND||'127.0.0.1')+':'+port+'/#gate='+gate)
const lock=new Map()
function serial(key,fn){
  const task=(lock.get(key)||Promise.resolve()).catch(()=>{}).then(fn)
  lock.set(key,task)
  return task.finally(()=>{if(lock.get(key)===task)lock.delete(key)})
}
function notify(s,user,was){
  for(const u of s.users){
    if(s.mode==='async'&&u!==user&&was===s.phase)continue
    peers.get(u)?.forEach(p=>p.write('data: change\n\n'))
  }
}
function schedule(id,time){
  clearTimeout(alarms.get(id));alarms.delete(id)
  if(time!==null)alarms.set(id,setTimeout(()=>serial(id,()=>load(id)).catch(()=>schedule(id,Date.now()+2000)),Math.max(time-Date.now(),1)))
}
async function commit(s,rev,user,was){
  check(await db.save(s,rev),'Concurrent update')
  schedule(s.id,due(s));notify(s,user,was)
}
async function load(id) {
  const row=await db.read(id)
  if(!row)return
  const {s,rev}=row,was=s.phase
  const progress=s.cards.map(c=>c.shots.length)
  if(recover(s,Date.now())){
    await commit(s,rev,null,was)
    // A missed swing resolves even when the initiating tab is gone. Wake only that
    // player's devices while the other card is still sealed.
    if(s.mode==='async'&&s.phase==='play'){
      s.cards.forEach((c,i)=>{
        if(c.shots.length!==progress[i])notify(s,s.users[i],was)
      })
    }
    row.rev++
  }else schedule(id,due(s))
  return row
}
for(const [id,time] of await db.timers())schedule(id,time)
async function handle(user,r){
  if(r.op==='lobby'){
    const courses=await db.courses()
    return {courses:courses.map(c=>({id:c.id,name:c.name,hash:c.hash,tees:c.holes[0].tees,pins:c.holes[0].pins.length})),
      games:(await db.games(user)).map(s=>summary(s,user))}
  }
  check(uid(r.id))
  return serial(r.id,async()=>{
    let row=await load(r.id)
    if(r.op==='offer'){
      const s=row?.s
      check(s?.phase==='invitation'&&s.invite===r.join&&!!r.join)
      return {mode:s.mode,course:s.h.course,tee:s.h.tee,par:s.h.par,expires:s.expires}
    }
    if(r.op==='create'){
      const fp=digest(JSON.stringify([user,r]))
      if(!row){
        const c=(await db.courses()).find(c=>c.hash===r.course)
        check(c,'Course changed')
        const s=create(r.id,user,r.mode,c,r.tee,r.pin??0,Date.now())
        s.creation=fp;await commit(s,undefined,user,null);row={s}
      }
      check(row.s.creation===fp)
    }else if(r.op!=='read'){
      check(row)
      const {s,rev}=row,was=s.phase
      if(apply(s,user,r,Date.now()))await commit(s,rev,user,was)
    }
    check(row)
    const result=view(row.s,user)
    if(result.mode==='arcade'&&result.phase==='complete')result.board=await db.leaderboard(row.s.h.hash)
    return result
  })
}
const files=new Map()
for(const file of ['index.html','client.mjs','selection.mjs','card.mjs','art.mjs','course.mjs','camera.mjs','swing.mjs','impact.mjs','tracking.mjs','gestures.mjs','landscape.mjs','contours.mjs','play.css','tee.png','wide.png','green.png']){
  files.set('/'+file,new URL('../../src/components/hillCountry/'+file,import.meta.url))
}
for(const clip of ['impact-clean','impact-duff','impact-putt','announcer','duff','ball-in-cup','par','birdie','bogey','double-bogey']){
  const url='/ptown-links/'+clip+(['ball-in-cup','announcer','duff'].includes(clip)?'.wav':'.flac')
  files.set(url,new URL('../../public'+url,import.meta.url))
}
files.set('/rules.mjs',new URL('../../src/lib/hillCountry/rules.mjs',import.meta.url))
files.set('/practice-client.mjs',new URL('./practice-client.mjs',import.meta.url))
files.set('/lib/hillCountry/rounds.mjs',new URL('../../src/lib/hillCountry/rounds.mjs',import.meta.url))
files.set('/lib/hillCountry/rules.mjs',files.get('/rules.mjs'))
for(const f of ['preview-entry.mjs','preview-audio.mjs'])files.set('/'+f,new URL('./'+f,import.meta.url))
const hosts=['localhost','127.0.0.1',...Object.values(networkInterfaces()).flat().filter(v=>v.family==='IPv4').map(v=>v.address)]
const server=createServer(async(req,res)=>{
  res.setHeader('Cache-Control','private,no-store')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'")
  const send=(v,code=200)=>{res.writeHead(code,{'Content-Type':'application/json'});res.end(JSON.stringify({...v,now:Date.now()}))}
  try{
    check(hosts.includes(req.headers.host?.split(':')[0]))
    const url=req.url
    if(req.method==='GET'){
      if(url==='/smoke'){
        res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'})
        return res.end(readFileSync(files.get('/index.html'),'utf8')
          .replace('id="hillview"','id="practice"').replace('src="/client.mjs"','src="/practice-client.mjs"'))
      }
      const file=files.get(['/','/arcade','/arcade/hill-country'].includes(url)?'/index.html':url)
      if(!file)return send({},404)
      const body=readFileSync(file)
      res.writeHead(200,{'Content-Type':({html:'text/html; charset=utf-8',mjs:'text/javascript; charset=utf-8',css:'text/css',png:'image/png',wav:'audio/wav',flac:'audio/flac'})[file.pathname.split('.').pop()]})
      res.end(file===files.get('/index.html')?body.toString('utf8').replace('id="hillview"','id="preview"').replace('src="/client.mjs"','src="/preview-entry.mjs"'):body);return
    }
    check(req.method==='POST'&&req.headers.origin==='http://'+req.headers.host&&req.headers['content-type']==='application/json')
    let str=''
    for await(const chunk of req){str+=chunk;check(str.length<=4096)}
    const r=JSON.parse(str)
    if(url==='/practice'){
      const user=await db.account(digest(req.headers.authorization||''))
      check(user)
      return send(practice(user,r))
    }
    check(r&&typeof r.op==='string'&&Object.keys(r).every(k=>['op','id','key','mode','course','tee','pin','seq','club','aim','powerTap','accuracyTap','attempt','offset','join','gate'].includes(k)))
    if(url==='/enter'){
      check(r.op==='enter'&&(r.gate===gate||uid(r.id)&&(await db.read(r.id))?.s.invite===r.join&&!!r.join))
      const secret=token()
      await db.account(digest(secret),randomUUID())
      return send({secret})
    }
    const user=await db.account(digest(req.headers.authorization||''))
    if(!user)return send({error:'Open your original playtest link.'},401)
    if(url==='/updates'){
      res.writeHead(200,{'Content-Type':'text/event-stream','Connection':'keep-alive'})
      const stream=peers.get(user)||new Set()
      peers.set(user,stream);stream.add(res)
      res.write('data: ready\n\n')
      const pulse=setInterval(()=>res.write(': keepalive\n\n'),20000)
      res.on('close',()=>{clearInterval(pulse);stream.delete(res)})
      return
    }
    check(url==='/rpc')
    return send(await handle(user,r))
  }catch(e){
    if(!res.headersSent)send({error:e.message==='Concurrent update'?'Resume the active round.':'Action unavailable. Refresh to resume.'},409)
  }
})
server.listen(port,process.env.GOLF_BIND||'127.0.0.1',()=>console.log('Golf running on port '+port))
