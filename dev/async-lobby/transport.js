// Local established session and deterministic subscription handshake.
window.viewer='10000000-0000-4000-8000-000000000001';
window.events=[];
const mark=name=>window.events.push([name,performance.now()]);
export const supabase={
 auth:{async getSession(){mark('session');return {data:{session:{user:{id:window.viewer}}}};},
 onAuthStateChange(){return {data:{subscription:{unsubscribe(){}}}};}},
 channel(name){return {on(){return this;},subscribe(cb){mark('join '+name);setTimeout(()=>{mark('subscribed');cb?.('SUBSCRIBED');},60);return this;}}},
 removeChannel(){},
 async rpc(name,args){mark(name);const data=await (await fetch('/rpc/'+name,{method:'POST',body:JSON.stringify(args)})).json();mark('end '+name);return {data};}
};
