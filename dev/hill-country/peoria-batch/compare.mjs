import {chromium} from 'playwright'
import {readFile,mkdir} from 'node:fs/promises'
import {resolve,sep} from 'node:path'
import assert from 'node:assert/strict'
import {areaSurveys} from '../../../server/hillCountry/import.mjs'

// A local, non-networked Playwright fixture. No login, database or game writes.
const dir=resolve(process.argv[2])
await mkdir(dir,{recursive:true})
const browser=await chromium.launch({channel:'msedge',headless:true})
try{
 for(const pkg of areaSurveys){
 const files={donovan:['d0air'],madison:['m0air'],kellogg:['k0air'],weaverridge:['wnorth','wsouth']}[pkg.id]
 const title={donovan:'Donovan',madison:'Madison',kellogg:'Kellogg',weaverridge:'WeaverRidge'}[pkg.id]
 const page=await browser.newPage({viewport:{width:1790,height:806},deviceScaleFactor:1})
 const errors=[]
 page.on('pageerror',err=>errors.push(err.message))
 await page.route('**/*',async route=>{
  const url=new URL(route.request().url()),path=url.pathname
  if(url.host!=='links.test')return route.abort()
  if(path==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><style>body{margin:0;background:#103b31;color:#fff9de;font:16px Segoe UI}h2{font:28px Georgia;margin:15px 24px 8px}main{display:flex;gap:10px;margin:0 20px}canvas{width:342px;height:650px;display:block;margin-top:7px}footer{margin:13px 20px;font-size:14px}</style><h2></h2><main></main><footer>USDA NAIP &middot; '+(pkg.id==='donovan'?'2014 &nbsp; / &nbsp; Peoria County DTM':'2025 &nbsp; / &nbsp; USGS 3DEP')+' &nbsp; / &nbsp; Camera study &middot; illustrative approach lie</footer>'})
  if(path==='/course')return route.fulfill({json:pkg})
  if(files.some(id=>path==='/'+id+'.jpg'))return route.fulfill({path:dir+path})
  const file=resolve('.'+path)
  if(!file.startsWith(resolve('.')+sep)||!['.mjs','.png'].some(ext=>file.endsWith(ext)))return route.abort()
  await route.fulfill({body:await readFile(file),contentType:path.endsWith('.png')?'image/png':'text/javascript'})
 })
 await page.goto('http://links.test/')
 await page.evaluate(async({title,hash,files})=>{
  const {surveyScene}=await import('/dev/hill-country/mount-hawley/scene.mjs')
  const {playerCamera}=await import('/src/components/hillCountry/camera.mjs')
  const {map}=await import('/src/components/hillCountry/course.mjs')
  const {initialAim,target,pinElevation}=await import('/src/components/hillCountry/contours.mjs')
  const {recommend,rest,surface}=await import('/src/lib/hillCountry/rules.mjs')
  const {roundCard,configuration}=await import('/src/lib/hillCountry/rounds.mjs')
  const {coursePicker}=await import('/src/components/hillCountry/selection.mjs')
  const div=document.createElement('div')
  let choice
  coursePicker(div,null,value=>{choice=value})
  const choose=label=>Array.from(div.querySelectorAll('button')).find(btn=>btn.textContent===label||btn.querySelector('b')?.textContent===label).click()
  for(const option of [title,'Back','18'])choose(option)
  if(choice.course!==hash||choice.tee!==0||choice.side!=='back'||choice.rounds!==18)throw Error('Picker')
  const scene=await surveyScene('/dev/hill-country/mount-hawley/prairie-sky.png','/dev/hill-country/mount-hawley/canopy.png',4)
  const imgs=await Promise.all(files.map(async id=>{const im=new Image();im.src='/'+id+'.jpg';await im.decode();return im}))
  const pkg=await (await fetch('/course')).json()
  const config={...configuration(0,18,'front',hash),flight:{version:'terrain/5',seed:'83fb1da3-32ce-44be-b863-f9ac29269fff'}}
  const columns=['Aerial','Game map','Player view','Approach','Landing zoom']
  const canvases=columns.map(label=>{const d=document.createElement('div');d.textContent=label;document.querySelector('main').append(d);const c=document.createElement('canvas');d.append(c);return c})
  window.paint=n=>{
   const h=roundCard(pkg,0,n,config),rise=pinElevation(h,h.tee.at)
   document.querySelector('h2').textContent=title+'    /    '+h.tee.name+'    /    '+n+'     \u00b7     Par '+h.par+'     \u00b7     '+h.tee.yards+' yd     \u00b7     HCP '+h.handicap+'     \u00b7     '+rise+' to pin'
   const shift=h.scene.route.map(p=>p[0]),s=Math.min(527/h.pin[1],288/(Math.max(...shift)-Math.min(...shift)+85))
   for(const [i,c] of canvases.entries()){
    c.width=342;c.height=650
    const g=c.getContext('2d')
    if(i<2){
     g.setTransform(s,0,0,-s,171-s*(Math.min(...shift)+Math.max(...shift))/2,325+h.pin[1]*s/2)
     if(!i){
      const m=new DOMMatrix(h.scene.toPixel.flat()).inverse()
      g.save();g.transform(m.a,m.b,m.c,m.d,m.e,m.f)
      g.drawImage(imgs[0],0,0);if(imgs[1])g.drawImage(imgs[1],0,750);g.restore()
     }else scene.map(g,h)
     for(const [p,color] of [[h.tee.at,'white'],[h.pin,'gold']]){
      g.beginPath();g.arc(...p,4/s,0,2*Math.PI);g.fillStyle=color;g.fill();g.lineWidth=2/s;g.strokeStyle='#123e30';g.stroke()
     }
    }else{
     let ball=rest(h,h.tee.at,()=>0,true)
     if(i===3){
      outer:for(const d of [70,55,35,24,15])for(let k=0;k<42;k++)for(const sign of [-1,1]){
       const p=[h.pin[0]+sign*k,h.pin[1]-d]
       if(surface(h,p)==='fairway'){ball=rest(h,p,()=>0);break outer}
      }
      if(ball.ground==='tee')ball=rest(h,[h.pin[0],h.pin[1]-30],()=>0)
     }
     const club=recommend(h,ball),angle=initialAim(h,ball,club),end=target(h,ball,club,angle)
     if(i===4)map(c,h,ball,false,club,end,scene,{end,view:{x:0,y:0,scale:1},controlsTop:600}).aim(club,angle)
     else playerCamera(c,h,ball,{},false,scene).aim(club,angle)
    }
   }
   return canvases.every(c=>c.toDataURL().length>12000)
  }
 },{title,hash:pkg.hash,files})
 for(let n=1;n<=18;n++){
  assert(await page.evaluate(i=>window.paint(i),n))
  await page.screenshot({path:dir+'/'+pkg.id+'-'+String(n).padStart(2,'0')+'.jpg',type:'jpeg',quality:91})
 }
 assert.deepEqual(errors,[])
 console.log(title,'picker and all 18 map, tee and approach views rendered')
 await page.close()
 }
}finally{await browser.close()}
