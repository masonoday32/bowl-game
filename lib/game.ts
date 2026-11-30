import AsyncStorage from '@react-native-async-storage/async-storage';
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
};

export const DEFAULT_SETTINGS: Settings = {
  namesPerPlayer: 5,
  roundOrder: ['describe', 'one-word', 'acting'],
  secondsPerTurn: { describe: 60, 'one-word': 60, acting: 60 },
};

export type Game = {
  code: string;
  host_id: string;
  settings: Settings;
  status: 'lobby' | 'writing' | 'playing' | 'finished';
};

export type Player = {
  id: string;
  game_code: string;
  name: string;
  team: 1 | 2 | null;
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
  const shuffled = [...players].sort(() => Math.random() - 0.5);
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
