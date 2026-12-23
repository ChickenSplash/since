// Runs the city and tells everybody who is watching. Listens on PORT for WebSockets from the pages in
// ORIGINS, and answers /healthz. Nothing about visitors is written down.
import { createServer } from 'node:http';
import { WebSocketServer } from 'ws';
import { World } from './world.js';
import { VERSION, RATE } from '../src/net/wire.js';

const STEPS = 2;                     // of the city for each time it is told
const FULL = 150, EACH = 12, SLOW = 512 * 1024;      // people at once, from one address, and how many bytes behind is too far

export function serve({ port = 3400, origins = [], world = new World(), log = console.log } = {}) {
  const from = new Map(); let busy = 0;
  const http = createServer((q, a) => { const ok = q.url === '/healthz'; a.writeHead(ok ? 200 : 404, { 'content-type': 'application/json' }); a.end(ok ? JSON.stringify({ day: world.day, watching: sockets.clients.size, ms: Number(busy.toFixed(3)) }) : '{}'); });
  // The proxy in front says who is really calling.
  const caller = (q) => q.headers['cf-connecting-ip'] ?? q.socket.remoteAddress;
  const sockets = new WebSocketServer({ server: http, maxPayload: 1024, perMessageDeflate: false, verifyClient: ({ origin, req }, answer) => {
    if (!origins.includes(origin)) return answer(false, 403); if (sockets.clients.size >= FULL || (from.get(caller(req)) ?? 0) >= EACH) return answer(false, 429); answer(true);
  } });
  sockets.on('connection', (s, q) => {
    const who = caller(q); from.set(who, (from.get(who) ?? 0) + 1); s.alive = true;
    s.on('close', () => { const n = from.get(who) - 1; if (n) from.set(who, n); else from.delete(who); });
    s.on('error', () => s.terminate()); s.on('pong', () => { s.alive = true; });
    s.on('message', () => s.close(1008));                      // nobody has anything to say yet
    const all = world.whole(); s.send(JSON.stringify({ hello: { v: VERSION, day: world.day }, news: all.news })); s.send(all.moves);
  });
  const tell = (what) => { for (const s of sockets.clients) if (s.readyState === 1) { if (s.bufferedAmount > SLOW) s.terminate(); else s.send(what); } };

  // Keeps time by the clock, not by how often it is called, and lets go of time lost to a pause.
  let last = performance.now(), owed = 0, n = 0; const dt = 1 / (RATE * STEPS);
  const beat = setInterval(() => {
    const now = performance.now(); owed = Math.min(owed + (now - last) / 1000, 0.5); last = now;
    while (owed >= dt) {
      owed -= dt; world.step(dt);
      if (++n % STEPS === 0) { const moves = world.moves(), news = world.news(); if (news) tell(JSON.stringify({ news })); tell(moves); }
    }
    busy += (performance.now() - now - busy) * 0.02;
  }, 1000 * dt / 2);
  const pulse = setInterval(() => { for (const s of sockets.clients) { if (!s.alive) { s.terminate(); continue; } s.alive = false; s.ping(); } }, 30000);
  http.listen(port, () => log(`day ${world.day}, listening on ${http.address().port}`));
  return { http, sockets, world, stop: () => { clearInterval(beat); clearInterval(pulse); for (const s of sockets.clients) s.close(1001); http.close(); } };
}
