# Since: the cat city

A voxel city that gains one resident a day. It is the `city` theme of [the Since page](https://since.chickensplash.dpdns.org/city), and a test page for looking at any day, hour or model.

## Running it

- `npm install`, then `npm run build` and open `index.html`.
- `npm test` checks the city, the models, everybody's day and moving about by hand.
- `npm run build:live` writes `../site/city/app.js`, the city the site serves. It goes live with the next deploy, see the [main README](../README.md).

## How it is laid out

| Folder | What is in it | May use |
|---|---|---|
| `src/city/` | The city's rules: who lives where, what stands where, what is solid, everybody's day and the traffic, and how they take to somebody in their way (`react.js`). Draws nothing, so it runs in Node too. | `models` |
| `src/models/` | Every model, written as code, and the voxels they are made of. | `city` (numbers only) |
| `src/play/` | Being somebody in the city. `player.js` is the rules of moving, and also draws nothing. The rest is the camera, the keys, the wardrobe and what is on the screen (`hud.js`, styled by `../site/city/play.css` on both pages). | `city`, `models`, `draw` |
| `src/draw/` | The picture: light, crowds, levels of detail, the camera and the pointer. | `city`, `models` |
| `src/net/` | The line between the server and the browser. `wire.js` is what they say, used by both. The rest is the browser's end: `link.js` is the line, `shared.js` the residents, `company.js` the other visitors. | `city`, `play/looks.js` |
| `server/` | The server. `world.js` runs the one city everybody sees, `visitors.js` keeps and checks who is walking about in it, `server.js` tells everybody. | `src/city`, `src/net`, `src/play` (`player.js`, `looks.js`) |
| `src/sound/` | Meows and music. | `city`, `models` |
| `src/pages/` | One file for each page: `test.js` and `live.js`. They only connect the rest to buttons. | everything |

Things to keep true:

- **The city is a function of the day.** `city(n + 1)` only ever adds to `city(n)`. `test/city.test.mjs` holds it to that.
- **One layout.** `city/layout.js` says where everything stands. The picture and `city/ground.js` (what is solid) are both made from it, so they can't disagree.
- **`city/` and `play/player.js` never touch the page, the clock or chance.** Time and input are handed to them, so a server can run the same files.
- **The residents come from one of two places**, a `Town` of the page's own or a `SharedTown` moved by the server. They look the same to the picture, and `CityView.share()` swaps them.
- **Visitors move in their own browser**, so it feels immediate, and tell the server 20 times a second. The server refuses what can't be (`visitors.js`) and puts them back. Others see them about a fifth of a second late.
- **Everybody by hand is a box** (`city/boxes.js`), solid to each other and to the residents' cars. Whoever runs the town, a page or the server, fills in `town.inTheWay` before each tick, and that is all the residents know of them.
- **Nothing anybody types reaches anybody else.** Looks and names are picked from lists, and `lookOf()` throws away anything that isn't on them.
- **Players are moved in equal steps** of 1/60 s from what is held down. The picture is drawn part way between two steps.

## Checking a change

- `npm run server`, then tick "the server's residents" on the test page, for a shared city on this machine.
- `node dev/shared.mjs <address> [container]` compares two browsers on one page, and what happens when the server goes away.
- `node dev/still.mjs <folder>` takes pictures with chance taken out, to compare before and after a change that should alter nothing.
- `node dev/meet.mjs <address> <folder> [container]` has a desktop and a phone meet, and walk on while the server goes away.
- `node dev/block.mjs <folder>` stands in front of a car and drives at a cat.
- `node dev/drag.mjs <address> [firefox]` looks round after everything that could get the page selected, which once had the browser drag the picture instead.
- `node dev/walk.mjs <folder> [hour]` walks and drives about with real key presses.
- `dev/nest.sh node dev/real.mjs 157 3650` measures speed in a real, invisible Firefox. Add `walk` to measure while driving.
