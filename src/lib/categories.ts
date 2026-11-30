// Categories a player can be assigned when writing names for the bowl.
// Names of people and characters come first; other kinds of entries can be added later.
export const CATEGORIES = [
  'Movie stars',
  'Singers and bands',
  'Famous athletes',
  'Olympians',
  'Cartoon characters',
  'Animated movie characters',
  'Superheroes',
  'Villains',
  'TV show characters',
  'Sitcom characters',
  "Kids' TV characters",
  'Video game characters',
  'Book characters',
  'Fairy tale characters',
  'Holiday characters',
  'Mythological figures',
  'US presidents',
  'Historical figures',
  'Famous scientists and inventors',
  'Artists and painters',
  'Comedians',
  'Talk show hosts',
  'Reality TV stars',
  'Internet celebrities',
  'Famous chefs',
  'Royalty',
  'Famous duos',
  'Famous animals',
  'Puppets and muppets',
  'Toys and their characters',
  'People everyone here knows',
  'Anyone famous',
];

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// Different categories for each player, as long as there are enough to go around.
export function dealCategories(count: number): string[] {
  const dealt: string[] = [];
  while (dealt.length < count) dealt.push(...shuffle(CATEGORIES));
  return dealt.slice(0, count);
}

export function differentCategory(current: string | null): string {
  const options = CATEGORIES.filter((c) => c !== current);
  return options[Math.floor(Math.random() * options.length)];
}

export { shuffle };
