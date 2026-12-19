import type {Projection} from './projection';

// Fixed SVG primitives. Only numeric geometry and checker counts enter this markup.
// Names, messages and all player-provided strings are rendered separately by React.
const checker=(x:number,y:number,r:number,side:number,mark='')=>`<g transform="translate(${x} ${y}) scale(${r/20})">
<circle cy="2.8" r="20.8" fill="#000" opacity=".36"/><circle cy="1.7" r="20" fill="${side===1?'#785032':'#400d0e'}" stroke="#170b04" stroke-width=".85"/>
<circle r="19.6" fill="url(#${side===1?'pearl':'ruby'})" stroke="${side===1?'#fffbde':'#ffac7b'}" stroke-width="1"/>
<circle r="15" stroke="${side===1?'#ac8759':'#710f18'}" stroke-width="1.3" fill="none"/>
<circle r="13.6" stroke="${side===1?'#fffdf3':'#ff8760'}" stroke-width=".8" opacity=".8" fill="url(#${side===1?'cream':'carmine'})"/>
<path d="M-14 -10 Q-2 -23 13 -11" stroke="white" opacity=".54" stroke-width="1.4" fill="none" stroke-linecap="round"/>
${mark?`<circle r="21.6" fill="none" stroke="${mark}" stroke-width="2.8"/>`:''}</g>`;
function gradient(name:string,colors:string[],radial=false,h=false){
const t=radial?'radialGradient':'linearGradient';
return `<${t} id="${name}" ${radial?'cx="34%" cy="20%" r="83%"':h?'x2="1" y2="0"':'x2="0" y2="1"'}>${colors.map((c,i)=>`<stop offset="${i/(colors.length-1)}" stop-color="#${c}"/>`).join('')}</${t}>`}
export function paint(S:Projection,w:number,h:number){
const face=gradient('pearl',['fffef3','fff7dd','edd3a5','c49a62'],true)+gradient('cream',['c9a775','f6e5bd','fffae3'])+gradient('ruby',['ff8b6e','ef4939','b72423','75111a'],true)+gradient('carmine',['88151b','c92d29','fe6347'])+gradient('felt',['25644e','195540','0c3d32'],true)+gradient('wood',['31160e','79402a','482116','733b23','331810'],false,true)+gradient('rail',['693522','442117','301615','542b1c'])+gradient('gold',['fff0a9','bf833d','fff1a8','a56a30'],false,true)+gradient('light',['dfb675','f4db9f','c59451'],false,true)+gradient('dark',['762c23','b35336','753026'],false,true);
const portrait=h>w*.79, edge=portrait?6:h<200?5:8,num=portrait?18:h<200?14:16, top=edge+num;
const pitch=(w-2*edge)/13.1,bar=pitch*1.1, cx=w/2,ht=h/2-top, len=ht*.845,r=Math.min(pitch*.424,ht*.255),pad=2;
let field='',men='',hints='',keys='',barMen='';
const label=(x:number,y:number,txt:string|number,size:number,fill='#faf0d5',weight=700)=>`<text x="${x}" y="${y}" fill="${fill}" text-anchor="middle" dominant-baseline="central" font-size="${size}" font-weight="${weight}">${txt}</text>`;
const spot=(x:number,y:number,R:number,bg:string,fg:string,txt:number,sz=12)=>`<circle cx="${x}" cy="${y+1}" r="${R+1.2}" fill="#001607" opacity=".6"/><circle cx="${x}" cy="${y}" r="${R}" stroke="${fg}" stroke-width="1.6" fill="${bg}"/>${label(x,y,txt,sz,fg,800)}`;
const key=(p:number,x:number,y:number,b:number,d:number)=>`<button class="zone" aria-label="${p===25?'Bar':'Point '+p}" style="left:${x}px;top:${y}px;width:${b}px;height:${d}px" data-action="point-${p}"></button>`;
const valid=S.moves||[],targets=valid.filter(a=>a[0]===S.selected),selected=S.selected;
for(let p=1;p<=24;p++){
 const up=p>=13,dir=up?1:-1,col=up?p-13:12-p,x=edge+pitch*(col+.5)+(col>=6?bar:0),y=up?top:h-top,midY=up?h/2-12:h/2+12;
 const n=S.pos[p]||0,amt=Math.abs(n),src=valid.some(a=>a[0]===p),dest=targets.find(a=>a[1]===p),chosen=selected===p;
 const light=(p%2===0),shade=light?'light':'dark',base=pitch*.479;
 field+=`<g transform="translate(${x} ${y}) scale(1 ${dir})"><path d="M${-base},0H${base}L0,${len}Z" fill="url(#${shade})" stroke="${light?'#ffd593':'#cb7457'}" stroke-width=".55"/><path d="M${-base+2.2},1L0,${len*.85}L${base-2.2},1" fill="none" stroke="${light?'#936337':'#efac77'}" stroke-width=".65" opacity=".7"/></g>`;
 const gold='#ffcf56',mint='#79ffd4';
 if(chosen||dest||(!selected&&src)){
  const ink=dest?mint:gold;
  const y0=up?y:h/2+.75;
  hints+=`<rect x="${x-base}" y="${y0}" width="${base*2}" height="${ht-1}" rx="${pitch*.15}" fill="${ink}" fill-opacity="${dest?.24:chosen?.18:.09}" stroke="${ink}" stroke-width="${dest||chosen?2:1.15}" stroke-opacity="${dest||chosen?1:.65}" />`;
 }
 const yNo=y-dir*num*.51;
 if(chosen||dest)hints+=`<rect x="${x-11}" y="${yNo-7.5}" width="22" height="15" rx="4" fill="${dest?mint:gold}"/>`;
 hints+=label(x,yNo,p,portrait?11.3:11.5,chosen||dest?'#061c1b':'#f9e1b8');
 const stack=Math.min(amt,5),gap=Math.min(2*r+1,(ht-2*r-17)/Math.max(stack-1,1));
 for(let i=0;i<stack;i++){
  const sy=y+dir*(pad+r+gap*i),outer=i===stack-1;
  men+=checker(x,sy,r,n>0?1:-1,outer?(chosen?gold:dest?mint:!selected&&src?gold:''):'');
  if(outer&&amt>5)men+=spot(x,sy,r*.76,'#12252a','#fff5d7',amt,Math.min(13,r));
 }
 if(dest)men+=spot(x,midY,Math.min(11,pitch*.41),'#082f28',mint,p,12);
 else if(chosen)men+=`<path d="M${x-6},${midY-4*dir}l6,${7*dir}l6,${-7*dir}" stroke="${gold}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;
 else if(src&&!selected)men+=`<circle cx="${x}" cy="${midY}" r="4" fill="#ffdb62" stroke="#4c3006" stroke-width="1.5"/>`;
 if(src||dest)keys+=key(p,x-pitch/2,up?edge:h/2,pitch,h/2-edge);
}
const rivet=(x:number,y:number)=>`<g transform="translate(${x} ${y})"><circle r="3.5" fill="#261209"/><circle r="2.7" fill="url(#gold)"/><path d="M-1.4 1.4L1.4 -1.4" stroke="#744422" stroke-width=".8"/></g>`;
for(const side of [-1,1]){
 const count=side===1?S.bar||0:S.hit||0,by=h/2+side*ht*.47;
 if(count){
  barMen+=checker(cx,by,r,side,side===1?'#ffda62':'#ffae95');
  if(count>1)barMen+=spot(cx,by,9,'#13282b','#fff8da',count);
  if(side===1&&valid.length)keys+=key(25,cx-bar/2,h/2,bar,ht);
 }
}
return `<svg class="surface" width="100%" height="100%" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" aria-label="Backgammon board. Your home is at bottom right."><defs>${face}
<filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".63" numOctaves="3" stitchTiles="stitch"/></filter>
<filter id="timber" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".037 .43" numOctaves="3" stitchTiles="stitch"/></filter>
<linearGradient id="shadow" x2="0" y2="1"><stop stop-color="#100800" stop-opacity=".43"/><stop offset=".12" stop-opacity="0"/><stop offset=".89" stop-opacity="0"/><stop offset="1" stop-opacity=".5"/></linearGradient>
</defs>
<rect x="1" y="1" width="${w-2}" height="${h-2}" rx="10" fill="url(#rail)" stroke="url(#gold)" stroke-width="1.4"/>
<rect x="4" y="4" width="${w-8}" height="${h-8}" rx="7" fill="none" stroke="#ffce84" stroke-opacity=".38"/>
<rect x="5" y="5" width="${w-10}" height="${h-10}" rx="8" filter="url(#timber)" opacity=".16"/>
<rect x="${edge}" y="${top}" width="${w-2*edge}" height="${h-2*top}" rx="2" fill="url(#felt)" stroke="#daaa62" stroke-width="1.4"/>
${field}
<rect x="${edge}" y="${top}" width="${w-2*edge}" height="${h-2*top}" filter="url(#grain)" opacity=".13"/>
<rect x="${edge}" y="${top}" width="${w-2*edge}" height="${h-2*top}" fill="url(#shadow)"/>
<rect x="${cx-bar/2}" y="4" width="${bar}" height="${h-8}" fill="url(#wood)" stroke="#ac7e46" stroke-width="1.3"/>
<rect x="${cx-bar/2+3}" y="6" width="${bar-6}" height="${h-12}" fill="none" stroke="#b48055" opacity=".55"/>
${rivet(cx,12)}${rivet(cx,h-12)}${label(cx,h/2,'BAR',10,'#f9d799')}${barMen}
${hints}${men}</svg>${keys}`
}
