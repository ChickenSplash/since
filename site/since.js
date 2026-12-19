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

document.getElementById('since').textContent = 'since ' + START.toLocaleString('en-GB', {
  day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'UTC',
}) + ' UTC';

function update() {
  const now = new Date();
  let months = (now.getUTCFullYear() - START.getUTCFullYear()) * 12 + now.getUTCMonth() - START.getUTCMonth();
  if (addMonths(START, months) > now) months--;
  months = Math.max(months, 0);
  const d = wholeDays(addMonths(START, months), now);
  const days = wholeDays(START, now);

  document.getElementById('days').textContent = days;
  document.getElementById('unit').textContent = days === 1 ? 'day' : 'days';
  document.getElementById('md').textContent = `${plural(months, 'month')}, ${plural(d, 'day')}`;
  document.getElementById('ymd').textContent =
    `${plural(Math.floor(months / 12), 'year')}, ${plural(months % 12, 'month')}, ${plural(d, 'day')}`;
}

update();
setInterval(update, 1000);
