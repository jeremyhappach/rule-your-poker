import {serve} from '../throw-practice/serve.mjs'
import * as bowling from '../../src/lib/bowling/rules.mjs'
serve(bowling, 4231, [
  'src/assets/audio/bowling-impact.wav',
  'src/lib/bowling/lane.mjs','src/lib/bowling/rules.mjs','src/components/bowling/play.mjs',
  'src/components/bowling/view.mjs','src/components/bowling/play.css',
])
