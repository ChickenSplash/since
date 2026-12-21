// Runs before the page is drawn. Each visit gets one of the three themes at random:
// "cute" (no attribute), "goth" or "mermaid". since.js looks after the button that swaps them.
{
  const pick = ['cute', 'goth', 'mermaid'][Math.floor(Math.random() * 3)];
  if (pick !== 'cute') document.documentElement.dataset.theme = pick;
}
