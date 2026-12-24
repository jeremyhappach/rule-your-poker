import {build} from 'vite'
import react from '@vitejs/plugin-react-swc'
import {resolve} from 'node:path'

// Bundle a fixed, credential-free entry. Never serve a development file tree to the LAN.
await build({
  configFile:false,envDir:false,publicDir:false,mode:'throw-preview',plugins:[react()],
  resolve:{alias:[
    {find:'@/integrations/supabase/client',replacement:resolve('dev/arcade-throws/client.ts')},
    {find:'@',replacement:resolve('src')},
  ]},
  build:{outDir:'test-results/throw-tuning/site',emptyOutDir:true,
    rollupOptions:{input:resolve('dev/throw-tuning/index.html')}},
})
