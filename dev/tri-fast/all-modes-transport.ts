const w=window as any;
export const supabase={
 auth:{getSession:async()=>({data:{session:{access_token:'local-fixture',user:{id:w.__fixture.actor}}}})},
 rpc:async(name:string,args:unknown)=>{const response=await fetch('/api/fixture-rpc',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,args})});const value=await response.json();return response.ok?{data:value,error:null,status:200}:{data:null,error:{message:value.error,code:'P0001'},status:409};},
 channel:()=>{const c={on:()=>c,subscribe:(cb:any)=>{cb?.('SUBSCRIBED');return c;},presenceState:()=>({}),track:async()=>{},untrack:async()=>{}};return c;},
 removeChannel:async()=>{},
};
