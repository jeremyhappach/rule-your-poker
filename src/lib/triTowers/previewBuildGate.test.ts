import {afterEach,expect,it,vi} from 'vitest';
import type {UserConfigFnObject} from 'vite';
import config from '../../../vite.config';
afterEach(()=>vi.unstubAllEnvs());
it.each([
 ['1','preview','codex/async-responsiveness-20261206',true],
 ['1','production','codex/async-responsiveness-20261206',false],
 ['1','preview','main',false],
 ['1','preview','codex/another-preview',false],
 ['1','preview','',false],
 ['','preview','codex/async-responsiveness-20261206',false],
 ['1','development','codex/async-responsiveness-20261206',false],
])('gates the button for platform=%s environment=%s branch=%s',(platform,environment,branch,enabled)=>{
 vi.stubEnv('VERCEL',platform);vi.stubEnv('VERCEL_ENV',environment);vi.stubEnv('VERCEL_GIT_COMMIT_REF',branch);
 const result=(config as UserConfigFnObject)({command:'build',mode:'production'});
 expect(result.define?.__TRI_TOWERS_CONNECTION_CHECK__).toBe(JSON.stringify(enabled));
});
