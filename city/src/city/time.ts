// Which day it is, and the time.
export const START = Date.UTC(2026, 6, 19, 13, 23), DAY = 864e5;
export const today = () => Math.max(1, Math.floor((Date.now() - START) / DAY));
export const date = (n: number) => new Date(START + n * DAY).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
// The clock in the city is UTC, the same for everybody.
export const utc = () => (Date.now() / 36e5) % 24;
