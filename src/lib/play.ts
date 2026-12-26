// Live play: rounds, turns, the bowl and scores.
// All of it lives in one `state` value on the game row. Each change bumps `version`,
// so if two phones tap at the same moment, the second one retries on fresh state.
import { shuffle } from './categories';
import type { Game, Player, RoundType } from './game';
import { supabase } from './supabase';

export type Team = 1 | 2;

export type Turn = {
  id: string;
  giverId: string;
  endsAt: number; // ms timestamp
  guessed: string[]; // entry ids guessed this turn
  current: string | null; // entry id on the clue-giver's screen
  skips?: number;
};

export type PlayState = {
  roundIndex: number;
  team: Team; // whose turn it is (or is next)
  giverIndex: Record<Team, number>; // each team's clue-giver rotation
  phase: 'ready' | 'turn' | 'roundOver';
  bowl: string[]; // entry ids not yet guessed this round
  scores: Record<Team, number>;
  roundScores: Record<Team, number>[];
  turn: Turn | null;
  carryMs: number | null; // time left when the bowl emptied; the same player keeps it next round
  lastTurn: { team: Team; giverName: string; guessed: string[] } | null;
  history?: TurnRecord[]; // every finished turn, for the end-of-game stats
  owners?: Record<string, string>; // entry id → who wrote it (one category per player)
};

export type TurnRecord = { giverId: string; team: Team; round: number; got: number; skips: number };

export type Snapshot = { state: PlayState; version: number };

export type Entry = { id: string; text: string; player_id: string };

export const ROUND_RULES: Record<RoundType, string> = {
  describe: 'Describe it using any words except the name itself.',
  'one-word': 'Give just ONE word as a clue.',
  acting: 'No words, no sounds. Act it out!',
};

export const otherTeam = (team: Team): Team => (team === 1 ? 2 : 1);

export function teamPlayers(players: Player[], team: Team) {
  return players.filter((p) => p.team === team); // already in join order
}

export function currentGiver(state: PlayState, players: Player[]): Player | undefined {
  const list = teamPlayers(players, state.team);
  if (!list.length) return undefined;
  return list[state.giverIndex[state.team] % list.length];
}

export async function fetchEntries(code: string): Promise<Entry[]> {
  const { data, error } = await supabase.from('entries').select('id,text,player_id').eq('game_code', code);
  if (error) throw new Error(error.message);
  return (data ?? []) as Entry[];
}

const randomId = () => Math.random().toString(36).slice(2, 10);

// ---- Bowl order ----
// The bowl is a queue: the slip on screen is always bowl[0]. Slips from the same
// player (same category) are spread out so they don't come up back to back.
const ownersOf = (entries: Entry[]) => Object.fromEntries(entries.map((e) => [e.id, e.player_id]));

export function spreadOut(ids: string[], owners: Record<string, string> = {}): string[] {
  const groups = new Map<string, string[]>();
  for (const id of shuffle(ids)) {
    const owner = owners[id] ?? id;
    groups.set(owner, [...(groups.get(owner) ?? []), id]);
  }
  const result: string[] = [];
  let last: string | null = null;
  while (groups.size) {
    // Take from the biggest pile that isn't the one we just used (ties at random).
    const options = shuffle([...groups.entries()]).sort((a, b) => b[1].length - a[1].length);
    const [owner, pile] = options.find(([o]) => o !== last) ?? options[0];
    result.push(pile.pop()!);
    if (!pile.length) groups.delete(owner);
    last = owner;
  }
  return result;
}

// Moves a slip to the back of the bowl, next to slips from other players if it can.
function toBack(bowl: string[], id: string, owners: Record<string, string> = {}): string[] {
  const rest = bowl.filter((b) => b !== id);
  const owner = owners[id];
  const clash = (i: number) => (i >= 0 && i < rest.length ? owners[rest[i]] === owner && !!owner : false);
  // Search from the very back toward the middle for a spot with no same-category neighbor.
  for (let i = rest.length; i >= Math.ceil(rest.length / 2); i--) {
    if (i === 0) break;
    if (!clash(i - 1) && !clash(i)) return [...rest.slice(0, i), id, ...rest.slice(i)];
  }
  return [...rest, id];
}
const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value));

