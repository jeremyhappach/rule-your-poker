import {starterBag,validBag} from '../../lib/frolf/discs.mjs'

// Only preferences live here. A card returned by the server always wins.
const memory=new Map()
const pending=new Map()
function read(key){
  if(memory.get(key)?.temporary)return memory.get(key)
  try{
    const item=JSON.parse(localStorage.getItem(key))
    if(validBag(item?.ids))return item
  }catch{/* Private browsing can block storage. */}
  return memory.get(key)
}
function write(key,item){
  memory.set(key,item)
  try{localStorage.setItem(key,JSON.stringify(item));return true}catch{return false}
}
export function preferences(user,remote,change){
  const key='frolf-bag:1:'+(user||'practice')
  const cached=read(key)
  let revision=0,ids=cached?.ids??starterBag
  const local='Only on this device'
  const retry='Default not synced. Retry save'
  const notify=(status='',failed=false)=>change(ids,status,failed)
  async function load(){
    if(!remote)return notify(cached?.temporary?'Only in this session':local)
    if(cached?.dirty)return notify(retry,true)
    const token=revision
    notify('Loading default…')
    try{
      const saved=await remote.load()
      if(token!==revision)return
      if(saved&&!validBag(saved))throw Error('Invalid saved bag')
      ids=saved??starterBag
      write(key,{ids})
      notify()
    }catch{
      if(token===revision)notify('Default unavailable. Using '+(cached?'device bag':'starter bag'))
    }
  }
  async function save(next){
    if(!validBag(next))throw Error('Invalid bag')
    const token=++revision
    ids=[...next]
    const item={ids,dirty:!!remote}
    const stored=write(key,item)
    if(!stored)item.temporary=true
    if(!remote)return notify(stored?local:'Only in this session')
    notify('Saving default…')
    // Serialize retries across remounts. Old responses must not replace newer choices.
    const task=(pending.get(key)??Promise.resolve()).catch(()=>{}).then(()=>remote.save(item.ids))
    pending.set(key,task)
    try{
      await task
      if(pending.get(key)!==task||token!==revision)return
      write(key,{ids})
      notify()
    }catch{
      if(token===revision)notify(stored?retry:'Session only. Retry save',true)
    }finally{if(pending.get(key)===task)pending.delete(key)}
  }
  return {load,save}
}
