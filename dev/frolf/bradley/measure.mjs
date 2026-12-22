import {ledgestone} from '../../../src/lib/frolf/rounds.mjs'
// Read survey references only from the pinned 2025 guide. No artwork, font,
// basemap, text or sponsor media is copied into the game.
import {readFileSync, writeFileSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const dir=new URL('../../../test-results/bradley/',import.meta.url)
const pdf=readFileSync(new URL('layout.pdf',dir))
assert.equal(createHash('sha256').update(pdf).digest('hex'),'de02364f5051d583cc3f6a56f664b88435ba34a1c2fdc970564fdd176fff2149')
const raw=pdf.toString('latin1')
function object(i){
  const m=raw.match(new RegExp('\\s'+i+' 0 obj\\s*([\\s\\S]*?)endobj'))
  return m[1]
}
function stream(i){
  const obj=object(i),prefix=obj.match(/^[\s\S]*?stream\r?\n/)[0]
  const size=Number(obj.match(/\/Length (\d+)/)[1])
  return inflateSync(Buffer.from(obj.slice(prefix.length,prefix.length+size),'latin1')).toString('latin1')
}
const overview=[765,766,768,769,770,772,773,774].map(stream).join('')
const matrices=(s,re)=>[...s.matchAll(re)].map(m=>m[1].trim().split(' ').map(Number))
const pads=s=>matrices(s,/([-.\d ]+) Tm\n\(\\263\)Tj/g)
const frame=pads(overview)
// The label order on the overview places #9 after #18.
frame.splice(8,0,frame.pop())
const forms=[...raw.matchAll(/\/ArtBox.{0,1300}?\/XObject<<\/Fm0 (\d+) 0 R/g)].map(m=>+m[1])
assert.equal(forms.length,18)
function trunks(id){
  const symbols=[...object(id).split('stream')[0].matchAll(/\/Fm\d+ (\d+) 0 R/g)]
  const ref=symbols.find(m=>object(m[1]).includes('/TT0 ')&&stream(m[1]).includes('(})Tj'))
  const trees=[]
  let x,y,size
  for(const line of stream(ref[1]).split('\n')){
    const args=line.split(' ').slice(0,-1).map(Number)
    if(line.endsWith(' Tm'))[size,,,,x,y]=args.slice(-6)
    if(line.endsWith(' Td')){x+=args[0]*size;y+=args[1]*size}
    if(line==='(})Tj')trees.push([x+.3415*size,y+.3415*size,size])
  }
  return trees
}
// Stroke vertices in the local map. Retain the endpoints of the short curves.
function lines(content,color) {
  const section=content.split(color)[1]?.split(/\n(?:BT|[0-9. ]+ [Kk]|0 g|0 G)\n/)[0]??''
  const paths=[]
  for(const match of section.matchAll(/q 1 0 0 1 ([\d.-]+) ([\d.-]+) cm\n([\s\S]*?)\nQ/g)){
    const pts=match[3].split('\n').filter(line=>/ [mlcyv]$/.test(line))
      .map(line=>line.split(' ').slice(-3,-1).map((v,i)=>Number(v)+Number(match[i+1])))
    if(pts.length>1)paths.push(pts)
  }
  return paths
}
const layout=forms.map((id,i)=>{
  const content=stream(id)
  const [a,b,c,d,u,v]=frame[i]
  const [size,,,,x,y]=pads(content)[0]
  const images=matrices(content,/([\d .-]+) cm\n\/Im\d+ Do/g)
  const [w,,,h,bx,by]=images.find(row=>Math.abs(row[3]-22)<.01&&row[0]>16&&row[0]<17)
  const tee=[x+.35*size,y+.35*size]
  const pin=[bx+w*.5,by+h*.5]
  const angle=Math.atan2(-b,a)+(size<0?Math.PI:0)
  const overview=[u+(a+c)*.35,v+(b+d)*.35]
  return {...ledgestone.holes[i],overview,angle,tee,pin,trees:trunks(id),road:lines(content,"0 0.993 1 0 K"),water:lines(content,"0.483 0.213 0 0 k")}
})
assert.equal(layout.reduce((n,h)=>n+h.trees.length,0),1062)
writeFileSync(new URL('marks.json',dir),JSON.stringify(layout))
