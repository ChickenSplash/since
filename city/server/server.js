// Runs the city and tells everybody who is watching, and passes on what those who have joined in do.
// Listens on PORT for WebSockets from the pages in ORIGINS, and answers /healthz. Nothing about
// visitors is written down. What is said is in ../src/net/wire.js.
import { createServer } from 'node:http';
import { WebSocketServer } from 'ws';
import { World } from './world.js';
import { VERSION, RATE, PEOPLE, readState } from '../src/net/wire.js';

const STEPS = PEOPLE / RATE;         // of the city for each time its residents' moves are told
const FULL = 150, EACH = 12, SLOW = 512 * 1024;      // people at once, from one address, and how many bytes behind is too far
const CHATTY = 90;                   // messages a second from one page: far more than any page sends

export function serve({ port = 3400, origins = [], world = new World(), log = console.log } = {}) {
  const from = new Map(), { visitors } = world; let busy = 0;
  const http = createServer((q, a) => { const ok = q.url === '/healthz'; a.writeHead(ok ? 200 : 404, { 'content-type': 'application/json' }); a.end(ok ? JSON.stringify({ day: world.day, watching: sockets.clients.size, playing: visitors.all.size, ms: Number(busy.toFixed(3)) }) : '{}'); });
  // The proxy in front says who is really calling.
  const caller = (q) => q.headers['cf-connecting-ip'] ?? q.socket.remoteAddress;
  const sockets = new WebSocketServer({ server: http, maxPayload: 1024, perMessageDeflate: false, verifyClient: ({ origin, req }, answer) => {
    if (!origins.includes(origin)) return answer(false, 403); if (sockets.clients.size >= FULL || (from.get(caller(req)) ?? 0) >= EACH) return answer(false, 429); answer(true);
  } });
  sockets.on('connection', (s, q) => {
    const who = caller(q); from.set(who, (from.get(who) ?? 0) + 1); Object.assign(s, { alive: true, id: 0, said: 0, put: -9 });
    s.on('close', () => { visitors.leave(s.id); const n = from.get(who) - 1; if (n) from.set(who, n); else from.delete(who); });
    s.on('error', () => s.terminate()); s.on('pong', () => { s.alive = true; });
    s.on('message', (data, binary) => { if (++s.said > CHATTY || !hear(s, data, binary)) s.close(1008); });
    const all = world.whole(); s.send(JSON.stringify({ hello: { v: VERSION, day: world.day }, news: all.news, visitors: all.visitors })); s.send(all.moves); s.send(all.states);
  });
  // What a page says. False if it makes no sense.
  function hear(s, data, binary) {
    if (binary) {
      const state = readState(data.buffer.slice(data.byteOffset, data.byteOffset + data.length)); if (!state) return false;
      // Late by a moment after being shown out is no crime.
      if (!s.id || visitors.move(s.id, state, world.seconds)) return true;
      const was = visitors.all.get(s.id)?.state; if (was && world.seconds - s.put > 0.25) { s.put = world.seconds; s.send(JSON.stringify({ back: was })); }
      return true;
    }
    let said; try { said = JSON.parse(data); } catch { return false; }
    if (said?.bye) { visitors.leave(s.id); s.id = 0; return true; }
    const id = said?.look ? visitors.join(s.id, said.look) : null; if (id === null) return false;
    if (id !== s.id || !id) s.send(JSON.stringify(id ? { you: id } : { sorry: 'full' })); s.id = id; return true;
  }
  const tell = (what) => { for (const s of sockets.clients) if (s.readyState === 1) { if (s.bufferedAmount > SLOW) s.terminate(); else s.send(what); } };

  // Keeps time by the clock, not by how often it is called, and lets go of time lost to a pause.
  let last = performance.now(), owed = 0, n = 0; const dt = 1 / PEOPLE;
  const beat = setInterval(() => {
    const now = performance.now(); owed = Math.min(owed + (now - last) / 1000, 0.5); last = now;
    while (owed >= dt) {
      owed -= dt; world.step(dt);
      const note = { visitors: visitors.comings() ?? undefined, gone: visitors.goings() ?? undefined, calls: world.calls() ?? undefined }, states = world.states(), told = ++n % STEPS === 0;
      if (told) note.news = world.news() ?? undefined;
      if (Object.values(note).some(Boolean)) tell(JSON.stringify(note)); if (states) tell(states); if (told) tell(world.moves());
    }
    busy += (performance.now() - now - busy) * 0.02;
  }, 1000 * dt / 2);
  const second = setInterval(() => {
    for (const s of sockets.clients) s.said = 0;
    const away = visitors.away(world.seconds); for (const s of sockets.clients) if (s.id && away.includes(s.id)) { visitors.leave(s.id); s.id = 0; s.send(JSON.stringify({ sorry: 'idle' })); }
  }, 1000);
  const pulse = setInterval(() => { for (const s of sockets.clients) { if (!s.alive) { s.terminate(); continue; } s.alive = false; s.ping(); } }, 30000);
  http.listen(port, () => log(`day ${world.day}, listening on ${http.address().port}`));
  return { http, sockets, world, stop: () => { clearInterval(beat); clearInterval(second); clearInterval(pulse); for (const s of sockets.clients) s.close(1001); http.close(); } };
}
