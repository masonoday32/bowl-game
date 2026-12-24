// Categories a player can be assigned when writing slips for the bowl, grouped so a
// game mode can pick which groups to deal from. Kept broad: a bowl full of only
// comedians lets you just say "comedian".

export type GameMode = 'everything' | 'people' | 'no-people' | 'custom';

export const GAME_MODES: Record<GameMode, { emoji: string; title: string; detail: string }> = {
  everything: { emoji: '🎉', title: 'Everything', detail: 'People, places, things, all mixed up' },
  people: { emoji: '🧑', title: 'People only', detail: 'Famous people, characters, and people you know' },
  'no-people': { emoji: '🌍', title: 'No people', detail: 'Places, things, foods, animals, and activities' },
  custom: { emoji: '✏️', title: 'Only mine', detail: 'Just the categories you write below' },
};

const PEOPLE = [
  'Anyone famous',
  'Fictional characters',
  'Cartoon characters',
  'Heroes and villains',
  'Historical figures',
  'People everyone here knows',
  'Movie characters',
  'TV characters',
  'Book characters',
  'Video game characters',
  'Singers and bands',
  'Famous athletes (any sport)',
  'Famous people from the past',
  'Famous people alive today',
  'Royalty, rulers, and leaders',
  'Famous duos and groups',
  'Fairy tale and legend characters',
  'Holiday characters',
];

const THINGS = [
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
];

const OPEN: Record<GameMode, string> = {
  everything: 'Anything at all',
  custom: 'Anything at all',
  people: 'Anyone at all',
  'no-people': 'Anything that isn’t a person',
};

// The categories that come with a mode (not counting the host's own).
export function builtInCategories(mode: GameMode = 'everything'): string[] {
  if (mode === 'custom') return [];
  if (mode === 'people') return [...PEOPLE, OPEN.people];
  if (mode === 'no-people') return [...THINGS, OPEN['no-people']];
  // Everything: mostly things, with the broadest people categories mixed in.
  return [...PEOPLE.slice(0, 6), ...THINGS, OPEN.everything];
}

// Tidies a category the host typed. Returns null if it's blank.
export function cleanCategory(text: string): string | null {
  const cleaned = text.trim().replace(/\s+/g, ' ');
  return cleaned ? cleaned.charAt(0).toUpperCase() + cleaned.slice(1) : null;
}

// Everything that can be dealt: the mode's categories plus the host's own, without repeats.
export function categoriesFor(mode: GameMode = 'everything', custom: string[] = []): string[] {
  const all = mode === 'custom' ? [...custom] : [...builtInCategories(mode), ...custom];
  const seen = new Set<string>();
  const unique = all.filter((c) => {
    const key = c.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return unique.length ? unique : [OPEN.everything];
}

export const openCategory = (mode: GameMode = 'everything') => OPEN[mode];

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// Different categories for each player, as long as there are enough to go around.
export function dealCategories(count: number, mode?: GameMode, custom?: string[]): string[] {
  let pool = shuffle(categoriesFor(mode, custom));
  if (pool.length < count) {
    // Not enough to go around (e.g. only a few of your own): top up from the rest, never repeating.
    const have = new Set(pool.map((c) => c.toLowerCase()));
    pool = [...pool, ...shuffle(builtInCategories('everything')).filter((c) => !have.has(c.toLowerCase()))];
  }
  const dealt = pool.slice(0, count);
  while (dealt.length < count) dealt.push(`${OPEN.everything} #${dealt.length + 1}`);
  return dealt;
}

export function differentCategory(current: string | null, mode?: GameMode, custom?: string[]): string {
  const pool = categoriesFor(mode, custom);
  const options = pool.length > 1 ? pool.filter((c) => c !== current) : pool;
  return options[Math.floor(Math.random() * options.length)];
}

export { shuffle };
