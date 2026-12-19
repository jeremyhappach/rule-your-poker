import {spawn} from 'node:child_process'
import {createInterface} from 'node:readline'
import {readFileSync} from 'node:fs'
import {check} from '../../src/lib/hillCountry/rules.mjs'
import {uid,due} from '../../server/hillCountry/game.mjs'
import {hill,validate} from '../../server/hillCountry/import.mjs'

// Single persistent psql connection to a dedicated network-isolated container. Only trusted SQL text.
// Encode every external value as data, including CLI imports. Errors stop the connection.
export function database(container='ptown-hill-country-local') {
  check(/^ptown-hill-country-[a-z0-9-]+$/.test(container))
  const proc=spawn('docker',['exec','-i',container,'psql','-XqAt','-U','postgres','-v','ON_ERROR_STOP=1'],{windowsHide:true})
  const lines=createInterface({input:proc.stdout})
  let queue=[], rows=[],closed=false
  lines.on('line',line=>{
    if(line==='__end__'){queue.shift().ok(rows);rows=[]}
    else rows.push(line)
  })
  proc.stderr.on('data',s=>{if(!s.toString().includes('NOTICE'))console.error(String(s).slice(0,240))})
  proc.on('close',()=>{closed=true;for(const q of queue)q.fail(Error('Local database offline'))})
  function sql(text){
    return new Promise((ok,fail)=>{
      if(closed)return fail(Error('Database stopped'))
      queue.push({ok,fail});proc.stdin.write(text+';\n\\echo __end__\n')
    })
  }
  const data=s=>"convert_from(decode('"+Buffer.from(s).toString('base64')+"','base64'),'UTF8')"
  const json=s=>data(JSON.stringify(s))+'::jsonb'
  const id=s=>{check(uid(s));return "'"+s+"'::uuid"}
  const query="(select id,state,revision,due from hill.arcade union all select id,state,revision,due from hill.matches) g"
  async function publish(course,actor='bootstrap'){
    const c=validate(course)
    check(actor==='bootstrap'&&c.hash===hill.hash||uid(actor))
    const out=await sql("INSERT INTO hill.courses(id,version,package,actor) SELECT "+data(c.id)+","+c.version+","+json(c)+","+data(actor)+" WHERE NOT EXISTS (SELECT FROM hill.courses WHERE id="+data(c.id)+" AND version>="+c.version+") ON CONFLICT DO NOTHING RETURNING id")
    return out.length===1
  }
  return {
    stop:()=>proc.stdin.end(),
    async init(){
      await sql(readFileSync(new URL('./local.sql',import.meta.url),'utf8'))
      const {hash,...pkg}=hill;await publish(pkg)
    },
    publish,
    async courses(){return (await sql('SELECT DISTINCT ON(id) package FROM hill.courses ORDER BY id,version DESC')).map(x=>JSON.parse(x))},
    async account(key,user){
      const [u]=await sql((user?'INSERT INTO hill.accounts(id,credential) VALUES ('+id(user)+','+data(key)+') ON CONFLICT (credential) DO UPDATE SET credential=excluded.credential RETURNING id':'SELECT id FROM hill.accounts WHERE credential='+data(key)))
      return u
    },
    async read(key){
      const [r]=await sql('SELECT json_build_object(\'s\',state,\'rev\',revision) FROM '+query+' WHERE id='+id(key))
      return r&&JSON.parse(r)
    },
    async games(user){return (await sql("SELECT state FROM "+query+" WHERE (state->'users') ? "+data(user)+" AND state->>'phase'<>'expired' ORDER BY (state->>'created')::bigint DESC")).map(s=>JSON.parse(s))},
    async leaderboard(course){
      return (await sql("SELECT (cards#>>'{0,score}')::int FROM hill.results WHERE mode='arcade' AND course="+data(course)+" ORDER BY 1 LIMIT 10")).map(Number)
    },
    async timers(){return (await sql("SELECT json_build_array(id,due) FROM "+query+" WHERE due IS NOT NULL")).map(x=>JSON.parse(x))},
    async save(s,rev){
      const solo=s.mode==='arcade',table=solo?'hill.arcade':'hill.matches'
      const value=json(s),deadline=due(s)??'NULL'
      check(Number.isSafeInteger(deadline)||deadline==='NULL')
      let cmd
      if(rev===undefined)cmd='INSERT INTO '+table+'(id,state,due'+(solo?',owner_id':'')+') VALUES ('+id(s.id)+','+value+','+deadline+(solo?','+id(s.users[0]):'')+') ON CONFLICT DO NOTHING RETURNING id'
      else {
        check(Number.isSafeInteger(rev))
        cmd='UPDATE '+table+' SET revision=revision+1,state='+value+',due='+deadline+' WHERE id='+id(s.id)+' AND revision='+rev+' RETURNING id'
      }
      return (await sql(cmd)).length===1
    }
  }
}
