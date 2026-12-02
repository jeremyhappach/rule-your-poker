export const owner='11111111-1111-4111-8111-111111111111';
let kid=true,revision=2;
const listeners=new Set<(p:any)=>void>();
const session=()=>({user:{id:owner},access_token:'fixture',expires_at:Math.floor(Date.now()/1000)+3600});
const snapshot=()=>({userId:owner,kid,enabled:true,revision,status:'enabled',verified:true,admin:false,email:''});
export const supabase={auth:{getSession:async()=>({data:{session:session()}}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}}),signOut:async()=>{sessionStorage.setItem('kid-fixture-signout','yes');return {error:null};}},
 rpc:async(name:string)=>({data:name==='account_access_snapshot'?snapshot():null,error:null}),
 channel:()=>({on(_a:any,_b:any,callback:(p:any)=>void){listeners.add(callback);return this;},subscribe(callback?:(s:string)=>void){callback?.('SUBSCRIBED');return this;}}),removeChannel:async()=>{},
 from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:{play_sounds:true},error:null})})})})};
Object.assign(window,{kidFixture:{toggle(value:boolean){kid=value;revision++;for(const listener of listeners)listener({new:{kid,revision,enabled:true}});}}});
