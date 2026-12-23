# Since: the cat city

A voxel city that gains one resident a day. It is the `city` theme of [the Since page](https://since.chickensplash.dpdns.org/city), and a test page for looking at any day, hour or model.

## Running it

- `npm install`, then `npm run build` and open `index.html`.
- `npm test` checks the city, the models, everybody's day and moving about by hand.
- `npm run build:live` writes `../site/city/app.js`, the city the site serves. It goes live with the next deploy, see the [main README](../README.md).

## How it is laid out

| Folder | What is in it | May use |
|---|---|---|
| `src/city/` | The city's rules: who lives where, what stands where, what is solid, everybody's day and the traffic. Draws nothing, so it runs in Node too. | `models` |
| `src/models/` | Every model, written as code, and the voxels they are made of. | `city` (numbers only) |
| `src/play/` | Being somebody in the city. `player.js` is the rules of moving, and also draws nothing. The rest is the camera, the keys and the wardrobe. | `city`, `models`, `draw` |
| `src/draw/` | The picture: light, crowds, levels of detail, the camera and the pointer. | `city`, `models` |
| `src/net/` | The line between the server and the browser. `wire.js` is what they say, used by both; `link.js` and `shared.js` are the browser's end. | `city` |
| `server/` | The server. `world.js` runs the one city everybody sees, `server.js` tells them about it. | `src/city`, `src/net` |
| `src/sound/` | Meows and music. | `city`, `models` |
| `src/pages/` | One file for each page: `test.js` and `live.js`. They only connect the rest to buttons. | everything |

Things to keep true:

- **The city is a function of the day.** `city(n + 1)` only ever adds to `city(n)`. `test/city.test.mjs` holds it to that.
- **One layout.** `city/layout.js` says where everything stands. The picture and `city/ground.js` (what is solid) are both made from it, so they can't disagree.
- **`city/` and `play/player.js` never touch the page, the clock or chance.** Time and input are handed to them, so a server can run the same files.
- **The residents come from one of two places**, a `Town` of the page's own or a `SharedTown` moved by the server. They look the same to the picture, and `CityView.share()` swaps them.
- **Players are moved in equal steps** of 1/60 s from what is held down. The picture is drawn part way between two steps.

## Checking a change

- `npm run server`, then tick "the server's residents" on the test page, for a shared city on this machine.
- `node dev/shared.mjs <address> [container]` compares two browsers on one page, and what happens when the server goes away.
- `node dev/still.mjs <folder>` takes pictures with chance taken out, to compare before and after a change that should alter nothing.
- `node dev/walk.mjs <folder> [hour]` walks and drives about with real key presses.
- `dev/nest.sh node dev/real.mjs 157 3650` measures speed in a real, invisible Firefox. Add `walk` to measure while driving.
