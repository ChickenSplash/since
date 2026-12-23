// Runs in the head, before the page is drawn.
//
// The page's themes, in the order the word on the floor steps through them. To add a theme:
//   1. a line here (id, and the word the switch shows for it, which is also its address: /gothic),
//   2. themes/<id>.css, linked from index.html: its colours under :root[data-theme="<id>"],
//      its art swaps, and [data-theme="<id>"] [data-only~="<id>"] { display: block; },
//   3. data-only="<id>" on any decoration in index.html that only that theme shows,
//   4. if it has scenery animated in script, a file that calls whileTheme() (see sea.js), drawing
//      on a <canvas class="backdrop" data-only="<id>">.
const THEMES = [
  { id: 'cute', word: 'cute' },
  { id: 'goth', word: 'gothic' },
  { id: 'mermaid', word: 'mermaid' },
  { id: 'occult', word: 'occult' },
  { id: 'cottage', word: 'cottage' },
  { id: 'city', word: 'city' },
];

// The address can name one, such as /city. Otherwise each visit gets one at random. Nothing is remembered.
document.documentElement.dataset.theme =
  (THEMES.find((t) => `/${t.word}` === location.pathname) ?? THEMES[Math.floor(Math.random() * THEMES.length)]).id;

// Calls start() when theme id comes on and stop() when it goes off, so scenery drawn in script
// costs nothing while another theme is showing.
function whileTheme(id, start, stop) {
  const root = document.documentElement;
  let on = false;
  const sync = () => {
    const now = root.dataset.theme === id;
    if (now !== on) {
      on = now;
      (on ? start : stop)();
    }
  };
  new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  sync();
}
