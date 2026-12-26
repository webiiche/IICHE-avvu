import { NO_STATS, type Stats } from '@/lib/chemword';

/**
 * One ladder a day: from the first word to the last, one letter at a time.
 * Every pair here can be done with everyday words, and no other words make it shorter. The test checks all of them.
 * Monday is the shortest, Sunday the longest. Every pair has a word from chemical engineering.
 */
export const LADDERS: string[] = [
  'LEAD GOLD', 'ROAM BASE', 'PORK DOSE', 'BELL TIME', 'CART TUBE', 'SEAL HOOD', 'WORK CURL', 'LEAK BALD', 'REAR WIRE',
  'GATE LACK', 'PIPE TELL', 'SILK TASK', 'HAZE HEAT', 'POSE MILL', 'TIDE HAIL', 'BOIL TINY', 'FIST RUST', 'SENT LOAD',
  'CASH TEST', 'ROSE CELL', 'BEAR SAND', 'LEAD CLAY', 'HIVE BULB', 'BILL MINE', 'LINE CORN', 'REAL BOND', 'TIME COST',
  'VANE VENT', 'GOLD SAIL', 'SUNG LEAK', 'FULL PUMP', 'WIRE WOOL', 'WING CORE', 'SOOT RULE', 'BULL HEAT', 'TORN RAYS',
  'NORM SALT', 'ROVE TIDE', 'SEAL BOLT', 'REST DISK', 'BOIL MASS', 'TOIL SAND', 'TANK COOL', 'GULF FOAM', 'LOAD BOAT',
  'LOCK CORN', 'MIST NOSE', 'COOK TIME', 'IONS TUBE', 'VENT SLIM', 'CAME LEAK', 'MINE HUNT', 'PUMP BULB', 'MILK BASE',
  'LEAD SOOT', 'NOTE PURE', 'DINE RAYS', 'TAPE HEAT', 'VALE TIDE', 'TONE WAVE', 'LANE FUSE', 'SEAL BOND', 'KEEN SAND',
  'DISK OATH', 'PINT SOAP', 'BALD WIND', 'VANE CORK', 'DIVE MIST', 'FOAM BILL', 'MILL BENT', 'REST FUEL', 'BOIL SWAM',
  'SEND LEAK', 'MALT POSE', 'CAMP WASH', 'BELT KING', 'WORK LEAD', 'LAME MOLD', 'CORE FLOW', 'SALT GAVE', 'BEAT BULB',
  'POLE LIME', 'HAIL GOLD', 'MILD SAND', 'WADE DISK', 'SWAN BOND', 'CONE MAKE', 'TIDE LOVE', 'MIST TALL', 'LOAN CLAY',
  'DOZE MILL', 'PURE ROOT', 'SLAM WIND', 'WAVE CAST', 'MALT LESS', 'LEND GATE', 'CELL LINE', 'BOLT FUND', 'COOL FILM',
  'MAID FLOW', 'WASH CAFE', 'WING MOLD', 'CORN GOAD', 'CASE BULB', 'SAME PIPE', 'NINE BURN', 'MINE POEM', 'MALE SAND',
  'FUEL SHED', 'DIME BOND', 'IONS NEXT', 'SAKE MILL', 'PULP SEAL', 'COLD LIMP', 'PART MIST', 'GAME CUBE', 'TIDY TANK',
  'FALL DOSE', 'CELL BAKE', 'BEAT FILM', 'LEAF CONE', 'RUDE RATE', 'BOLT FOUL', 'WASH HIRE', 'SEEN FLOW', 'SAME CORK',
  'BURN ROVE', 'SOAP FIRM', 'CORE MULE', 'POEM PURE', 'SALE FUSE', 'BOND SWAM', 'LACK FUME', 'PIER WIRE', 'FUEL SANG',
  'WINE WORK', 'MIST LONE', 'HOLD SEAL', 'COLD LEAP', 'BAKE MILL', 'GLOW HEAT', 'SLAB SILK', 'DOVE NODE', 'MILD GATE',
  'BARE FOAM', 'FIST RATE', 'TANK TIME', 'MAID MINE', 'WHIP BOLT', 'SAND PAIN', 'SOAP BEAK', 'LOOK PACE', 'CLIP CORE',
  'BAND LOAD', 'TALK FUSE', 'ROTE FUEL', 'WIRE FORK', 'PILL BASE', 'WORN RAYS', 'BEST PURE', 'BURN COLD', 'SAID MOLE',
  'ELSE MILL', 'TUBE ZONE', 'WORK GOWN', 'MOLD FATE', 'TORN FILM', 'WAVE NODE', 'COST LEAD', 'TANK COAL', 'WAGE CAST',
  'HOPE MIST', 'BELT VALE', 'CUBE BANK', 'TALL LIME', 'FACT DOSE', 'WEST SOAP', 'SANG WIND', 'PACE BOLD', 'PORK LOAD',
  'BASE GOAD', 'COLD PILL', 'SAID MELT', 'CLAW MOLE', 'HAIR BOIL', 'WORK CANE', 'RUST DEBT', 'TENT RAYS', 'COIL SORE',
  'WAVE HEAD', 'HAUL NODE', 'MOST COAL', 'MIST FALL', 'GATE YARD', 'HEAL SOOT', 'BOOT SEAL', 'GOWN TIDE', 'DOOR BULB',
  'FADE LIME', 'PASS WIND', 'WISE PACE', 'FOLK CUBE', 'REAR GOLD', 'PAIN MELT', 'BULK FLAT', 'WIPE PORE', 'RICH WIRE',
  'RUST POET', 'PILL DUST', 'WALL MINE', 'CONE HEAD', 'SAIL CLAY', 'SLIM SOAP', 'READ COAL', 'PINK WAVE', 'FACE COLD',
  'DONE MIST', 'SOFT NODE', 'FOUL PURE', 'PIPE TIME', 'BELT TALE', 'CORK WISE', 'FAKE BULB', 'CUBE DARK', 'TURN GOLD',
  'POUR BULK', 'RANG WIND', 'MOLD LOAF', 'GALE WASH', 'SHUT SODA', 'MILK PACE', 'SUNG MALT', 'FILM TOWN', 'CAVE PORE',
  'PART TANK', 'WINK DOSE', 'LIME COST', 'LOAD TALL', 'RUST CARD', 'COAL DEBT', 'PURE NOSE', 'BOND VOTE', 'RAGE CORK',
  'PAIR MOLE', 'MERE SOOT', 'CELL ROPE', 'ITEM BELT', 'CASE MASS', 'WIND SAGE', 'GOLD NONE', 'RAIN MELT', 'PACE SOLO',
  'SLID MILL', 'NEST FILM', 'WARD CORN', 'TEST MASK', 'SOFT DOSE', 'NINE RAYS', 'FLOW SWAP', 'CAST LOAD', 'TOOK GATE',
  'HERE HEAT', 'BAIT VENT', 'TILL PUMP', 'CORK BIKE', 'BEAD SOOT', 'JAIL SOAP', 'HERO WASH', 'DUCK RUST', 'HERD WIND',
  'WOKE SALT', 'DISH CONE', 'SAFE MOLD', 'MILL BASH', 'COOL FACE', 'CORN DOWN', 'FILM GALE', 'SAND SOLO', 'BOND LAMP',
  'MOTH RAYS', 'DEEP FLOW', 'CALF LOAD', 'PORE WAKE', 'LEND LIME', 'WALK SEAL', 'BACK VENT', 'MIND TANK', 'PUMP LAND',
  'GEAR MOLE', 'BEAD TEST', 'BULK MELT', 'RAMP WAVE', 'WIND HAUL', 'GIVE CONE', 'BOIL SCAR', 'COIL FLED', 'SANG SALT',
  'PEEL FILM', 'MILE CORN', 'GAME GOLD', 'BORE SAND', 'CAFE DUST', 'GAIN MINE', 'CORK ZONE', 'BIND NODE', 'LOAD CODE',
  'PORE SOIL', 'MILL RAKE', 'MYTH TANK', 'SLOW PURE', 'RODE WIRE', 'MELT WEAR', 'PIPE LATE', 'TAIL WIND', 'CONE MASS',
  'WINE PUMP', 'WORK DEAF', 'LIFE MIST', 'PAGE FILM', 'WALK BOIL', 'FOAM HELD', 'BORE RAYS', 'BAKE COIL', 'WAKE COAL',
  'CANE LIME', 'TUBE CARP', 'LAID MALT', 'HILL LOAD', 'PORE MUST', 'STOP BOLT', 'JAIL NODE', 'CARD PURE', 'FLED MELT',
  'PIPE WORM', 'SILK LOSE', 'TENT MASS', 'BURY CONE', 'SLIP CELL', 'FARM WORK', 'FILM MATE', 'BALD LENS', 'LOAF WIRE',
  'FUSE TAPE', 'MOLE EARN', 'SEAL RIOT', 'FOOT COAL', 'FIRM FUEL', 'PINE RAYS', 'DENY MALT', 'FLAT VENT', 'PUMP CART',
  'JAIL LIME', 'RENT DUST', 'BURN HIRE', 'MEAT FLOW', 'HOOD NODE', 'SAND HERE', 'MOLD TURN', 'DEER BULB', 'HALL MELT',
  'WORK HOLE', 'LENS MAID', 'NEXT CELL', 'PAST CORE', 'DATE FOAM', 'BAIL CUBE', 'SOAP FOUL', 'FAST MOLE', 'FUEL FAIR',
  'MASK TIDE', 'REAR BOND', 'FACE VENT', 'HIDE LEAK', 'WAGE CONE', 'DOLL PACE', 'WIRE BASH', 'PARK NODE', 'VINE MALT',
  'COIL CAKE', 'FLOW KEEP', 'CORK TIRE', 'MELT PAGE', 'ROSE LENS', 'SANK BELT', 'FIRM CELL', 'PUMP RACE', 'PURE NEXT',
  'ROAR BOLT', 'HALL COLD', 'DEAL BULK', 'HELD COAL', 'BALL TIDE', 'SLIP BOND', 'SWAP GOLD', 'FATE FUSE', 'BATH MOLE',
  'TONE TEST', 'CAST SING', 'BEND DOSE', 'VALE HEAT',
];

