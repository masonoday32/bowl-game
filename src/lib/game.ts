import AsyncStorage from '@react-native-async-storage/async-storage';
import { GameMode, dealCategories, differentCategory, shuffle } from './categories';
import { cleanName, isExactDuplicate, isSimilar } from './names';
import type { PlayState } from './play';
import { supabase } from './supabase';

export type RoundType = 'describe' | 'one-word' | 'acting';

export const ROUND_LABELS: Record<RoundType, string> = {
  describe: 'Describe',
  'one-word': 'One Word',
  acting: 'Acting',
};

export type Settings = {
  namesPerPlayer: number;
  roundOrder: RoundType[];
  secondsPerTurn: Record<RoundType, number>;
  mode?: GameMode; // missing in older games: everything
  customCategories?: string[]; // the host's own categories
  skipAllowed?: Record<RoundType, boolean>; // missing in games made before this setting existed: skipping allowed
};

export const canSkip = (settings: Settings, round: RoundType) => settings.skipAllowed?.[round] ?? true;

export const DEFAULT_SETTINGS: Settings = {
  namesPerPlayer: 5,
  roundOrder: ['describe', 'one-word', 'acting'],
  secondsPerTurn: { describe: 60, 'one-word': 60, acting: 60 },
  skipAllowed: { describe: true, 'one-word': true, acting: true },
  mode: 'everything',
};

export type Game = {
  code: string;
  host_id: string;
  settings: Settings;
  status: 'lobby' | 'writing' | 'playing' | 'finished';
  state: PlayState | null;
  version: number;
};

export type Player = {
  id: string;
  game_code: string;
  name: string;
  team: 1 | 2 | null;
  category: string | null;
  submitted: boolean;
};

// A stable id per phone, so a player who closes the app can rejoin as themselves.
export async function getDeviceId(): Promise<string> {
  const existing = await AsyncStorage.getItem('deviceId');
  if (existing) return existing;
  const id = Math.random().toString(36).slice(2) + Date.now().toString(36);
  await AsyncStorage.setItem('deviceId', id);
  return id;
}

// No I or O, so codes can't be confused with 1 or 0.
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
function randomCode() {
  return Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');
}

export async function createGame(hostName: string, settings: Settings): Promise<string> {
  const hostId = await getDeviceId();
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = randomCode();
    const { error } = await supabase.from('games').insert({ code, host_id: hostId, settings });
    if (!error) {
      await joinGame(code, hostName);
      return code;
    }
    if (error.code !== '23505') throw new Error(error.message); // 23505 = code already taken
  }
  throw new Error('Could not create a game. Try again.');
}

export async function joinGame(rawCode: string, name: string): Promise<string> {
  const code = rawCode.trim().toUpperCase();
  const { data: game, error } = await supabase.from('games').select('code,status').eq('code', code).maybeSingle();
  if (error) throw new Error(error.message);
  if (!game) throw new Error(`No game found with code ${code}.`);

  const id = await getDeviceId();
  if (game.status !== 'lobby') {
    // Once the game has started, only people already in it can come back.
    const { data: existing } = await supabase.from('players').select('id').eq('id', id).eq('game_code', code).maybeSingle();
    if (!existing) throw new Error('That game has already started.');
    return code;
  }
  const { error: joinError } = await supabase
    .from('players')
    .upsert({ id, game_code: code, name: name.trim() }, { onConflict: 'id' });
  if (joinError) throw new Error(joinError.message);
  return code;
}

export async function leaveGame() {
  const id = await getDeviceId();
  await supabase.from('players').delete().eq('id', id);
}

export async function setTeam(playerId: string, team: 1 | 2 | null) {
  const { error } = await supabase.from('players').update({ team }).eq('id', playerId);
  if (error) throw new Error(error.message);
}

export async function shuffleTeams(players: Player[]) {
  const shuffled = shuffle(players);
  await Promise.all(shuffled.map((p, i) => setTeam(p.id, i % 2 === 0 ? 1 : 2)));
}

