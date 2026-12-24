import {serve} from '../throw-practice/serve.mjs'
import * as darts from '../../src/lib/darts/rules.mjs'
serve(darts, 4232, [
  'src/assets/audio/darts-impact.wav',
  'src/lib/darts/board.mjs','src/lib/darts/rules.mjs','src/components/darts/play.mjs',
  'src/components/darts/view.mjs','src/components/darts/play.css',
])
