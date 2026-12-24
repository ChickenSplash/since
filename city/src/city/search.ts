// Cheapest route through any graph whose nodes are numbers.
// starts: [[node, cost]]; next(node, add) calls add(neighbour, cost); guess(node) never overestimates.
export function search(starts: [node: number, cost: number][], done: (node: number) => boolean, next: (node: number, add: (neighbour: number, cost: number) => void) => void, guess: (node: number) => number = () => 0): number[] | null {
  const best = new Map<number, number>(), from = new Map<number, number | null>(), heap: [total: number, node: number, cost: number][] = [], shut = new Set<number>();
  const push = (n: number, g: number) => { let i = heap.push([g + guess(n), n, g]) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => {
    const top = heap[0], last = heap.pop()!;
    if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } }
    return top;
  };
  for (const [n, g] of starts) if (!(best.get(n)! <= g)) { best.set(n, g); from.set(n, null); push(n, g); }
  while (heap.length) {
    const [, n, g] = pop();
    if (shut.has(n)) continue; shut.add(n);
    if (done(n)) { const path: number[] = []; for (let q: number | null = n; q !== null; q = from.get(q)!) path.push(q); return path.reverse(); }
    next(n, (o, c) => { if (!shut.has(o) && !(best.get(o)! <= g + c)) { best.set(o, g + c); from.set(o, n); push(o, g + c); } });
  }
  return null;
}