type Change = { state: PlayState; status?: Game['status'] } | null;

// Applies `change` to the latest state. Tries `base` first (what this phone already has),
// and only reloads from the server if someone else changed the game in the meantime.
async function updateState(code: string, base: Snapshot | null, change: (s: PlayState) => Change): Promise<Snapshot | null> {
  let current = base;
  for (let attempt = 0; attempt < 5; attempt++) {
    if (!current) {
      const { data, error } = await supabase.from('games').select('state,version').eq('code', code).single();
      if (error) throw new Error(error.message);
      if (!data.state) return null;
      current = { state: data.state as PlayState, version: data.version as number };
    }
    const result = change(clone(current.state));
    if (!result) return null; // nothing to do (e.g. the turn already ended)

    const version = current.version + 1;
    const { data, error } = await supabase
      .from('games')
      .update({ state: result.state, version, ...(result.status ? { status: result.status } : {}) })
      .eq('code', code)
      .eq('version', current.version)
      .select('code');
    if (error) throw new Error(error.message);
    if (data && data.length) return { state: result.state, version };
    current = null; // someone else got there first: reload and try again
  }
  throw new Error('Lots of tapping at once. Try again.');
}

// Host: everyone has written their names; fill the bowl and start round 1.
export async function startPlaying(code: string, roundCount: number) {
  const entries = await fetchEntries(code);
  const state: PlayState = {
    roundIndex: 0,
    team: Math.random() < 0.5 ? 1 : 2,
    giverIndex: { 1: 0, 2: 0 },
    phase: 'ready',
    bowl: spreadOut(entries.map((e) => e.id), ownersOf(entries)),
    owners: ownersOf(entries),
    scores: { 1: 0, 2: 0 },
    roundScores: Array.from({ length: roundCount }, () => ({ 1: 0, 2: 0 })),
    turn: null,
    carryMs: null,
    lastTurn: null,
  };
  const { data: game } = await supabase.from('games').select('version').eq('code', code).single();
  const { error } = await supabase
    .from('games')
    .update({ status: 'playing', state, version: (game?.version ?? 0) + 1 })
    .eq('code', code);
  if (error) throw new Error(error.message);
}

export function startTurn(code: string, base: Snapshot, me: string, players: Player[], seconds: number) {
  return updateState(code, base, (s) => {
    if (s.phase !== 'ready' || currentGiver(s, players)?.id !== me || !s.bowl.length) return null;
    const ms = s.carryMs ?? seconds * 1000;
    s.turn = { id: randomId(), giverId: me, endsAt: Date.now() + ms, guessed: [], current: s.bowl[0] };
    s.carryMs = null;
    s.phase = 'turn';
    return { state: s };
  });
}

function finishTurn(s: PlayState, players: Player[]) {
  const giver = players.find((p) => p.id === s.turn?.giverId);
  s.lastTurn = { team: s.team, giverName: giver?.name ?? 'Someone', guessed: s.turn?.guessed ?? [] };
  if (s.turn) {
    s.history = [
      ...(s.history ?? []),
      { giverId: s.turn.giverId, team: s.team, round: s.roundIndex, got: s.turn.guessed.length, skips: s.turn.skips ?? 0 },
    ];
  }
  s.turn = null;
}

function passToOtherTeam(s: PlayState) {
  s.giverIndex[s.team] += 1;
  s.team = otherTeam(s.team);
}

export function gotIt(code: string, base: Snapshot, turnId: string, players: Player[]) {
  return updateState(code, base, (s) => {
    const turn = s.turn;
    if (s.phase !== 'turn' || turn?.id !== turnId || !turn.current) return null;
    const id = turn.current;
    s.bowl = s.bowl.filter((b) => b !== id);
    turn.guessed.push(id);
    s.scores[s.team] += 1;
    s.roundScores[s.roundIndex][s.team] += 1;

    if (s.bowl.length) {
      turn.current = s.bowl[0];
      return { state: s };
    }

    // Bowl is empty: round over. Leftover time carries into the next round for the same player.
    const left = turn.endsAt - Date.now();
    finishTurn(s, players);
    s.phase = 'roundOver';
    if (left > 3000) s.carryMs = left;
    else passToOtherTeam(s);
    return { state: s };
  });
}

