// The browser's end of the line to the server. While it is up the residents are the server's, the same
// for everybody. If it can't be reached, or goes quiet, the page is told to look after its own.
import { VERSION } from './wire.js';
import { SharedTown } from './shared.js';

const QUIET = 4000, GRACE = 4000, FIRST = 1800;    // ms: silence that means the line is dead; how long to hope for another; and the first time

export class Link {
  // shared(town): the residents are now this town's. alone(): they are ours to look after.
  constructor(address, { shared, alone }) { Object.assign(this, { address, shared, alone, town: new SharedTown(), on: false, up: false, tries: 0 }); }
  open() { if (this.on) return; this.on = true; this.lost = false; this.tries = 0; this.town.forget(); this.shared(this.town); this.despair(FIRST); this.dial(); }
  close() { this.on = this.up = false; clearTimeout(this.again); clearTimeout(this.hope); clearInterval(this.watch); this.socket?.close(); this.socket = null; }
  // Everybody waits where they are for a while before the page takes over.
  despair(ms) { clearTimeout(this.hope); this.hope = setTimeout(() => { if (this.on && !this.up) { this.lost = true; this.alone(); } }, ms); }

  dial() {
    const socket = this.socket = new WebSocket(this.address); socket.binaryType = 'arraybuffer'; let last = performance.now();
    clearInterval(this.watch); this.watch = setInterval(() => { if (performance.now() - last > QUIET + 4000 * !this.up) this.drop(socket); }, 1000);
    socket.onmessage = ({ data }) => {
      if (socket !== this.socket) return; last = performance.now();
      if (typeof data !== 'string') return this.town.moves(data);
      const said = JSON.parse(data);
      if (said.hello) {
        // Another version: leave it be until the page is reloaded.
        if (said.hello.v !== VERSION) { this.close(); return this.alone(); }
        clearTimeout(this.hope); this.up = true; this.tries = 0; this.town.forget(); if (this.lost) { this.lost = false; this.shared(this.town); }
      }
      if (said.news) this.town.news(said.news);
    };
    socket.onclose = () => this.drop(socket);
  }
  drop(socket) {
    if (socket !== this.socket) return; this.socket = null; clearInterval(this.watch); socket.close();
    if (!this.on) return; if (this.up) { this.up = false; this.despair(GRACE); }
    // Not all at once, when a server comes back to a crowd.
    this.again = setTimeout(() => this.dial(), Math.min(60000, 800 * 2 ** this.tries++) * (0.7 + Math.random() * 0.6));
  }
}
