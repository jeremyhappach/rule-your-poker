import {randomUUID} from 'node:crypto'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {version} from '../../src/lib/frolf/course.mjs'
import {rules} from './round.mjs'
import {check} from '../../src/lib/hillCountry/rules.mjs'

// Local unranked practice only. No hosted account, result or match endpoints.
// One immutable configuration per version. The clock and playback never write a score.
export function practiceStore(path=':memory:'){
  const engine=rules(JSON.parse(readFileSync(new URL('../../dev/frolf/bradley/ledgestone-2025.json',import.meta.url))))
  const db=new DatabaseSync(path)
  db.exec(`CREATE TABLE IF NOT EXISTS runs(
    id TEXT PRIMARY KEY, owner TEXT NOT NULL, rules TEXT NOT NULL, snapshot TEXT NOT NULL,
    wind INTEGER NOT NULL, previous TEXT UNIQUE);
    CREATE TABLE IF NOT EXISTS throws(
    run TEXT NOT NULL REFERENCES runs(id), seq INTEGER NOT NULL, receipt TEXT UNIQUE NOT NULL,
    event TEXT NOT NULL, PRIMARY KEY(run,seq));
    CREATE TABLE IF NOT EXISTS advances(
    run TEXT NOT NULL REFERENCES runs(id), ordinal INTEGER NOT NULL, PRIMARY KEY(run,ordinal));`)
  const latest=db.prepare('SELECT * FROM runs WHERE owner=? ORDER BY rowid DESC LIMIT 1')
  const history=db.prepare('SELECT event FROM throws WHERE run=? ORDER BY seq')
  const cursor=db.prepare('SELECT count(*) AS ordinal FROM advances WHERE run=?')
  function begin(owner,cmd,previous){
    const snapshot=JSON.stringify(engine.admit(cmd))
    db.prepare('INSERT INTO runs VALUES(?,?,?,?,?,?)').run(randomUUID(),owner,version,snapshot,cmd.wind??0,previous)
    return latest.get(owner)
  }
  function read(run){
    const shots=history.all(run.id).map(r=>JSON.parse(r.event))
    return engine.view(run.id,JSON.parse(run.snapshot),cursor.get(run.id).ordinal,shots)
  }
  function apply(owner,cmd){
    check(typeof owner==='string'&&owner.length>0&&['read','new','throw','advance'].includes(cmd.op))
    const run=latest.get(owner)??begin(owner,{difficulty:cmd.difficulty},null)
    if(cmd.op==='read')return read(run)
    check(cmd.id===run.id,'Card changed')
    const card=read(run)
    if(cmd.op==='advance'){
      if(cmd.index===card.index-1&&card.index>0)return card
      check(card.done&&!card.totals.complete&&cmd.index===card.index)
      db.prepare('INSERT INTO advances VALUES(?,?)').run(run.id,card.index+1)
      return read(run)
    }
    if(card.data)check(cmd.index===card.index)
    if(cmd.op==='new'){
      check(cmd.score===card.score,'Card changed')
      return read(begin(owner,cmd,run.id))
    }
    check(typeof cmd.key==='string'&&/^[a-f0-9]{32}$/.test(cmd.key))
    const prior=db.prepare('SELECT * FROM throws WHERE receipt=?').get(cmd.key)
    if(prior){
      const event=JSON.parse(prior.event)
      check(prior.run===run.id&&event.ordinal===card.index+1&&event.seq===cmd.seq&&
        JSON.stringify(event.input)===JSON.stringify(cmd.input))
      return card
    }
    check(!card.done&&card.shots.length+1===cmd.seq,'Card changed')
    const shot=engine.apply(card.config,card.index,card.shots.at(-1),cmd.input)
    const event={...shot,run:run.id}
    const sequence=db.prepare('SELECT count(*) AS n FROM throws WHERE run=?').get(run.id).n+1
    db.prepare('INSERT INTO throws VALUES(?,?,?,?)').run(run.id,sequence,cmd.key,JSON.stringify(event))
    return read(run)
  }
  return {
    request(owner,cmd){
      db.exec('BEGIN IMMEDIATE')
      try{
        const result=apply(owner,cmd)
        db.exec('COMMIT')
        return result
      }catch(e){
        db.exec('ROLLBACK')
        throw e
      }
    },
    close:()=>db.close()
  }
}
