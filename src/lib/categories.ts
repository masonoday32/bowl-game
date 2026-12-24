// Categories a player can be assigned when writing slips for the bowl.
// Deliberately broad and mixed (people, places, things, activities), so the category itself
// is never much of a hint: a bowl full of only comedians lets you just say "comedian".
export const CATEGORIES = [
  // People and characters (kept broad on purpose)
  'Anyone famous',
  'Fictional characters',
  'Cartoon characters',
  'Heroes and villains',
  'Historical figures',
  'People everyone here knows',
  // Places
  'Cities',
  'Countries',
  'Famous landmarks',
  'Vacation spots',
  'Places around town',
  'Rooms and places in a house',
  // Food and drink
  'Foods',
  'Desserts and snacks',
  'Drinks',
  'Things in a grocery store',
  // Things
  'Things in a kitchen',
  'Things in a bedroom',
  'Things at the beach',
  'Things you take camping',
  'Things in a classroom',
  'Things that are round',
  'Things that are red',
  'Things that fly',
  'Things with wheels',
  'Things that are sticky',
  'Things you plug in',
  'Tools',
  'Clothing and accessories',
  'Toys',
  'Musical instruments',
  'Inventions',
  // Nature
  'Animals',
  'Sea creatures',
  'Bugs and creepy crawlies',
  'Weather and nature',
  // Entertainment
  'Movies',
  'TV shows',
  'Songs',
  'Books and stories',
  'Board and card games',
  'Video games',
  'Brands',
  'Apps and websites',
  'Fairy tales and nursery rhymes',
  'Famous sayings and phrases',
  // Doing things
  'Sports',
  'Hobbies',
  'Jobs',
  'Dance moves',
  'Things you do every morning',
  'Chores',
  'Things you do on vacation',
  // Occasions
  'Holidays',
  'Things at a birthday party',
  'Things at a wedding',
  'Anything at all',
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
