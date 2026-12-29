import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {extname,resolve} from 'node:path'
const root=resolve('qualification.local/stick-review')
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.jpg':'image/jpeg','.png':'image/png','.svg':'image/svg+xml','.wav':'audio/wav','.woff2':'font/woff2'}
const server=createServer(async (req,res)=>{
 const file=req.url.split('?')[0]
 res.setHeader('Cache-Control','no-store')
 res.setHeader('Content-Security-Policy',"default-src 'self'; worker-src blob:; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; font-src 'self' data:; connect-src 'none'; frame-ancestors 'none'")
 if(file==='/favicon.ico'){res.writeHead(204).end();return}
 if(req.method!=='GET'&&req.method!=='HEAD'||file!=='/'&&!/^\/assets\/[\w.-]+$/.test(file)){res.writeHead(404).end();return}
 try{
  const path=resolve(root,file==='/'?'index.html':file.slice(1))
  const body=await readFile(path)
  res.setHeader('Content-Type',types[extname(path)]??'application/octet-stream')
  res.end(body)
 }catch{res.writeHead(404).end()}
})
server.listen(15508,process.argv[2]||'127.0.0.1')
