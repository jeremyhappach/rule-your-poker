import type {Plugin} from 'vite';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

// Development only. No Supabase credential or administrator role goes to the LAN preview.
export function hillCountryImport(env:Record<string,string>):Plugin {
  return {
    name:'hill-country-local-import',
    apply:'serve',
    configureServer(server) {
      if (!env.VITE_HILL_COUNTRY_PLAYTEST) return;
      server.middlewares.use('/__hill-country/import', async (req,res)=>{
        res.setHeader('Cache-Control','no-store');
        res.setHeader('Content-Type','application/json');
        try {
          const token=/^Bearer (\S+)$/.exec(req.headers.authorization??'')?.[1];
          if(!token || req.method!=='POST'||req.headers.origin!=='http://'+req.headers.host||
            !['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress??'')||
            req.headers['content-type']!=='application/json' ||
            env.VITE_SUPABASE_URL!=='https://xvhmbuppghwmwpwrkzao.supabase.co') throw Error();
          let raw='';
          req.setEncoding('utf8');
          for await(const chunk of req){raw+=chunk;if(raw.length>170000)throw Error();}
          const [{createClient},{importCourse},{database}]=await Promise.all([
            import('@supabase/supabase-js'),
            import(pathToFileURL(resolve('server/hillCountry/admin.mjs')).href),
            import(pathToFileURL(resolve('dev/hill-country/database.mjs')).href)
          ]);
          const client=createClient(env.VITE_SUPABASE_URL,env.VITE_SUPABASE_PUBLISHABLE_KEY,{
            auth:{persistSession:false,autoRefreshToken:false},global:{headers:{Authorization:'Bearer '+token}}
          });
          const result=await importCourse(client,token,JSON.parse(raw),{
            async publish(course:unknown,user:string) {
              const db=database();
              try{return await db.publish(course,user);}finally{db.stop();}
            }
          });
          res.end(JSON.stringify(result));
        }catch{
          res.statusCode=403;
          res.end(JSON.stringify({error:'Check your admin role, package format and version.'}));
        }
      });
    }
  };
}
