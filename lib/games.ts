/** Every game, each new every day: the website shows them at /play, the portal at /dashboard/games. Each has a page of its own. */
export const GAMES = [
  { id: 'chemword', name: 'ChemWord', text: 'Guess the chemical engineering word of the day in six tries.' },
  { id: 'ladder', name: 'Word Ladder', text: 'Turn one word into another by changing one letter at a time.' },
  { id: 'question', name: 'Question of the day', text: 'One chemical engineering question a day. Keep your run going.' },
] as const;

export type GameId = (typeof GAMES)[number]['id'];

export function gameById(id: string) {
  return GAMES.find((game) => game.id === id);
}
