import {check} from '../../src/lib/hillCountry/rules.mjs'
import {validate} from './import.mjs'
import {uid} from './game.mjs'

export async function importCourse(client,token,input,store){
  check(token&&typeof token==='string')
  const {data,error}=await client.auth.getUser(token)
  check(!error&&uid(data?.user?.id),'Sign in required')
  const user=data.user.id
  const roles=await client.from('user_roles').select('role').eq('user_id',user).eq('role','admin').maybeSingle()
  check(!roles.error&&roles.data?.role==='admin','Admin access required')
  const course=validate(input.package)
  if(input.action==='publish'){
    check(input.hash===course.hash,'Preview the current file first')
    check(await store.publish(input.package,user),'Publish a higher version')
  }else check(input.action==='inspect')
  return {name:course.name,version:course.version,hash:course.hash,holes:course.holes.length,
    yards:course.holes[0].tees.map(t=>t.yards),published:input.action==='publish'}
}
