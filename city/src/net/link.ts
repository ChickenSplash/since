// The browser's end of the line to the server. While it is up the residents are the server's, the same
// for everybody. If it can't be reached, or goes quiet, the page is told to look after its own.
//
// Somebody who wants to join in is a visitor: { look, back(state), sorry(why) }. They are let back in by
// themselves whenever the line returns.
import { VERSION, isStates, packState, readStates } from './wire.ts';
import { SharedTown } from './shared.ts';
import type { PageSays, ServerSays, State, Why } from './wire.ts';
import type { Look } from '../play/looks.ts';

const QUIET = 4000, GRACE = 4000, FIRST = 1800;    // ms: silence that means the line is dead; how long to hope for another; and the first time

// look: what they look like. back(): the server puts them somewhere. sorry(): it can't have them.
export interface Joiner { look: Look; back(state: State): void; sorry(why: Why): void }
type Timer = ReturnType<typeof setTimeout>;

export class Link {
  address!: string; shared!: (town: SharedTown) => void; alone!: () => void; town!: SharedTown;
  on!: boolean; up!: boolean; lost?: boolean; tries!: number; visitor!: Joiner | null; socket?: WebSocket | null; again?: Timer; hope?: Timer; watch?: Timer;
  // shared(town): the residents are now this town's. alone(): they are ours to look after.
  constructor(address: string, { shared, alone }: Pick<Link, 'shared' | 'alone'>) { Object.assign(this, { address, shared, alone, town: new SharedTown(), on: false, up: false, tries: 0, visitor: null }); }
  open() { if (this.on) return; this.on = true; this.lost = false; this.tries = 0; this.town.forget(); this.shared(this.town); this.despair(FIRST); this.dial(); }
  close() { this.on = this.up = false; clearTimeout(this.again); clearTimeout(this.hope); clearInterval(this.watch); this.socket?.close(); this.socket = null; }
  // Everybody waits where they are for a while before the page takes over.
  despair(ms: number) { clearTimeout(this.hope); this.hope = setTimeout(() => { if (this.on && !this.up) { this.lost = true; this.alone(); } }, ms); }

  // ---- joining in ---------------------------------------------------------------------------------
  say(what: PageSays | ArrayBuffer) { if (this.up && this.socket?.readyState === 1) this.socket.send(what instanceof ArrayBuffer ? what : JSON.stringify(what)); }
  join(visitor: Joiner) { this.visitor = visitor; this.say({ look: visitor.look }); }         // also after changing clothes
  tell(state: State) { if (this.town.company.me) this.say(packState(state)); }
  leave() { if (this.visitor) this.say({ bye: true }); this.visitor = null; const { company } = this.town; company.gone([company.me]); company.me = 0; }

  dial() {
    const socket = this.socket = new WebSocket(this.address); socket.binaryType = 'arraybuffer'; let last = performance.now();
    clearInterval(this.watch); this.watch = setInterval(() => { if (performance.now() - last > QUIET + 4000 * (!this.up as unknown as number)) this.drop(socket); }, 1000);
    socket.onmessage = ({ data }) => {
      if (socket !== this.socket) return; last = performance.now(); const { town } = this;
      if (typeof data !== 'string') { if (isStates(data)) town.company.states(readStates(data)); else town.moves(data); return; }
      const said: ServerSays = JSON.parse(data);
      if (said.hello) {
        // Another version: leave it be until the page is reloaded.
        if (said.hello.v !== VERSION) { this.close(); return this.alone(); }
        clearTimeout(this.hope); this.up = true; this.tries = 0; town.forget(); if (this.lost) { this.lost = false; this.shared(town); }
        if (this.visitor) this.join(this.visitor);
      }
      if (said.news) town.news(said.news); if (said.calls) town.calls.push(...said.calls);
      if (said.visitors) town.company.looks(said.visitors); if (said.gone) town.company.gone(said.gone);
      if (!this.visitor) return;
      if (said.you) town.company.me = said.you; if (said.back) this.visitor.back(said.back);
      if (said.sorry) { town.company.me = 0; this.visitor.sorry(said.sorry); }
    };
    socket.onclose = () => this.drop(socket);
  }
  drop(socket: WebSocket) {
    if (socket !== this.socket) return; this.socket = null; clearInterval(this.watch); socket.close(); this.town.company.forget();
    if (!this.on) return; if (this.up) { this.up = false; this.despair(GRACE); }
    // Not all at once, when a server comes back to a crowd.
    this.again = setTimeout(() => this.dial(), Math.min(60000, 800 * 2 ** this.tries++) * (0.7 + Math.random() * 0.6));
  }
}
