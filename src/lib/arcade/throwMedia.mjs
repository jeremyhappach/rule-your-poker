// Only immutable, public artwork and impact clips go through this allowlist.
export const throwMedia = {
  'shootin-stick':{key:'shootin-stick-1c309d9ef907',path:'src/assets/arcade-throws/shootin-stick.png',type:'image/png'},
  'bullseye-480':{key:'bullseye-480-ced9da00e902',path:'src/assets/arcade-throws/bullseye-480.webp',type:'image/webp'},
  'bullseye-960':{key:'bullseye-960-71143ec5de27',path:'src/assets/arcade-throws/bullseye-960.webp',type:'image/webp'},
  'ptown-roll-480':{key:'ptown-roll-480-61bf337f1386',path:'src/assets/arcade-throws/ptown-roll-480.webp',type:'image/webp'},
  'ptown-roll-960':{key:'ptown-roll-960-ef525d1ddd2f',path:'src/assets/arcade-throws/ptown-roll-960.webp',type:'image/webp'},
  bowling:{key:'bowling-c398e3ce20ae',path:'src/assets/audio/bowling-impact.wav',type:'audio/wav'},
  darts:{key:'darts-807d62e63a26',path:'src/assets/audio/darts-impact.wav',type:'audio/wav'},
}

export function throwURL(name){
  const asset=throwMedia[name]
  return import.meta.env?.DEV?'/'+asset.path:'/api/arcade?linksAsset='+asset.key
}
