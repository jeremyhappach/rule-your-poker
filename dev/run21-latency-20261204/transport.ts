const w=window as any;
export const supabase={
 auth:{getSession:async()=>{const row=w.active;row?.events.push(['sessionStart',performance.now()]);await new Promise(r=>setTimeout(r,w.scenario?.sessionMs??0));row?.events.push(['sessionEnd',performance.now()]);return {data:{session:{access_token:'offline-fixture-only',user:{id:'me'}}}};}},
 rpc:async()=>({data:[],error:null}),
 channel:(name:string)=>{w.channels.push(name);const c={on:()=>c,subscribe:(cb:any)=>{cb?.('SUBSCRIBED');return c;},presenceState:()=>({}),track:async()=>{},untrack:async()=>{}};return c;},
 removeChannel:async()=>{},
};
