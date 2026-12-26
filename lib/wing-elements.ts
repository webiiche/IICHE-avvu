const SYMBOLS: [match: RegExp, symbol: string][] = [
  [/multimedia|graphics/i, 'Mm'],
  [/public relations/i, 'Pr'],
  [/research/i, 'Rd'],
  [/logistics|event/i, 'Ev'],
  [/k-?12|industrial/i, 'K'],
  [/documentation|editorial/i, 'Dc'],
  [/web/i, 'Wd'],
  [/liaison/i, 'Li'],
];

/** The wings are shown like a periodic table. A new wing gets the first two letters of its name. */
export function wingSymbol(name: string): string {
  return SYMBOLS.find(([match]) => match.test(name))?.[1] ?? name.slice(0, 1).toUpperCase() + name.slice(1, 2).toLowerCase();
}
