import {supabase} from '@/integrations/supabase/client';
export async function triLocalRequest<T>(body:Record<string,unknown>):Promise<T>{
 const {data}=await supabase.auth.getSession();
 if(!data.session)throw Object.assign(Error('Sign in to restore your game.'),{definitive:true});
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),10000);
 try{
  const response=await fetch('/api/tri-fast',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+data.session.access_token},body:JSON.stringify(body),signal:controller.signal});
  const value=await response.json();
  if(!response.ok)throw Object.assign(Error(value.error??'Unable to verify saved moves.'),{definitive:response.status<500});
  return value as T;
 }finally{clearTimeout(timeout);}
}
