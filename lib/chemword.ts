import { quizDay } from '@/lib/cheme-quiz';

/** Five to seven letters, each with one line to learn from. */
export const WORDS: [word: string, meaning: string][] = [
  ['VALVE', 'Opens, closes or partly blocks a line to control flow.'],
  ['STEAM', 'Water vapour, the most common way to carry heat around a plant.'],
  ['REFLUX', 'Condensed vapour sent back down a distillation column to improve the separation.'],
  ['ENZYME', 'A protein that acts as a catalyst in living things and bioreactors.'],
  ['BOILER', 'Burns fuel to turn water into steam.'],
  ['FILTER', 'Holds back solids and lets the fluid through.'],
  ['BAFFLE', 'A plate that directs flow in heat exchangers and stops swirling in stirred tanks.'],
  ['DIESEL', 'A petroleum fraction heavier than kerosene, used as engine fuel.'],
  ['ENERGY', 'The ability to do work. It can change form but is never lost.'],
  ['PRESS', 'Squeezes the liquid out of a wet solid.'],
  ['POLYMER', 'A very long molecule made of many small repeating units.'],
  ['MONOMER', 'The small molecule that links up to make a polymer.'],
  ['REACTOR', 'The vessel where the chemical reaction takes place.'],
  ['CYCLONE', 'Spins a gas so that the dust is thrown to the wall and drops out.'],
  ['ORIFICE', 'A plate with a hole; the pressure drop across it tells the flow rate.'],
  ['VENTURI', 'A smooth throat in a pipe, used to measure flow with little pressure loss.'],
  ['ENTROPY', 'A measure of disorder. The total never falls in a real process.'],
  ['CONVEY', 'To move solids along, by belt, screw or air.'],
  ['LIQUID', 'Has a fixed volume but takes the shape of its container.'],
  ['VAPOUR', 'A gas below its critical temperature, so pressure alone can condense it.'],
  ['PLASMA', 'An ionised gas, often called the fourth state of matter.'],
  ['SOLVENT', 'The liquid that dissolves another substance.'],
  ['SOLUTE', 'The substance that is dissolved.'],
  ['SLURRY', 'Solid particles carried in a liquid.'],
  ['SLUDGE', 'The thick solids left after treating waste water.'],
  ['DRYER', 'Removes moisture from a solid by evaporation.'],
  ['FLASH', 'Sudden partial boiling when the pressure of a hot liquid drops.'],
  ['PACKING', 'Pieces that fill a column to give gas and liquid more contact area.'],
  ['COLUMN', 'The tall vessel used for distillation and absorption.'],
  ['STAGE', 'One step of contact between phases, such as a tray.'],
  ['TRAYS', 'Plates in a column where vapour bubbles through liquid.'],
  ['WEEPING', 'Liquid leaking through tray holes when the vapour flow is too low.'],
  ['FOULING', 'Deposits on a heat exchanger that slow the heat transfer.'],
  ['SCALE', 'Hard mineral deposits left by water. Also, going from lab to plant is a ___-up.'],
  ['THERMAL', 'To do with heat, as in ___ conductivity.'],
  ['LAMINAR', 'Smooth flow in layers, at a low Reynolds number.'],
  ['VISCOUS', 'Thick and slow to flow, like honey.'],
  ['DENSITY', 'Mass per unit volume.'],
  ['ROTOR', 'The turning part of a machine such as a compressor or turbine.'],
  ['TURBINE', 'Turns the energy of a moving fluid into shaft work.'],
  ['PUMPS', 'They add energy to liquids to move them through pipes.'],
  ['NOZZLE', 'A narrowing outlet that speeds up a fluid.'],
  ['FLANGE', 'A bolted rim that joins two pipes or a pipe to a vessel.'],
  ['GASKET', 'A soft ring squeezed between flanges to stop leaks.'],
  ['ELBOW', 'A fitting that turns a pipe through a corner.'],
  ['MIXER', 'Blends materials until they are uniform.'],
  ['CRUSHER', 'Breaks large solids into smaller pieces.'],
  ['SIEVE', 'A mesh that sorts particles by size.'],
  ['POROUS', 'Full of tiny holes, like most solid catalysts.'],
  ['ZEOLITE', 'A crystal with molecule-sized pores, used as a catalyst and an adsorbent.'],
  ['SORBENT', 'A material that takes up a gas or liquid.'],
  ['AMMONIA', 'Made from nitrogen and hydrogen in the Haber process, mostly for fertiliser.'],
  ['METHANE', 'The main part of natural gas: CH₄.'],
  ['ETHANOL', 'The alcohol made by fermenting sugar: C₂H₅OH.'],
  ['BENZENE', 'The simplest aromatic ring: C₆H₆.'],
  ['TOLUENE', 'Benzene with a methyl group, a common solvent.'],
  ['ACETONE', 'The simplest ketone, a fast-drying solvent.'],
  ['PHENOL', 'Made with acetone in the cumene process.'],
  ['ETHENE', 'The starting point of polythene: C₂H₄.'],
  ['PROPANE', 'A main part of LPG: C₃H₈.'],
  ['BUTANE', 'Together with propane it makes up LPG: C₄H₁₀.'],
  ['NAPHTHA', 'A light petroleum fraction, cracked to make ethene.'],
  ['BITUMEN', 'The heaviest part of crude oil, used on roads.'],
  ['CRUDE', 'Petroleum as it comes out of the ground.'],
  ['CRACKER', 'A plant that breaks large hydrocarbons into smaller ones.'],
  ['BIOGAS', 'Methane and carbon dioxide made by bacteria without oxygen.'],
  ['BIOMASS', 'Plant and animal matter used as fuel or raw material.'],
  ['FERMENT', 'To turn sugar into alcohol or acids using microbes.'],
  ['YEAST', 'The microbe that turns sugar into ethanol.'],
  ['CARBON', 'The element at the heart of organic chemistry. Its activated form cleans water.'],
  ['OXYGEN', 'Separated from air by distilling it at very low temperature.'],
  ['ARGON', 'A noble gas from air, used to shield welding.'],
  ['HELIUM', 'The element with the lowest boiling point.'],
  ['SULPHUR', 'Removed from fuels and turned into sulphuric acid.'],
  ['CAUSTIC', '___ soda is sodium hydroxide.'],
  ['ALKALI', 'A base that dissolves in water.'],
  ['ACIDIC', 'With a pH below 7.'],
  ['BUFFER', 'A solution that resists changes in pH.'],
  ['TITRATE', 'To find a concentration by adding a measured solution.'],
  ['ISOMER', 'Same formula, different arrangement of atoms.'],
  ['OXIDISE', 'To make a substance lose electrons.'],
  ['ANODE', 'The electrode where oxidation happens.'],
  ['CATHODE', 'The electrode where reduction happens.'],
  ['MOLAR', 'Per mole, as in ___ mass.'],
  ['KELVIN', 'The unit of absolute temperature.'],
  ['PASCAL', 'The unit of pressure: one newton per square metre.'],
  ['JOULE', 'The unit of energy.'],
  ['RECYCLE', 'Sending unreacted feed back to the start of the process.'],
  ['PURGE', 'A small stream bled off so that unwanted material does not build up.'],
  ['BYPASS', 'A line that takes part of the flow around a unit.'],
  ['BATCH', 'Made in one lot at a time, not continuously.'],
  ['CHILLER', 'Cools water or another fluid below room temperature.'],
  ['FURNACE', 'Burns fuel to heat a process to high temperature.'],
  ['SENSOR', 'Measures something such as temperature, pressure or level.'],
  ['OFFSET', 'The steady error left by a controller with only proportional action.'],
  ['SAFETY', 'It comes first in every plant.'],
  ['HAZARD', 'Something with the potential to cause harm. HAZOP looks for these.'],
  ['LEACH', 'To dissolve something out of a solid with a liquid.'],
  ['STRIP', 'To remove a dissolved gas from a liquid using steam or air.'],
  ['CRYSTAL', 'A solid with atoms in a regular repeating pattern.'],
  ['OSMOSIS', 'Water crossing a membrane towards the stronger solution. Its reverse makes drinking water.'],
];

