import {throwMedia} from '../arcade/throwMedia.mjs'
import {BRADLEY,CLASSIC_HASH,LOWER_HASH,LOWER_910_HASH} from '../frolf/identity.mjs'
import {MOUNT,PEORIA,COYOTE,OLMOS,peoriaArea,areaCourse,isGolfRound} from './rounds.mjs'

// Only public course files belong here. Cache keys are content revisions.
export const linksAssets={
  ...throwMedia,
  ...Object.fromEntries(peoriaArea.map(({id,hash})=>[id,{
    key:id+'-'+hash,path:'src/lib/hillCountry/'+id+'-v1.json',type:'application/json'
  }])),
  lowerRing:{key:'lower-ring-6a11548641ef',path:'src/assets/arcade-throws/lower-ring.wav',type:'audio/wav'},
  lowerDrums:{key:'lower-drums-4de0b246bf64',path:'src/assets/arcade-throws/lower-drums.wav',type:'audio/wav'},
  lowerGuitars:{key:'lower-guitars-1d31ef762e96',path:'src/assets/arcade-throws/lower-guitars.wav',type:'audio/wav'},
  lowerBubbles:{key:'lower-bubbles-63b72730cb37',path:'src/assets/arcade-throws/lower-bubbles.wav',type:'audio/wav'},
  lower:{key:'bradley-lower-'+LOWER_HASH,path:'src/lib/hillCountry/lower-855.json',type:'application/json'},
  lower910:{key:'bradley-lower-'+LOWER_910_HASH,path:'src/lib/hillCountry/lower-910.json',type:'application/json'},
  classic:{key:'bradley-1998-'+CLASSIC_HASH,path:'src/lib/hillCountry/bradley-1998.json',type:'application/json'},
  seshWide:{key:'sesh-wide-4f5740f59666',path:'src/assets/arcade-throws/seshWide.webp',type:'image/webp'},
  seshTall:{key:'sesh-tall-85beed40ce0f',path:'src/assets/arcade-throws/seshTall.webp',type:'image/webp'},
  seshTitle:{key:'sesh-title-bb0117e9119b',path:'src/assets/arcade-throws/seshTitle.webp',type:'image/webp'},
  seshDrift:{key:'sesh-drift-06d868fc5070',path:'src/assets/arcade-throws/seshDrift.bin',type:'application/octet-stream'},
  bradley:{key:'bradley-'+BRADLEY,path:'dev/frolf/bradley/ledgestone-2025.json',type:'application/json'},
  olmos:{key:'olmos-'+OLMOS,path:'src/lib/hillCountry/olmos-v1.json',type:'application/json'},
  coyoteGeometry:{key:'coyote-geometry-'+COYOTE,path:'src/lib/hillCountry/coyote-geometry.json',type:'application/json'},
  coyote:{key:'coyote-'+COYOTE,path:'src/lib/hillCountry/coyote-v1.json',type:'application/json'},
  peoriaGeometry:{key:'peoria-geometry-'+PEORIA,path:'src/lib/hillCountry/peoria-geometry.json',type:'application/json'},
  peoria:{key:'peoria-'+PEORIA,path:'src/lib/hillCountry/peoria-v1.json',type:'application/json'},
  map:{key:'mount-'+MOUNT,path:'src/lib/hillCountry/mount-hawley-v5.json',type:'application/json'},
  sky:{key:'sky-02726c70a495',path:'dev/hill-country/mount-hawley/prairie-sky.png',type:'image/png'},
  trees:{key:'trees-30117c33f022',path:'dev/hill-country/mount-hawley/canopy.png',type:'image/png'},
  tee:{key:'tee-a53c73948917',path:'src/components/hillCountry/tee.avif',type:'image/avif'},
  green:{key:'green-5d6303e6255f',path:'src/components/hillCountry/green.avif',type:'image/avif'},
  wide:{key:'wide-7cee7ce99ae5',path:'src/components/hillCountry/wide.avif',type:'image/avif'}
}

export function linksAssetURL(name){
  const asset=linksAssets[name]
  return import.meta.env?.DEV?'/'+asset.path:'/api/arcade?linksAsset='+asset.key
}

const surveys=new Map()
export function loadMount(){return loadSurvey(MOUNT)}
export function loadSurvey(hash){
  if(!isGolfRound(hash))throw Error('Unknown course revision')
  const regional=areaCourse(hash)
  const [asset,id,version]=regional?[regional.id,regional.id,1]:hash===OLMOS?['olmos','olmos-basin',1]:
    hash===COYOTE?['coyote','coyote-creek',1]:
    hash===PEORIA?['peoria','country-club-of-peoria',1]:['map','mount-hawley',5]
  if(surveys.has(hash))return surveys.get(hash)
  // Share the survey across snapshots and replays. A failed download is retryable.
  const pending=fetch(linksAssetURL(asset)).then(async response=>{
    if(!response.ok)throw Error('Course download failed')
    const course=await response.json()
    if(course.id!==id||course.version!==version||course.holes?.length!==18)throw Error('Unknown course revision')
    return {...course,hash}
  }).catch(error=>{surveys.delete(hash);throw error})
  surveys.set(hash,pending)
  return pending
}
