// The city theme's background: a voxel city of cats where every day adds one resident. The cats
// go shopping, visit friends, nap and go home to bed by the clock in UTC. Drag to move, right-drag
// to look round, scroll or pinch to zoom, click anything for its name and a meow.
//
// The city itself is city/app.js (three.js and the city's code in one file, built from the
// repo's city folder with "npm run build:live"). It is far bigger than the rest of the page, so
// it is only fetched once this theme first comes on. Its sounds are listed in credits.txt.
{
  let wanted = false, asked = false;
  const start = () => {
    wanted = true;
    if (window.cityTheme) { run(); return; }
    if (asked) return;
    asked = true;
    const script = document.createElement('script');
    script.src = 'city/app.js';
    script.addEventListener('load', () => { if (wanted) run(); });
    script.addEventListener('error', () => { asked = false; });
    document.head.append(script);
  };
  // Without WebGL 2 the canvas goes, leaving the theme's plain background.
  const run = () => {
    try { window.cityTheme.start(); } catch (e) { console.warn(e); document.documentElement.classList.add('no-city'); }
  };
  const stop = () => { wanted = false; window.cityTheme?.stop(); };
  whileTheme('city', start, stop);
}