export function skip(code: string, base: Snapshot, turnId: string) {
  return updateState(code, base, (s) => {
    const turn = s.turn;
    if (s.phase !== 'turn' || turn?.id !== turnId || s.bowl.length < 2) return null;
    if (turn.current) s.bowl = toBack(s.bowl, turn.current, s.owners);
    turn.current = s.bowl[0];
    turn.skips = (turn.skips ?? 0) + 1;
    return { state: s };
  });
}

// Time's up. Any phone may call this; only the first call for a turn does anything.
export function endTurn(code: string, base: Snapshot | null, turnId: string, players: Player[]) {
  return updateState(code, base, (s) => {
    if (s.phase !== 'turn' || s.turn?.id !== turnId) return null;
    // The slip left on screen goes to the back, so the next player starts on a different one.
    if (s.turn.current) s.bowl = toBack(s.bowl, s.turn.current, s.owners);
    finishTurn(s, players);
    passToOtherTeam(s);
    s.phase = 'ready';
    return { state: s };
  });
}

// Host: the clue-giver isn't around, so move on to the next player on that team.
export function skipGiver(code: string, base: Snapshot) {
  return updateState(code, base, (s) => {
    if (s.phase !== 'ready') return null;
    s.giverIndex[s.team] += 1;
    return { state: s };
  });
}

// Host: start the next round (all names go back in the bowl), or finish after the last one.
export async function nextRound(code: string, base: Snapshot, roundCount: number) {
  const entries = await fetchEntries(code);
  return updateState(code, base, (s) => {
    if (s.phase !== 'roundOver') return null;
    if (s.roundIndex + 1 >= roundCount) return { state: s, status: 'finished' };
    s.roundIndex += 1;
    s.owners = ownersOf(entries);
    s.bowl = spreadOut(entries.map((e) => e.id), s.owners);
    s.lastTurn = null;
    s.phase = 'ready';
    return { state: s };
  });
}

// Host: a slip was marked "Got it" by mistake. Takes the point away and puts it back in
// the bowl. Works during the turn (the timer keeps going) or afterwards.
export function putBack(code: string, base: Snapshot, entryId: string) {
  return updateState(code, base, (s) => {
    let team: Team;
    if (s.phase === 'turn' && s.turn?.guessed.includes(entryId)) {
      s.turn.guessed = s.turn.guessed.filter((g) => g !== entryId);
      team = s.team;
    } else if (s.phase !== 'turn' && s.lastTurn?.guessed.includes(entryId)) {
      s.lastTurn.guessed = s.lastTurn.guessed.filter((g) => g !== entryId);
      team = s.lastTurn.team;
      const record = s.history?.[s.history.length - 1];
      if (record) record.got = Math.max(0, record.got - 1);
    } else return null;
    s.scores[team] = Math.max(0, s.scores[team] - 1);
    const round = s.roundScores[s.roundIndex];
    if (round) round[team] = Math.max(0, round[team] - 1);
    s.bowl = s.bowl.length ? toBack(s.bowl, entryId, s.owners) : [entryId];
    // The bowl isn't empty after all, so the round carries on.
    if (s.phase === 'roundOver') s.phase = 'ready';
    return { state: s };
  });
}

// Host: play again with the same people and teams. Clears the bowl and goes back to the lobby.
export async function playAgain(code: string) {
  await supabase.from('entries').delete().eq('game_code', code);
  await supabase.from('players').update({ submitted: false, category: null }).eq('game_code', code);
  const { error } = await supabase.from('games').update({ status: 'lobby', state: null }).eq('code', code);
  if (error) throw new Error(error.message);
}