export const TRIES = 6;
const FIRST_DAY = Date.parse('2026-12-26T00:00:00Z') / 86_400_000;

export type Mark = 'right' | 'near' | 'none';
export type Stats = { played: number; wins: number; streak: number; best: number; lastWin: number };
export type Game = { day: number; guesses: string[]; stats: Stats };

export const NO_STATS: Stats = { played: 0, wins: 0, streak: 0, best: 0, lastWin: -1 };

/** Changes at midnight in India, like the question of the day. */
export const wordDay = quizDay;

export function gameNumber(day: number): number {
  return day - FIRST_DAY + 1;
}

export function wordFor(day: number): { word: string; meaning: string } {
  // 37 shares no factor with the number of words, so every word comes up before any repeats.
  const [word, meaning] = WORDS[(((day - FIRST_DAY) * 37 + 2) % WORDS.length + WORDS.length) % WORDS.length];
  return { word, meaning };
}

/** A letter guessed twice is only marked as often as the word has it, exact places first. */
export function markGuess(guess: string, word: string): Mark[] {
  const marks: Mark[] = Array.from(guess, (letter, i) => (letter === word[i] ? 'right' : 'none'));
  const left = Array.from(word).filter((letter, i) => guess[i] !== letter);
  Array.from(guess).forEach((letter, i) => {
    if (marks[i] === 'right') return;
    const at = left.indexOf(letter);
    if (at < 0) return;
    marks[i] = 'near';
    left.splice(at, 1);
  });
  return marks;
}

