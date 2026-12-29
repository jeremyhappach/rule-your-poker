// Pack only the River iframe assets. Keep srcDoc synchronous on resume.
import {readFileSync} from 'node:fs';
import lz from 'lz-string';
import type {Plugin} from 'vite';

export function riverText():Plugin{
 return {
  name:'pack-river-text',
  apply:'build',
  enforce:'pre',
  load(id){
   // ?url normally copies JS verbatim. Emit real module entries so Vite
   // minifies them and resolves the scenery's illustration module.
   if(/\/src\/lib\/riverCityRun\/(?:core|warScenery)\.mjs\?url$/.test(id)){
    const ref=this.emitFile({type:'chunk',id:id.slice(0,-4),preserveSignature:'strict'});
    return `export default import.meta.ROLLUP_FILE_URL_${ref};`;
   }
   if(!/\/src\/lib\/riverCityRun\/(presentation\.txt|(?:main|war)Survey\.json)\?raw$/.test(id))return null;
   const original=readFileSync(id.slice(0,-4),'utf8');
   const packed=lz.compressToBase64(original);
   if(lz.decompressFromBase64(packed)!==original)throw Error('River source round trip failed');
   return `import lz from 'lz-string';export default lz.decompressFromBase64('${packed}');`;
  }
 };
}
