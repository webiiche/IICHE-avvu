export const ELEMENTS: [symbol: string, name: string][] = [
  ['H', 'Hydrogen'], ['He', 'Helium'], ['Li', 'Lithium'], ['Be', 'Beryllium'], ['B', 'Boron'], ['C', 'Carbon'], ['N', 'Nitrogen'], ['O', 'Oxygen'], ['F', 'Fluorine'], ['Ne', 'Neon'],
  ['Na', 'Sodium'], ['Mg', 'Magnesium'], ['Al', 'Aluminium'], ['Si', 'Silicon'], ['P', 'Phosphorus'], ['S', 'Sulphur'], ['Cl', 'Chlorine'], ['Ar', 'Argon'], ['K', 'Potassium'], ['Ca', 'Calcium'],
  ['Ti', 'Titanium'], ['V', 'Vanadium'], ['Cr', 'Chromium'], ['Mn', 'Manganese'], ['Fe', 'Iron'], ['Co', 'Cobalt'], ['Ni', 'Nickel'], ['Cu', 'Copper'], ['Zn', 'Zinc'], ['Ga', 'Gallium'],
  ['Ge', 'Germanium'], ['As', 'Arsenic'], ['Se', 'Selenium'], ['Br', 'Bromine'], ['Kr', 'Krypton'], ['Rb', 'Rubidium'], ['Sr', 'Strontium'], ['Zr', 'Zirconium'], ['Mo', 'Molybdenum'], ['Ru', 'Ruthenium'],
  ['Rh', 'Rhodium'], ['Pd', 'Palladium'], ['Ag', 'Silver'], ['Cd', 'Cadmium'], ['Sn', 'Tin'], ['Sb', 'Antimony'], ['I', 'Iodine'], ['Xe', 'Xenon'], ['Cs', 'Caesium'], ['Ba', 'Barium'],
  ['W', 'Tungsten'], ['Pt', 'Platinum'], ['Au', 'Gold'], ['Hg', 'Mercury'], ['Pb', 'Lead'], ['Bi', 'Bismuth'], ['Rn', 'Radon'], ['Ra', 'Radium'], ['Th', 'Thorium'], ['U', 'Uranium'],
];

export type Round = { ask: string; toName: boolean; options: string[]; right: string };

/** A symbol to name, or a name to find the symbol of, with three others that start alike where possible. */
export function elementRound(before: string | null, random: () => number = Math.random): Round {
  const from = ELEMENTS.filter(([symbol, name]) => symbol !== before && name !== before);
  const [symbol, name] = from[Math.floor(random() * from.length)];
  const toName = random() < 0.5;
  const own = toName ? name : symbol;
  const others = ELEMENTS.filter(([other]) => other !== symbol)
    .map(([s, n]) => ({ text: toName ? n : s, rank: random() + (n[0] === name[0] || s[0] === symbol[0] ? 0 : 0.8) }))
    .sort((a, b) => a.rank - b.rank)
    .slice(0, 3)
    .map(({ text }) => text);
  others.splice(Math.floor(random() * 4), 0, own);
  return { ask: toName ? symbol : name, toName, options: others, right: own };
}