// Calls onChange with the latest game and players whenever anything changes.
export function watchGame(code: string, onChange: (game: Game | null, players: Player[]) => void) {
  let game: Game | null = null;
  let players: Player[] = [];

  const refresh = async () => {
    const [g, p] = await Promise.all([
      supabase.from('games').select('*').eq('code', code).maybeSingle(),
      supabase.from('players').select('*').eq('game_code', code).order('joined_at'),
    ]);
    game = (g.data as Game) ?? null;
    players = (p.data as Player[]) ?? [];
    onChange(game, players);
  };

  refresh();
  const channel = supabase
    .channel(`game-${code}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'games', filter: `code=eq.${code}` }, refresh)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'players', filter: `game_code=eq.${code}` }, refresh)
    // Supabase can't filter delete events, so listen to all player deletes to catch people leaving.
    .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'players' }, refresh)
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}

// Host: deal everyone a category and move the game to the name-writing phase.
export async function startWriting(code: string, players: Player[], settings: Settings) {
  const categories = dealCategories(players.length, settings.mode, settings.customCategories);
  await Promise.all(
    players.map((p, i) =>
      supabase.from('players').update({ category: categories[i], submitted: false }).eq('id', p.id),
    ),
  );
  const { error } = await supabase.from('games').update({ status: 'writing' }).eq('code', code);
  if (error) throw new Error(error.message);
}

export async function swapCategory(player: Player, settings: Settings) {
  const { error } = await supabase
    .from('players')
    .update({ category: differentCategory(player.category, settings.mode, settings.customCategories) })
    .eq('id', player.id);
  if (error) throw new Error(error.message);
}

// Thrown when a name looks like a misspelling of one already in the bowl.
// The player can still add it if they're sure it's someone different.
export class SimilarNamesError extends Error {
  constructor(public names: string[]) {
    super(
      `${names.map((n) => `"${n}"`).join(', ')} ${names.length === 1 ? 'looks' : 'look'} a lot like ` +
        `${names.length === 1 ? 'a name' : 'names'} already in the bowl. Pick someone else?`,
    );
  }
}

// Adds a player's names to the bowl. Throws if any are blank, already in it,
// or (unless allowSimilar) look like a misspelling of a name already in it.
export async function submitNames(code: string, playerId: string, names: string[], allowSimilar = false) {
  const cleaned = names.map(cleanName);
  if (cleaned.some((n) => !n)) throw new Error('Fill in every slip.');

  const { data: existing, error } = await supabase
    .from('entries')
    .select('text,player_id')
    .eq('game_code', code);
  if (error) throw new Error(error.message);
  const others = (existing ?? []).filter((e) => e.player_id !== playerId).map((e) => e.text as string);

  const exact: string[] = [];
  const similar: string[] = [];
  cleaned.forEach((name, i) => {
    const earlier = cleaned.slice(0, i);
    if (earlier.some((n) => isExactDuplicate(n, name))) throw new Error(`You wrote "${name}" twice.`);
    if (others.some((o) => isExactDuplicate(o, name))) exact.push(name);
    else if ([...others, ...earlier].some((o) => isSimilar(o, name))) similar.push(name);
  });

  if (exact.length) throw new Error(`Already in the bowl: ${exact.join(', ')}. Pick someone else.`);
  if (similar.length && !allowSimilar) throw new SimilarNamesError(similar);

  // Replace anything this player submitted before, in case they're resubmitting.
  await supabase.from('entries').delete().eq('game_code', code).eq('player_id', playerId);
  const { error: insertError } = await supabase
    .from('entries')
    .insert(cleaned.map((text) => ({ game_code: code, player_id: playerId, text })));
  if (insertError) throw new Error(insertError.message);

  const { error: doneError } = await supabase.from('players').update({ submitted: true }).eq('id', playerId);
  if (doneError) throw new Error(doneError.message);
}