const FIRST_DAY = Date.parse('2026-12-26T00:00:00Z') / 86_400_000;

/** `path` starts with the first word. `hints` are words the game filled in. */
export type Ladder = { day: number; path: string[]; hints: number; shown: boolean; stats: Stats };
export type Words = { has(word: string): boolean };

export function ladderNumber(day: number): number {
  return day - FIRST_DAY + 1;
}

export function ladderFor(day: number): { from: string; to: string } {
  const [from, to] = LADDERS[((day - FIRST_DAY) % LADDERS.length + LADDERS.length) % LADDERS.length].split(' ');
  return { from, to };
}

export function oneLetterApart(a: string, b: string): boolean {
  return a.length === b.length && Array.from(a).filter((letter, i) => letter !== b[i]).length === 1;
}

const LETTERS = Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZ');

/** A shortest way from one word to another, with both ends, or null if there is none. */
export function shortestPath(from: string, to: string, words: Words): string[] | null {
  const before = new Map<string, string | null>([[from, null]]);
  const queue = [from];
  for (const word of queue) {
    for (let i = 0; i < word.length; i++) {
      const start = word.slice(0, i);
      const end = word.slice(i + 1);
      for (const letter of LETTERS) {
        const next = start + letter + end;
        if (before.has(next) || (next !== to && !words.has(next))) continue;
        before.set(next, word);
        if (next === to) {
          const path: string[] = [];
          for (let at: string | null = to; at; at = before.get(at) ?? null) path.unshift(at);
          return path;
        }
        queue.push(next);
      }
    }
  }
  return null;
}

