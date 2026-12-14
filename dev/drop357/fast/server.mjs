import { createServer } from 'vite';
import react from '@vitejs/plugin-react-swc';
import { resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { setTimeout as sleep } from 'node:timers/promises';

export async function serveFixture(f, qualification, control, { arcade = false } = {}) {
  const origin = 'http://127.0.0.1:15589',
    entry = arcade ? 'dev/drop357/browser-entry.tsx' : 'dev/async-combined/review-fixture.tsx';
  let arcadeOperation;
  const fixtures = new Map([f, ...(control ? [control] : [])].flatMap(game => [game.actor, game.peer].map(id => [id,game])));
  const tokens = new Map([...fixtures.keys()].map(who => [randomUUID(),who]));
  const events = [];
  const fault = { loseFinal: false };
  const viewer = (req) =>
    tokens.get(
      (req.headers.cookie ?? '')
        .split('; ')
        .find((s) => s.startsWith('trial='))
        ?.slice(6),
    );
  const home = (f, s, who) => ({
    id: f.match,
    status: s.terminal ? 'settled' : 'active',
    policyVersion: 'delayed/sealed/1',
    revision: s.revision,
    serverAt: s.serverAt,
    realMoney: f.realMoney,
    offerHash: 'synthetic',
    organizer: f.actor,
    opponent: f.peer,
    players: [
      { id: f.actor, name: 'Fixture A' },
      { id: f.peer, name: 'Fixture B' },
    ],
    createdAt: new Date().toISOString(),
    acceptedAt: new Date().toISOString(),
    invitationExpiresAt: s.expiresAt,
    held: s.held,
    net: 0,
    exposure: 1,
    completed: Number(s.terminal),
    receipt: null,
    reviewsComplete: false,
    finaleViewed: false,
    lineup: [
      {
        id: f.child,
        ordinal: 1,
        game: '357-drop',
        stake: 1,
        config: f.cfg,
        starter: f.actor,
        actor: s.actor,
        segment: s.segment,
        revision: s.revision,
        terminal: s.terminal,
        flowVersion: s.flowVersion,
        round: s.round,
        regularRounds: 3,
        regularComplete: s.terminal,
        playable: s.actor === who && !s.terminal,
        completedRounds: { [who]: s.ownResults.length },
        expiresAt: s.expiresAt,
        scores: s.totals,
        pendingResults: s.pendingResults,
        reviewCount: 0,
        result: null,
      },
    ],
  });
  async function api(req, res, who, path) {
    const f=fixtures.get(who);
    try {
      if (req.method !== 'POST' || !who || req.headers.origin !== origin) throw Error('fixture:denied');
      let raw = '';
      for await (const chunk of req) {
        raw += chunk;
        if (raw.length > 5000) throw Error('fixture:body_size');
      }
      const body = JSON.parse(raw);
      let value;
      const event = { who, op: body.op ?? body.name, intent: body.intent?.type, at: performance.now() };
      events.push(event);
      const start=performance.now();
      const journal=['open','checkpoint','finish'].includes(body.op);
      if (path === '/api/arcade') {
        if (!arcade || req.headers.authorization !== 'Bearer '+who || body.game !== '357-drop') throw Error('fixture:denied');
        value = await arcadeOperation(f.rpc,who,'Fixture',body);
      } else if (path === '/fixture/rpc') {
        if (!arcade || body.name !== 'arcade_rules_help') throw Error('fixture:denied');
        value = f.cfg;
      } else if (path === '/api/delayed') {
        value = await f.state(who, body);
        if (qualification && body.op === 'action' && body.intent?.type === 'start') {
          value = await qualification.installDeck(f, who);
        }
      } else {
        let data = [];
        if (body.name === 'delayed_home' || body.name === 'delayed_reviews') {
          const s = await f.state(who);
          if (body.name === 'delayed_home') {
            data = home(f, s, who);

          } else
            data = {
              orderedReviews: true,
              events: [],
              terminal: s.terminal,
              actor: s.actor,
              segment: s.segment,
              revision: s.revision,
              started: !!s.board,
              expiresAt: s.expiresAt,
              held: s.held,
              serverAt: s.serverAt,
            };
        } else if (body.name === 'notification_preferences')
          data = { invitations: true, asyncDefault: true, quietEnabled: false };
        else if (body.name === 'delayed_lobby') {
          const s = await f.state(who);
          data = { matches: [home(f, s, who)], serverAt: s.serverAt, badge: { count: 0, version: 1 } };
        }
        value = { data };
      }
      if (journal) {
        if(body.op==='finish')event.committedAt=Date.now();
        event.serviceMs=performance.now()-start;
        event.bytes=Buffer.byteLength(JSON.stringify(value));
        if(body.op==='finish'&&fault.loseFinal){
          fault.loseFinal=false;
          res.writeHead(503);
          res.end('{"error":"Simulated lost committed reply"}');
          return;
        }
      }
      if (path !== '/fixture/read') await sleep(600);
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Cache-Control', 'no-store');
      const bodyText = JSON.stringify(value);
      if (qualification && journal) {
        if (!String(req.headers['accept-encoding']).includes('gzip'))
          throw Error('Expected gzip negotiation.');
        const compressed = gzipSync(bodyText, { level: 6 });
        res.setHeader('Content-Encoding', 'gzip');
        res.setHeader('Vary', 'Accept-Encoding');
        res.setHeader('Content-Length', compressed.length);
        event.encodedBytes = compressed.length;
        event.writeAt = Date.now();
        res.end(compressed);
      } else res.end(bodyText);
    } catch (e) {
      console.error('Fixture request failed', path, e.message);
      res.writeHead(409, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: e.message }));
    }
  }
  const server = await createServer({
    configFile: false,
    envFile: false,
    cacheDir: f.output + (arcade ? '/vite-arcade' : '/vite-async'),
    plugins: [
      {
        name: 'local-357-qualification',
        enforce: 'pre',
        configureServer(s) {
          s.middlewares.use(async (req, res, next) => {
            const path = req.url?.split('?')[0],
              who = viewer(req);
            const paths = arcade ? ['/api/arcade','/fixture/rpc'] : ['/api/delayed','/fixture/read'];
            if (paths.includes(path))
              return api(req, res, who, path);
            if (!path?.startsWith(arcade ? '/arcade' : '/delayed')) return next();
            if (!who) {
              res.writeHead(403);
              return res.end();
            }
            const html =
              '<!doctype html><html data-viewer="' +
              who +
              '"><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="root"></div><script>window.__REVIEW_PREVIEW__=true</script><script type="module" src="/' +
              entry +
              '"></script></body></html>';
            res.setHeader('Content-Type', 'text/html');
            const page = arcade ? html.replace('window.__REVIEW_PREVIEW__=true',
              'sessionStorage.setItem("lab-proof-user",'+JSON.stringify(who)+')') : html;
            res.end(await s.transformIndexHtml(req.url, page));
          });
        },
      },
      react(),
    ],
    optimizeDeps: { entries: [entry], include: ['canvas-confetti'] },
    resolve: {
      alias: [
        { find: '@/hooks/useAuthGuard', replacement: resolve(arcade ? 'dev/drop357/browser-client.ts' : 'dev/drop357/fast/auth.ts') },
        { find: '@/integrations/supabase/client', replacement: resolve(arcade ? 'dev/drop357/browser-client.ts' : 'dev/drop357/fast/transport.ts') },
        { find: '@', replacement: resolve('src') },
      ],
    },
    server: { host: '127.0.0.1', port: 15589, strictPort: true, hmr: false, watch: null },
  });
  if (arcade) ({arcadeOperation}=await server.ssrLoadModule('/server/arcade/service.ts'));
  await server.listen();
  return {
    origin,
    events,
    fault,
    close: () => server.close(),
    cookie: (who) => ({
      name: 'trial',
      value: [...tokens].find(([, v]) => v === who)[0],
      url: origin,
      httpOnly: true,
      sameSite: 'Strict',
    }),
  };
}
