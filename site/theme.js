// Runs before the page is drawn, so the saved theme is there from the first frame.
// Themes: "cute" (the default) and "goth". since.js looks after the button.
try {
  if (localStorage.getItem('since.theme') === 'goth') document.documentElement.dataset.theme = 'goth';
} catch (error) {
  // Storage can be blocked; the page then simply starts cute.
}
