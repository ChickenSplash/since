// Runs before the page is drawn. Each visit gets one of the two themes at random:
// "cute" (no attribute) or "goth". since.js looks after the button that swaps them.
if (Math.random() < 0.5) document.documentElement.dataset.theme = 'goth';
