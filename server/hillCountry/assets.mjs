import {readFile} from 'node:fs/promises'
import {linksAssets} from '../../src/lib/hillCountry/assets.mjs'

const files=new Map(Object.values(linksAssets).map(asset=>[asset.key,asset]))

export async function serveLinksAsset(req,res){
  if(req.method!=='GET')return false
  const key=new URL(req.url??'/', 'http://localhost').searchParams.get('linksAsset')
  const file=files.get(key)
  if(!file)return false
  const bytes=await readFile(file.path)
  res.setHeader('Content-Type',file.type)
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Cache-Control','public, max-age=31536000, immutable')
  res.setHeader('Vercel-CDN-Cache-Control','public, s-maxage=31536000')
  res.end(bytes)
  return true
}
