import {useId} from 'react';
import type {Hero} from '@/lib/charliesChallenge/rules';

const base='/charlies-challenge/v2/';
const enemies=['foot_soldier','armored_warlord','jack'];
export const sceneArt=(stage:number)=>base+'backgrounds/'+['downtown','sewer','dock'][stage]+'.webp';
export function Sprite({src,frame,columns,rows=1,width,height}:{src:string;frame:number;columns:number;rows?:number;width:number;height:number}){
 const id=useId(),w=width/columns,h=height/rows,index=Math.max(0,Math.min(columns*rows-1,frame)),x=index%columns*w,y=Math.floor(index/columns)*h;
 return <svg className="cc-gameplay-sprite" viewBox={`${x} ${y} ${w} ${h}`} aria-hidden="true" focusable="false"><defs><clipPath id={id}><rect x={x} y={y} width={w} height={h}/></clipPath></defs><image clipPath={`url(#${id})`} href={base+src} width={width} height={height}/></svg>;
}
export function HeroSprite({hero,pose,frame=0}:{hero:Hero;pose:string;frame?:number}){
 if(pose==='walk')return <Sprite src={`sprites/heroes/walk/${hero}_walk_4f.webp`} frame={frame} columns={4} width={2172} height={724}/>;
 const action=['ready','dodge-left','dodge-right','jump','duck','attack'].indexOf(pose);
 return <Sprite src={`sprites/heroes/actions/${hero}_actions_6p.webp`} frame={Math.max(0,action)} columns={2} rows={3} width={hero==='purple'?1199:1024} height={hero==='purple'?1312:1536}/>;
}
export function EnemySprite({stage,bazooka,frame}:{stage:number;bazooka:boolean;frame:number}){
 return <Sprite src={`sprites/enemies/${bazooka?'bazooka_man':enemies[stage]}_idle_4f.webp`} frame={frame} columns={4} width={2172} height={724}/>;
}
export function PropSprite({frame}:{frame:number}){return <Sprite src="props/gameplay_props_3x2.webp" frame={frame} columns={3} rows={2} width={1536} height={1024}/>;}
export function SpriteAlpha(){return <svg width="0" height="0" aria-hidden="true" className="cc-filter-defs"><defs><filter id="cc-clean-alpha" colorInterpolationFilters="sRGB"><feComponentTransfer><feFuncA type="linear" slope="4" intercept="-3"/></feComponentTransfer></filter></defs></svg>;}

export async function preloadGameplayArt(hero:Hero){
 const paths=[`sprites/heroes/walk/${hero}_walk_4f.webp`,`sprites/heroes/actions/${hero}_actions_6p.webp`,...enemies.concat('bazooka_man').map(e=>`sprites/enemies/${e}_idle_4f.webp`),'props/gameplay_props_3x2.webp',...['downtown','sewer','dock'].map(e=>`backgrounds/${e}.webp`)];
 await Promise.all(paths.map(src=>new Promise<void>((resolve,reject)=>{const im=new Image();im.onload=()=>resolve();im.onerror=()=>reject(Error('Game artwork could not load. Please reconnect.'));im.src=base+src;})));
}