/** The best that is known about each letter, for the keyboard. */
export function letterMarks(guesses: string[], word: string): Record<string, Mark> {
  const rank = { none: 0, near: 1, right: 2 };
  const known: Record<string, Mark> = {};
  for (const guess of guesses) {
    markGuess(guess, word).forEach((mark, i) => {
      const letter = guess[i];
      if (!known[letter] || rank[mark] > rank[known[letter]]) known[letter] = mark;
    });
  }
  return known;
}

export function outcome(guesses: string[], word: string): 'playing' | 'won' | 'lost' {
  if (guesses[guesses.length - 1] === word) return 'won';
  return guesses.length >= TRIES ? 'lost' : 'playing';
}

/** Today's game: the saved one, or a new one that keeps the results so far. */
export function openGame(saved: Game | null, day: number): Game {
  return saved?.day === day ? saved : { day, guesses: [], stats: saved?.stats ?? NO_STATS };
}

export function addGuess(game: Game, guess: string): Game {
  const { word } = wordFor(game.day);
  if (outcome(game.guesses, word) !== 'playing') return game;
  const guesses = [...game.guesses, guess];
  const result = outcome(guesses, word);
  if (result === 'playing') return { ...game, guesses };
  const { played, wins, streak, best, lastWin } = game.stats;
  if (result === 'lost') return { ...game, guesses, stats: { played: played + 1, wins, streak: 0, best, lastWin } };
  const run = lastWin === game.day - 1 ? streak + 1 : 1;
  return { ...game, guesses, stats: { played: played + 1, wins: wins + 1, streak: run, best: Math.max(best, run), lastWin: game.day } };
}

/** Wins on days in a row. Still alive today if yesterday was won. */
export function winStreak(stats: Stats, day: number): number {
  return stats.lastWin >= day - 1 ? stats.streak : 0;
}

/** Coloured squares that do not give the word away. */
export function shareText(game: Game): string {
  const { word } = wordFor(game.day);
  const square = { right: '🟩', near: '🟧', none: '⬛' };
  const tries = outcome(game.guesses, word) === 'won' ? game.guesses.length : 'X';
  return [
    `ChemWord ${gameNumber(game.day)}: ${tries}/${TRIES}`,
    ...game.guesses.map((guess) => markGuess(guess, word).map((mark) => square[mark]).join('')),
  ].join('\n');
}
