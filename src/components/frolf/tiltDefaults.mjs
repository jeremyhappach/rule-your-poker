import {tiltDiscs} from '../../lib/frolf/discs.mjs'

const writes=new Map()
const valid=t=>tiltDiscs.some(d=>d.id===t?.disc)&&Number.isInteger(t.angle)&&Math.abs(t.angle)<=18&&
  Number.isInteger(t.loft)&&t.loft>=-90&&t.loft<=30

// No card, shot, or replay reads these preferences. Only new plans do.
export function tiltDefaults(user,remote){
  const key=id=>'frolf-tilt:1:'+(user||'practice')+':'+id
  const tilts=new Map(),changed=new Set()
  function cache(row){
    tilts.set(row.disc,row)
    try{localStorage.setItem(key(row.disc),JSON.stringify(row));return true}catch{return false}
  }
  for(const {id} of tiltDiscs){
    try{
      const row=JSON.parse(localStorage.getItem(key(id)))
      if(valid(row)&&row.disc===id)tilts.set(id,row)
    }catch{/* Account preferences can still load. */}
  }
  async function load(){
    if(!remote?.loadTilts)return
    try{
      for(const row of await remote.loadTilts()){
        if(valid(row)&&!changed.has(row.disc)&&!writes.has(key(row.disc))&&!tilts.get(row.disc)?.dirty)cache(row)
      }
    }catch{/* Keep cached defaults while offline. */}
  }
  async function save(row){
    if(!valid(row))throw Error('Invalid tilt')
    const k=key(row.disc)
    changed.add(row.disc)
    const stored=cache({...row,dirty:!!remote?.saveTilt})
    if(!remote?.saveTilt)return stored?'Saved on this device':'Saved for this session'
    const task=(writes.get(k)??Promise.resolve()).catch(()=>{}).then(()=>remote.saveTilt(row))
    writes.set(k,task)
    try{
      await task
      if(writes.get(k)===task)cache(row)
      return 'Default saved'
    }catch{return stored?'Saved on device · Retry sync':'Session only · Retry save'}
    finally{if(writes.get(k)===task)writes.delete(k)}
  }
  return {load,save,get:id=>tilts.get(id)??{angle:0,loft:0}}
}
