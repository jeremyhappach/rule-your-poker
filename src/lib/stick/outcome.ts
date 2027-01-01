export type ShotEvent=[kind:string,ball:number,contact:number|string,tick:number,jawPocket?:number];

type RecordedShot={
 actor:string;won?:number|null;label:string;
 input:{call?:{ball:number;pocket:number}};
 events?:ShotEvent[];
};

// Explain a losing stroke only after the server has awarded the rack.
// A missed call can also mean a missed route into the correct pocket.
export function rackDetail(shot:RecordedShot|undefined,userId:string,result?:string){
 if(!shot||shot.won==null||!result)return;
 const own=shot.actor===userId;
 if(own===(result==='You won'))return;
 const subject=own?'You':'Your opponent';
 const call=shot.input.call;
 if(shot.label.startsWith('Scratch'))return subject+' scratched while pocketing the 8-ball.';
 if(shot.label.startsWith('Early 8')||call&&call.ball!==8)return subject+' pocketed the 8-ball too early.';
 const pocket=shot.events?.find(([kind,ball])=>kind==='pot'&&ball===8)?.[2];
 if(call&&pocket!=null&&call.pocket!==pocket)return subject+' pocketed the 8-ball in the wrong pocket.';
 if(shot.label.startsWith('Wrong first ball'))return subject+' hit the wrong ball first.';
 if(shot.label.startsWith('Missed 8 call'))return subject+' missed the called '+(pocket==null?'8-ball shot.':'route on the 8-ball.');
}
