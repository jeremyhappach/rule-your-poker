// Format conversion only. Original supplied files remain in the reference archive.
import {chromium} from '@playwright/test';import fs from 'node:fs';import path from 'node:path';
const browser=await chromium.launch({channel:'msedge',headless:true});const page=await browser.newPage();
try{
 const root='public/charlies-challenge/v2',reference='dev/charlies-challenge/reference-art/v2',manifest=[];
 const paths=fs.readdirSync(root,{recursive:true}).filter(p=>/\.(jpg|webp)$/.test(p)&&!(p.startsWith('backgrounds')&&p.endsWith('.webp')));
 for(const relative of paths){
  const source=path.join(root,relative),preserved=path.join(reference,relative);
  fs.mkdirSync(path.dirname(preserved),{recursive:true});if(!fs.existsSync(preserved))fs.copyFileSync(source,preserved);
  const output=source.replace('.jpg','.webp'),original=fs.readFileSync(preserved),mime=relative.endsWith('.jpg')?'jpeg':'webp';
  const result=await page.evaluate(async({b,mime})=>{const im=new Image();im.src='data:image/'+mime+';base64,'+b;await im.decode();const c=document.createElement('canvas');const scale=mime==='jpeg'?.85:.75;c.width=Math.round(im.width*scale);c.height=Math.round(im.height*scale);c.getContext('2d').drawImage(im,0,0,c.width,c.height);return {width:c.width,height:c.height,data:c.toDataURL('image/webp',.88).split(',')[1]};},{b:original.toString('base64'),mime});
  fs.writeFileSync(output,Buffer.from(result.data,'base64'));manifest.push({path:relative.replace('.jpg','.webp'),width:result.width,height:result.height,bytes:fs.statSync(output).size});
 }
 fs.writeFileSync('dev/charlies-challenge/evidence/asset-sizes.json',JSON.stringify(manifest,null,2));console.log('Prepared',manifest.length,'runtime assets:',manifest.reduce((n,x)=>n+x.bytes,0),'bytes; originals preserved');
}finally{await browser.close();}
