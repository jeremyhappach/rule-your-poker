import {supabase as original} from '../lobby-catalog/mockSupabase';

export const supabase={
  ...original,
  from(table:string){
    if(table!=='arcade_lobby_layout')return original.from(table);
    const q={select:()=>q,eq:()=>q,single:async()=>({data:{revision:0,layout:{
      originals:['chucky-showdown','mega-card-golf','357-drop','horses-blitz','crib-lab'],
      other:['run21','tri-towers','quintzee','eleven-up','take-two','boxdrop','trip-flip','royal-flash'],
    }}})};
    return q;
  },
  rpc:async(name:string,args:any)=>name==='set_gameplay_sound_preference'
    ?{data:args.p_enabled,error:null}:original.rpc(name,args),
};
