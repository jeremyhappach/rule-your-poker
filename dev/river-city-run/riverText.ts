// Only the River iframe consumes these as raw strings. Pack the same text
// at build time so srcDoc stays synchronous, including on resume.
import {readFileSync} from 'node:fs';
import lz from 'lz-string';
import type {Plugin} from 'vite';

export function riverText():Plugin{
 return {
  name:'pack-river-text',
  apply:'build',
  enforce:'pre',
  load(id){
   if(!/\/src\/lib\/riverCityRun\/(presentation\.txt|(?:main|war)Survey\.json)\?raw$/.test(id))return null;
   const original=readFileSync(id.slice(0,-4),'utf8');
   const packed=lz.compressToBase64(original);
   if(lz.decompressFromBase64(packed)!==original)throw Error('River source round trip failed');
   return `import lz from 'lz-string';export default lz.decompressFromBase64('${packed}');`;
  }
 };
}
