// 19 July 2026, 13:23 UTC (14:23 UK time). A fixed instant: every visitor counts from the same moment
// shown in UTC.
const START = new Date('2026-07-19T13:23:00Z');

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// Counting is all in UTC, so it is the same for every visitor and ticks over at 13:23 UTC all year.
// The start moved on by whole calendar months (31st -> last day of a short month).
function addMonths(date, n) {
  const d = new Date(date);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + n);
  d.setUTCDate(Math.min(day, new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()));
  return d;
}

// Whole 24-hour periods from a to b.
const wholeDays = (a, b) => Math.max(Math.floor((b - a) / 864e5), 0);

const $ = (id) => document.getElementById(id);

$('since').textContent = 'since ' + START.toLocaleString('en-GB', {
  day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'UTC',
}) + ' UTC';

// The big number is one element per digit, so each can bob by itself and one can carry the kitten.
// The kitten moves to a different digit each day, and skips the 1s: they are too narrow to sit on.
let shown = null;
function showDays(days) {
  if (days === shown) return;
  shown = days;
  const text = String(days);
  const seats = [...text].map((ch, i) => i).filter((i) => text[i] !== '1');
  const seat = seats.length ? seats[days % seats.length] : 0;
  const number = $('days');
  number.dataset.len = text.length;
  number.setAttribute('aria-label', text);
  number.replaceChildren(...[...text].map((ch, i) => {
    const digit = document.createElement('span');
    digit.className = 'digit';
    digit.dataset.d = ch;
    digit.textContent = ch;
    if (i === seat) {
      digit.classList.add('seat');
      const kitten = document.createElement('i');
      kitten.className = 'sprite kitten';
      kitten.setAttribute('aria-hidden', 'true');
      digit.append(kitten);
    }
    return digit;
  }));
}

function update() {
  const now = new Date();
  let months = (now.getUTCFullYear() - START.getUTCFullYear()) * 12 + now.getUTCMonth() - START.getUTCMonth();
  if (addMonths(START, months) > now) months--;
  months = Math.max(months, 0);
  const d = wholeDays(addMonths(START, months), now);
  const days = wholeDays(START, now);

  showDays(days);
  $('unit').textContent = days === 1 ? 'day' : 'days';
  $('md').textContent = `${plural(months, 'month')}, ${plural(d, 'day')}`;
  $('ymd').textContent =
    `${plural(Math.floor(months / 12), 'year')}, ${plural(months % 12, 'month')}, ${plural(d, 'day')}`;
}

update();
setInterval(update, 1000);

// ---- decoration only from here on ------------------------------------

// The word on the left of the floor moves on to the next theme: cute, gothic, mermaid and round again.
// Nothing is remembered: theme.js picks one at random on every visit.
{
  const themes = [
    { id: 'cute', word: 'cute', colour: '#ffc4d9' },
    { id: 'goth', word: 'gothic', colour: '#cbb2ee' },
    { id: 'mermaid', word: 'mermaid', colour: '#2eb7b5' },
  ];
  const root = document.documentElement;
  const button = $('switch');
  const colour = document.querySelector('meta[name="theme-color"]');
  const current = () => Math.max(0, themes.findIndex((t) => t.id === (root.dataset.theme || 'cute')));
  const show = () => {
    const now = themes[current()], next = themes[(current() + 1) % themes.length];
    button.textContent = next.word;
    button.setAttribute('aria-label', `Switch to the ${next.word} theme`);
    colour.content = now.colour;
  };
  button.addEventListener('click', () => {
    const next = themes[(current() + 1) % themes.length];
    if (next.id === 'cute') delete root.dataset.theme; else root.dataset.theme = next.id;
    show();
  });
  button.hidden = false;
  show();
}

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const spritePx = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--s'));

// Hearts floating up behind the card. Fixed seeds, so the page looks the same on every visit.
if (!calm) {
  const hearts = $('hearts');
  for (let i = 0; i < 16; i++) {
    const r = (n) => ((i * 7919 + n * 104729) % 1000) / 1000;
    const heart = document.createElement('i');
    const duration = 16 + r(1) * 18;
    heart.style.left = `${(i * 6.25 + r(2) * 5).toFixed(2)}%`;
    heart.style.setProperty('--k', `calc(${1 + Math.floor(r(3) * 3)} * var(--s))`);
    heart.style.opacity = (0.35 + r(4) * 0.4).toFixed(2);
    heart.style.animationDuration = `${duration.toFixed(1)}s`;
    heart.style.animationDelay = `${(-r(5) * duration).toFixed(1)}s`;
    hearts.append(heart);
  }
}

// The white cat patrols the floor: walks, stops for a tail swish, turns round at the edges.
// Sheet frames: 0 to 3 standing, 4 to 7 walking, all facing right. It moves two sprite pixels a frame.
// The sheet's second row is the same frames with the eyes half shut: one frame of it every few seconds is a blink.
{
  const cat = $('catto');
  let x = 0, facing = 1, frame = 0, restFor = 0, blinkIn = 20;
  const draw = (index) => {
    const s = spritePx();
    cat.style.backgroundPositionX = `${-40 * s * index}px`;
    cat.style.backgroundPositionY = `${blinkIn === 0 ? -40 * s : 0}px`;
    cat.style.transform = `translateX(${x * s}px) scaleX(${facing})`;
  };
  const step = () => {
    const width = Math.floor(innerWidth / spritePx());
    frame++;
    if (--blinkIn < 0) blinkIn = 20 + Math.floor(Math.random() * 27);
    if (restFor > 0) {
      restFor--;
      draw(frame % 4);
      return;
    }
    x += 2 * facing;
    if (x > width - 34) facing = -1;
    if (x < -6) facing = 1;
    if (Math.random() < 0.012) restFor = 14 + Math.floor(Math.random() * 20);
    draw(4 + frame % 4);
  };
  x = 60;
  draw(0);
  if (!calm) setInterval(step, 150);
  addEventListener('resize', () => draw(frame % 4));
}

// A little burst of hearts wherever the page is clicked or tapped.
if (!calm) {
  addEventListener('pointerdown', (event) => {
    if (event.target.closest('a, button')) return;
    const s = spritePx();
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2 + Math.random() * 0.8;
      const reach = (10 + Math.random() * 10) * s;
      const heart = document.createElement('i');
      heart.className = 'pop';
      heart.style.left = `${event.clientX}px`;
      heart.style.top = `${event.clientY}px`;
      heart.style.setProperty('--dx', `${Math.round(Math.cos(angle) * reach)}px`);
      heart.style.setProperty('--dy', `${Math.round(Math.sin(angle) * reach - 6 * s)}px`);
      heart.addEventListener('animationend', () => heart.remove());
      document.body.append(heart);
    }
  });
}
