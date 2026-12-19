import {useState} from 'react';
import {supabase} from '@/integrations/supabase/client';
import {Button} from '@/components/ui/button';

type Report={name:string;version:number;hash:string;holes:number;yards:number[];published:boolean};
export function HillCountryImport(){
  const [file,setFile]=useState<File>();
  const [report,setReport]=useState<Report>();
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  async function submit(action:'inspect'|'publish'){
    if(!file||busy)return;
    setBusy(true);setError('');
    try{
      if(file.size>170000)throw Error('The course package exceeds 170 KB.');
      const {data:{session}}=await supabase.auth.getSession();
      if(!session)throw Error('Sign in again.');
      const res=await fetch('/__hill-country/import',{
        method:'POST',headers:{Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},
        body:JSON.stringify({action,package:JSON.parse(await file.text()),hash:report?.hash})
      });
      const body=await res.json();
      if(!res.ok)throw Error(body.error);
      setReport(body);
    }catch(e){setReport(undefined);setError(e instanceof Error?e.message:'Import failed.');}
    finally{setBusy(false);}
  }
  return <section className="space-y-3 rounded-xl border p-4">
    <h3 className="font-medium">Golf courses · Local playtest</h3>
    <p className="text-sm">Import a versioned course. New rounds use hole 1. Existing rounds keep their original version.</p>
    <input type="file" accept=".json" aria-label="Golf course package" disabled={busy} className="max-w-full"
      onChange={e=>{setFile(e.target.files?.[0]);setReport(undefined);setError('');}}/>
    {report&&<p role="status">{report.name} · v{report.version} · {report.holes} hole(s) · {report.yards.join(' / ')} yd
      {report.published?' · Published locally':''}</p>}
    {error&&<p role="alert">{error}</p>}
    <div className="flex gap-2 flex-wrap">
      <Button variant="outline" disabled={busy||!file} onClick={()=>submit('inspect')}>Check package</Button>
      <Button disabled={busy||!report||report.published} onClick={()=>submit('publish')}>Publish locally</Button>
    </div>
  </section>;
}
