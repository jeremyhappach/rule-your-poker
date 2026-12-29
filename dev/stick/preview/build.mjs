import {build} from 'vite'
import react from '@vitejs/plugin-react-swc'
import {resolve} from 'node:path'
import {readFileSync,writeFileSync} from 'node:fs'

// A separate static bundle. No app build, hosted credentials or real transport.
const outDir=resolve('qualification.local/stick-review')
await build({
 configFile:false,envFile:false,publicDir:false,plugins:[react()],logLevel:'error',
 resolve:{alias:[
  {find:'@/integrations/supabase/client',replacement:resolve('dev/stick/preview/store.mjs')},
  {find:'@/lib/arcade/client',replacement:resolve('dev/stick/preview/store.mjs')},
  {find:'@',replacement:resolve('src')}
 ]},
 build:{outDir,emptyOutDir:true,rollupOptions:{input:resolve('dev/stick/preview/index.html')}}
})
writeFileSync(resolve(outDir,'index.html'),readFileSync(resolve(outDir,'dev/stick/preview/index.html')))
console.log('Built isolated review bundle')
