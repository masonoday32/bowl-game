import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useKeepAwake } from 'expo-keep-awake';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ROUND_LABELS, canSkip, isPretend } from '@/lib/game';
import {
  Entry,
  ROUND_RULES,
  Snapshot,
  Team,
  currentGiver,
  endTurn,
  fetchEntries,
  gotIt,
  nextRound,
  playAgain,
  putBack,
  skip,
  skipGiver,
  startTurn,
} from '@/lib/play';
import { anySoundOn, useSoundSettings, useSounds, vibrate } from '@/lib/sounds';
import { Bowl, BowlFillIntro, GuessReveal } from './Bowl';
import { Celebration, GameStats } from './GameOver';
import { PhaseProps, teamColor } from './Lobby';
import { Button, ErrorText, Screen, card, colors, confirmFirst, gradients, LeaveDoor } from './ui';

const teamGradient = (t: Team) => (t === 1 ? gradients.team1 : gradients.team2);
const teamName = (t: Team) => `Team ${t}`;

// Ticks every quarter second while `active`, for the countdown.
function useNow(active: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, [active]);
  return now;
}

export function Playing({ game, players, me, onLeave }: PhaseProps) {
  useKeepAwake(); // keep screens on during play
  const sounds = useSounds();
  const soundSettings = useSoundSettings();
  const soundsRef = useRef(sounds);
  useEffect(() => {
    soundsRef.current = sounds;
  });

  // This phone's own last change shows right away, before the live update comes back.
  const [local, setLocal] = useState<Snapshot | null>(null);
  const snapshot = useMemo<Snapshot | null>(
    () =>
      local && local.version > game.version ? local : game.state ? { state: game.state, version: game.version } : null,
    [local, game.state, game.version],
  );

  const [entries, setEntries] = useState<Entry[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [introDoneFor, setIntroDoneFor] = useState<number | null>(null);
  const [celebrated, setCelebrated] = useState(false);
  const endingTurn = useRef<string | null>(null);

  const state = snapshot?.state ?? null;
  const turn = state?.turn ?? null;
  const now = useNow(state?.phase === 'turn');

  useEffect(() => {
    fetchEntries(game.code).then(setEntries).catch(() => {});
  }, [game.code, state?.roundIndex]);

  const textOf = useMemo(() => {
    const map = new Map(entries.map((e) => [e.id, e.text]));
    return (id: string | null | undefined) => (id ? map.get(id) ?? '…' : '…');
  }, [entries]);

  const remainingMs = turn ? turn.endsAt - now : 0;
  const seconds = Math.max(0, Math.ceil(remainingMs / 1000));
  // The host gives clues for pretend players.
  const hostId = game.host_id;
  const isGiver =
    !!turn && (turn.giverId === me || (me === hostId && isPretend({ id: turn.giverId })));

  // ---- Sounds on every other phone ----
  // Played when the game itself changes (a word guessed, a turn ending), never from this
  // phone's clock, so the whole room hears them together. The clue-giver's phone plays its
  // own sounds right away, so it's skipped here.
  const heard = useRef<{ turnId: string | null; guessed: number; giverId: string | null } | null>(null);
  useEffect(() => {
    if (!state) return;
    const now = { turnId: turn?.id ?? null, guessed: turn?.guessed.length ?? 0, giverId: turn?.giverId ?? null };
    const before = heard.current;
    heard.current = now;
    if (!before) return; // just opened the game: nothing new to hear yet
    const wasMine = (giverId: string | null) =>
      !!giverId && (giverId === me || (me === game.host_id && isPretend({ id: giverId })));
    if (now.turnId && now.turnId === before.turnId && now.guessed > before.guessed && !wasMine(now.giverId)) {
      soundsRef.current.play('ding');
    }
    if (before.turnId && before.turnId !== now.turnId && !wasMine(before.giverId)) {
      // The turn ended. Time ran out → buzzer; the bowl emptied → the last word's ding.
      soundsRef.current.play(state.phase === 'roundOver' ? 'ding' : 'buzzer');
    }
  }, [state, turn, me, game.host_id]);

  // Time's up. The clue-giver's phone ends the turn; anyone else steps in if it's 3s overdue.
  useEffect(() => {
    if (!turn || !snapshot) return;
    const overdue = isGiver ? remainingMs <= 0 : remainingMs < -3000;
    if (!overdue || endingTurn.current === turn.id) return;
    endingTurn.current = turn.id;
    // The clue-giver's phone buzzes the moment its own timer hits zero (not if the
    // app was just reopened late). Everyone else buzzes when the turn actually ends, below.
    if (isGiver && remainingMs > -2000) {
      soundsRef.current.play('buzzer');
      vibrate(Haptics.NotificationFeedbackType.Warning);
    }
    endTurn(game.code, snapshot, turn.id, players).then((r) => r && setLocal(r)).catch(() => {
      endingTurn.current = null;
    });
  }, [turn, snapshot, isGiver, remainingMs, game.code, players]);

  const run = async (action: () => Promise<Snapshot | null | void>) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const result = await action();
      if (result) setLocal(result);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (!state || !snapshot) {
    return (
      <Screen>
        <Text style={styles.big}>Loading…</Text>
      </Screen>
    );
  }

  const isHost = game.host_id === me;

  // Host only: tap a guessed slip to take the point back and return it to the bowl.
  const askPutBack = (id: string, team: Team) =>
    confirmFirst(
      `Put “${textOf(id)}” back in the bowl?`,
      `${teamName(team)} loses that point. The timer keeps going.`,
      'Put it back',
      () => run(() => putBack(game.code, snapshot!, id)),
    );
  const guessedChips = (ids: string[], team: Team) => (
    <>
      <View style={styles.chips}>
        {ids.map((id) => (
          <Pressable key={id} disabled={!isHost || busy} onPress={() => askPutBack(id, team)}>
            <Text style={[styles.chip, { backgroundColor: teamColor(team) }]}>
              {textOf(id)}
              {isHost ? '  ↩' : ''}
            </Text>
          </Pressable>
        ))}
      </View>
      {isHost && <Text style={styles.undoHint}>Host: tap a word they didn’t really get to put it back.</Text>}
    </>
  );
  const myTeam = players.find((p) => p.id === me)?.team ?? null;
  const rounds = game.settings.roundOrder;
  const round = rounds[state.roundIndex];
  const giver = currentGiver(state, players);
  const skipping = canSkip(game.settings, round);

  const muteButton = (
    <Pressable onPress={() => router.push('/settings')} hitSlop={12} style={styles.mute}>
      <Text style={{ fontSize: 20 }}>{anySoundOn(soundSettings) ? '🔊' : '🔇'}</Text>
    </Pressable>
  );

  const scoreboard = (
    <View style={styles.scoreRow}>
      {([1, 2] as Team[]).map((t) => (
        <View
          key={t}
          style={[
            styles.scoreBox,
            { backgroundColor: teamColor(t), borderBottomColor: t === 1 ? colors.team1Dark : colors.team2Dark },
            state.team !== t && state.phase === 'ready' && game.status !== 'finished' && { opacity: 0.5 },
          ]}
        >
          <Text style={styles.scoreTeam}>{teamName(t).toUpperCase()}</Text>
          <Text style={styles.scoreValue}>{state.scores[t]}</Text>
        </View>
      ))}
    </View>
  );

  const header = (
    <View style={{ gap: 4 }}>
      <View style={styles.headerRow}>
        <Text style={styles.pill}>
          ROUND {state.roundIndex + 1}/{rounds.length} · 🥣 {state.bowl.length} LEFT
        </Text>
        {muteButton}
      </View>
      <Text style={styles.roundName}>{ROUND_LABELS[round]}</Text>
      <Text style={styles.rule}>
        {ROUND_RULES[round]}
        {skipping ? '' : ' No skipping!'}
      </Text>
    </View>
  );

  // ---- Game over ----
  if (game.status === 'finished') {
    const [s1, s2] = [state.scores[1], state.scores[2]];
    const winner: Team | null = s1 === s2 ? null : s1 > s2 ? 1 : 2;
    return (
      <Screen gradient={winner ? teamGradient(winner) : gradients.win}>
        <ScrollView contentContainerStyle={{ gap: 16, paddingBottom: 40 }}>
          <View style={styles.headerRow}>
            <View />
            {muteButton}
          </View>
          <Text style={{ fontSize: 80, textAlign: 'center' }}>{winner ? '🏆' : '🤝'}</Text>
          <Text style={[styles.huge, winner && { color: winner === 1 ? colors.team1Dark : colors.team2Dark }]}>
            {winner ? `${teamName(winner)} wins!` : "It's a tie!"}
          </Text>
          {scoreboard}
          <GameStats state={state} players={players} rounds={rounds} />
          <ErrorText message={error} />
          {isHost && <Button title="Play again (same teams)" onPress={() => run(() => playAgain(game.code))} disabled={busy} />}
          <LeaveDoor onLeave={onLeave} />
        </ScrollView>
        {!celebrated && <Celebration winner={winner} onDone={() => setCelebrated(true)} />}
      </Screen>
    );
  }

  // ---- Between rounds ----
  if (state.phase === 'roundOver') {
    const last = state.roundIndex + 1 >= rounds.length;
    const next = rounds[state.roundIndex + 1];
    return (
      <Screen gradient={gradients.win}>
        <ScrollView contentContainerStyle={{ gap: 16, paddingBottom: 40 }}>
          <View style={styles.headerRow}>
            <View />
            {muteButton}
          </View>
          <View style={{ alignItems: 'center' }}>
            <Bowl count={0} width={170} />
          </View>
          <Text style={styles.huge}>The bowl is empty! 🎉</Text>
          <Text style={[styles.rule, { textAlign: 'center' }]}>
            Round {state.roundIndex + 1} ({ROUND_LABELS[round]}) is done.
          </Text>
          {scoreboard}
          {isHost && state.lastTurn && state.lastTurn.guessed.length > 0 && (
            <View style={card}>
              <Text style={styles.small}>LAST TURN · {state.lastTurn.giverName.toUpperCase()}</Text>
              {guessedChips(state.lastTurn.guessed, state.lastTurn.team)}
            </View>
          )}
          {!last && (
            <View style={card}>
              <Text style={styles.small}>NEXT UP · ROUND {state.roundIndex + 2}</Text>
              <Text style={styles.roundName}>{ROUND_LABELS[next]}</Text>
              <Text style={styles.rule}>{ROUND_RULES[next]}</Text>
              <Text style={styles.rule}>
                All the words go back in the bowl.{canSkip(game.settings, next) ? '' : ' No skipping this round.'}
              </Text>
              {state.carryMs && giver && (
                <Text style={[styles.rule, { color: colors.text, fontWeight: '800' }]}>
                  {giver.name} keeps going with {Math.ceil(state.carryMs / 1000)}s left over.
                </Text>
              )}
            </View>
          )}
          <ErrorText message={error} />
          {isHost ? (
            <Button
              title={last ? 'See who won 🏆' : `Start round ${state.roundIndex + 2}`}
              onPress={() => run(() => nextRound(game.code, snapshot, rounds.length))}
              disabled={busy}
              big
            />
          ) : (
            <Text style={styles.hint}>Waiting for the host…</Text>
          )}
        </ScrollView>
      </Screen>
    );
  }

  // ---- A turn is running ----
  if (state.phase === 'turn' && turn) {
    const turnGiver = players.find((p) => p.id === turn.giverId);
    const urgent = seconds <= 5;
    const lastGuessed = turn.guessed[turn.guessed.length - 1];
    const revealKey = `${turn.id}:${turn.guessed.length}`;
    return (
      <Screen gradient={teamGradient(state.team)}>
        {header}
        <View style={styles.turnRow}>
          <View style={[styles.timerRing, urgent && styles.timerRingUrgent]}>
            <Text style={[styles.timer, urgent && { color: colors.white }]}>{seconds}</Text>
          </View>
          <View style={{ alignItems: 'center' }}>
            <Bowl count={state.bowl.length} width={150} popKey={revealKey} />
            <Text style={styles.bowlCount}>{state.bowl.length} left</Text>
          </View>
        </View>

        {lastGuessed ? (
          <View style={{ gap: 6 }}>
            <GuessReveal text={textOf(lastGuessed)} popKey={revealKey} />
            {isHost && isGiver && (
              <Pressable onPress={() => askPutBack(lastGuessed, state.team)} disabled={busy} hitSlop={8}>
                <Text style={styles.undoLink}>↩ Oops, put that one back</Text>
              </Pressable>
            )}
          </View>
        ) : (
          <Text style={[styles.hint, { color: teamColor(state.team) }]}>
            {teamName(state.team)} · first word coming up!
          </Text>
        )}

        {isGiver ? (
          <View style={{ flex: 1, gap: 12, justifyContent: 'flex-end', paddingBottom: 20 }}>
            <View style={[styles.nameCard, { borderColor: teamColor(state.team) }]}>
              <Text style={styles.nameText} adjustsFontSizeToFit numberOfLines={3}>
                {textOf(turn.current)}
              </Text>
            </View>
            <ErrorText message={error} />
            <Button
              title="Got it ✓"
              variant="good"
              big
              disabled={busy || remainingMs <= 0}
              onPress={() =>
                run(async () => {
                  sounds.play('ding');
                  vibrate(Haptics.NotificationFeedbackType.Success);
                  return gotIt(game.code, snapshot, turn.id, players);
                })
              }
            />
            {skipping ? (
              <Button
                title={state.bowl.length < 2 ? 'Last word in the bowl' : 'Skip'}
                variant="secondary"
                disabled={busy || state.bowl.length < 2 || remainingMs <= 0}
                onPress={() =>
                  run(() => skip(game.code, snapshot, turn.id))
                }
              />
            ) : (
              <Text style={styles.hint}>No skipping this round</Text>
            )}
          </View>
        ) : (
          <ScrollView contentContainerStyle={{ gap: 12, paddingBottom: 24 }}>
            <View style={card}>
              <Text style={[styles.roundName, { color: teamColor(state.team) }]}>
                {turnGiver?.name ?? 'Someone'} is giving clues
              </Text>
              <Text style={styles.rule}>
                {myTeam === state.team ? '📣 Shout out your guesses!' : '👀 Keep them honest!'}
              </Text>
            </View>
            {turn.guessed.length > 0 && (
              <View style={card}>
                <Text style={styles.small}>
                  {teamName(state.team).toUpperCase()} GOT {turn.guessed.length} THIS TURN
                </Text>
                {guessedChips(turn.guessed, state.team)}
              </View>
            )}
          </ScrollView>
        )}
      </Screen>
    );
  }

  // ---- Waiting for the next clue-giver to start ----
  const playingFor = isHost && isPretend(giver) ? giver : null;
  const myTurn = giver?.id === me || !!playingFor;
  const turnSeconds = state.carryMs ? Math.ceil(state.carryMs / 1000) : game.settings.secondsPerTurn[round];
  const showIntro = !state.lastTurn && introDoneFor !== state.roundIndex;
  const upNextColors = state.team === 1 ? [colors.team1, colors.team1Dark] : [colors.team2, colors.team2Dark];
  return (
    <Screen>
      <ScrollView contentContainerStyle={{ gap: 16, paddingBottom: 40 }}>
        {header}
        {scoreboard}

        {state.lastTurn && (
          <View style={[card, { borderLeftWidth: 6, borderLeftColor: teamColor(state.lastTurn.team) }]}>
            <Text style={[styles.small, { color: teamColor(state.lastTurn.team) }]}>
              LAST TURN · {state.lastTurn.giverName.toUpperCase()} · +{state.lastTurn.guessed.length}
            </Text>
            {state.lastTurn.guessed.length > 0 && guessedChips(state.lastTurn.guessed, state.lastTurn.team)}
          </View>
        )}

        <View style={[styles.upNext, { backgroundColor: upNextColors[0], borderBottomColor: upNextColors[1] }]}>
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={styles.upNextSmall}>UP NEXT · {teamName(state.team).toUpperCase()}</Text>
            <Text style={styles.upNextName}>{playingFor ? `You're up for ${playingFor.name}!` : myTurn ? "You're up!" : giver?.name ?? 'Nobody on this team'}</Text>
            <Text style={styles.upNextText}>
              {myTurn
                ? playingFor
                  ? `Give the clues for ${playingFor.name}. You get ${turnSeconds} seconds.`
                  : `Your team guesses. You get ${turnSeconds} seconds.`
                : myTeam === state.team
                  ? "You're guessing. Get ready!"
                  : `${teamName(state.team)} is up. Watch closely!`}
            </Text>
          </View>
          <View style={{ alignItems: 'center' }}>
            <Bowl count={state.bowl.length} width={110} />
          </View>
        </View>

        <ErrorText message={error} />
        {myTurn && (
          <Button
            title={busy ? 'Starting…' : `Start turn (${turnSeconds}s)`}
            onPress={() => run(() => startTurn(game.code, snapshot, giver!.id, players, game.settings.secondsPerTurn[round]))}
            disabled={busy}
            big
          />
        )}
        {isHost && !myTurn && giver && (
          <Button
            title={`${giver.name} isn't here, skip them`}
            onPress={() => run(() => skipGiver(game.code, snapshot))}
            variant="secondary"
            disabled={busy}
          />
        )}
        <LeaveDoor onLeave={onLeave} />
      </ScrollView>
      {showIntro && (
        <BowlFillIntro
          key={state.roundIndex}
          total={state.bowl.length}
          title={state.roundIndex === 0 ? 'Into the bowl!' : `Round ${state.roundIndex + 1}: back in the bowl!`}
          onDone={() => setIntroDoneFor(state.roundIndex)}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  mute: {
    backgroundColor: colors.white,
    borderRadius: 20,
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.shadow,
    shadowOpacity: 0.15,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  pill: {
    color: colors.ink,
    backgroundColor: colors.accent,
    fontWeight: '900',
    fontSize: 12,
    letterSpacing: 1,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    overflow: 'hidden',
  },
  small: { color: colors.muted, fontWeight: '900', letterSpacing: 1.5, fontSize: 13 },
  big: { color: colors.text, fontSize: 32, fontWeight: '900', textAlign: 'center' },
  huge: { color: colors.text, fontSize: 40, fontWeight: '900', textAlign: 'center' },
  roundName: { color: colors.text, fontSize: 28, fontWeight: '900' },
  rule: { color: colors.muted, fontSize: 16, lineHeight: 22, fontWeight: '700' },
  hint: { color: colors.muted, textAlign: 'center', fontSize: 16, fontWeight: '800' },
  scoreRow: { flexDirection: 'row', gap: 12 },
  scoreBox: { flex: 1, borderRadius: 20, padding: 12, alignItems: 'center', borderBottomWidth: 5 },
  scoreTeam: { color: colors.white, fontWeight: '900', fontSize: 13, letterSpacing: 1 },
  scoreValue: { color: colors.white, fontSize: 44, fontWeight: '900' },
  turnRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', marginTop: 4 },
  timerRing: {
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 8,
    borderColor: colors.accent,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timerRingUrgent: { borderColor: colors.white, backgroundColor: colors.danger },
  timer: { color: colors.text, fontSize: 56, fontWeight: '900', fontVariant: ['tabular-nums'] },
  bowlCount: { color: colors.purple, fontSize: 15, fontWeight: '900', marginTop: -6 },
  nameCard: {
    backgroundColor: colors.white,
    borderRadius: 24,
    borderWidth: 4,
    minHeight: 160,
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.shadow,
    shadowOpacity: 0.18,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  nameText: { color: colors.ink, fontSize: 42, fontWeight: '900', textAlign: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  undoHint: { color: colors.muted, fontSize: 13, fontWeight: '700', marginTop: 6 },
  undoLink: { color: colors.muted, fontSize: 14, fontWeight: '800', textAlign: 'center' },
  chip: {
    color: colors.white,
    fontWeight: '800',
    fontSize: 15,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    overflow: 'hidden',
  },
  upNext: { flexDirection: 'row', alignItems: 'center', borderRadius: 24, padding: 18, borderBottomWidth: 6, gap: 8 },
  upNextSmall: { color: colors.white, fontWeight: '900', letterSpacing: 1.5, fontSize: 13 },
  upNextName: { color: colors.white, fontSize: 34, fontWeight: '900' },
  upNextText: { color: colors.white, fontSize: 16, fontWeight: '700' },
});