export function openLadder(saved: Ladder | null, day: number): Ladder {
  return saved?.day === day ? saved : { day, path: [ladderFor(day).from], hints: 0, shown: false, stats: saved?.stats ?? NO_STATS };
}

export function ladderState(game: Pick<Ladder, 'day' | 'path' | 'shown'>): 'playing' | 'won' | 'shown' {
  if (game.shown) return 'shown';
  return game.path[game.path.length - 1] === ladderFor(game.day).to ? 'won' : 'playing';
}

/** Puts the next word on the ladder. A word that is already there takes the ladder back to it. */
export function climb(game: Ladder, word: string, hint = false): Ladder {
  if (ladderState(game) !== 'playing' || !oneLetterApart(game.path[game.path.length - 1], word)) return game;
  const at = game.path.indexOf(word);
  const next = { ...game, path: at >= 0 ? game.path.slice(0, at + 1) : [...game.path, word], hints: game.hints + (hint ? 1 : 0) };
  if (ladderState(next) !== 'won') return next;
  const { played, wins, streak, best, lastWin } = game.stats;
  const run = lastWin === game.day - 1 ? streak + 1 : 1;
  return { ...next, stats: { played: played + 1, wins: wins + 1, streak: run, best: Math.max(best, run), lastWin: game.day } };
}

/** Gives up for today. */
export function showAnswer(game: Ladder): Ladder {
  if (ladderState(game) !== 'playing') return game;
  return { ...game, shown: true, stats: { ...game.stats, played: game.stats.played + 1, streak: 0 } };
}

/** 6 for the shortest way, one less for each extra step or hint, down to 1. */
export function ladderPoints(steps: number, shortest: number, hints: number): number {
  return Math.max(1, 6 - Math.max(0, steps - shortest) - hints);
}

/** A row for each step, green where the letter is already right. It does not give the words away. */
export function ladderShareText(game: Ladder, shortest: number): string {
  const { from, to } = ladderFor(game.day);
  const steps = game.path.length - 1;
  const hints = game.hints ? `, ${game.hints} ${game.hints === 1 ? 'hint' : 'hints'}` : '';
  return [
    `Word Ladder ${ladderNumber(game.day)}: ${from} to ${to}`,
    ladderState(game) === 'won' ? `${steps} steps${hints} (best possible: ${shortest})` : 'Not solved',
    ...game.path.slice(1).map((word) => Array.from(word, (letter, i) => (letter === to[i] ? '🟩' : '⬜')).join('')),
  ].join('\n');
}
