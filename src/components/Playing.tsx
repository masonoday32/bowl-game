import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useKeepAwake } from 'expo-keep-awake';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ROUND_LABELS } from '@/lib/game';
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
  skip,
  skipGiver,
  startTurn,
} from '@/lib/play';
import { anySoundOn, useSoundSettings, useSounds, vibrate } from '@/lib/sounds';
import { PhaseProps, teamColor } from './Lobby';
import { Button, ErrorText, Screen, colors, gradients } from './ui';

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
  const isGiver = turn?.giverId === me;

  // ---- Sounds ----
  // A new turn starts: "ready, go!" on every phone.
  const lastTurnId = useRef<string | null>(turn?.id ?? null);
  useEffect(() => {
    if (turn && turn.id !== lastTurnId.current) soundsRef.current.play('start');
    lastTurnId.current = turn?.id ?? null;
  }, [turn]);

  // Last 5 seconds tick on the clue-giver's phone; the buzzer sounds on every phone.
  const lastSecond = useRef<number | null>(null);
  const buzzedFor = useRef<string | null>(null);
  useEffect(() => {
    if (!turn) return;
    if (seconds !== lastSecond.current && seconds >= 1 && seconds <= 5 && isGiver) soundsRef.current.play('tick');
    lastSecond.current = seconds;
    if (seconds === 0 && buzzedFor.current !== turn.id) {
      buzzedFor.current = turn.id;
      soundsRef.current.play('buzzer');
    }
  }, [seconds, turn, isGiver]);

  // Fanfare when a round ends or the game is won.
  const lastStage = useRef(`${game.status}:${state?.phase}`);
  useEffect(() => {
    const stage = `${game.status}:${state?.phase}`;
    if (stage !== lastStage.current && (state?.phase === 'roundOver' || game.status === 'finished')) {
      soundsRef.current.play('fanfare');
    }
    lastStage.current = stage;
  }, [game.status, state?.phase]);

  // Time's up. The clue-giver's phone ends the turn; anyone else steps in if it's 3s overdue.
  useEffect(() => {
    if (!turn || !snapshot) return;
    const overdue = isGiver ? remainingMs <= 0 : remainingMs < -3000;
    if (!overdue || endingTurn.current === turn.id) return;
    endingTurn.current = turn.id;
    if (isGiver) vibrate(Haptics.NotificationFeedbackType.Warning);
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
  const myTeam = players.find((p) => p.id === me)?.team ?? null;
  const rounds = game.settings.roundOrder;
  const round = rounds[state.roundIndex];
  const giver = currentGiver(state, players);

  const muteButton = (
    <Pressable onPress={() => router.push('/settings')} hitSlop={12} style={styles.mute}>
      <Text style={{ fontSize: 22 }}>{anySoundOn(soundSettings) ? '🔊' : '🔇'}</Text>
    </Pressable>
  );

  const scoreboard = (
    <View style={styles.scoreRow}>
      {([1, 2] as Team[]).map((t) => (
        <View
          key={t}
          style={[
            styles.scoreBox,
            { backgroundColor: teamColor(t) },
            state.team !== t && state.phase === 'ready' && { opacity: 0.55 },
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
      <Text style={styles.rule}>{ROUND_RULES[round]}</Text>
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
          <Text style={{ fontSize: 96, textAlign: 'center' }}>{winner ? '🏆' : '🤝'}</Text>
          <Text style={styles.huge}>{winner ? `${teamName(winner)} wins!` : "It's a tie!"}</Text>
          {scoreboard}
          <View style={styles.card}>
            {rounds.map((r, i) => (
              <View key={r} style={styles.roundLine}>
                <Text style={styles.roundLineName}>{ROUND_LABELS[r]}</Text>
                <Text style={[styles.roundLineScore, { color: colors.team1 }]}>{state.roundScores[i]?.[1] ?? 0}</Text>
                <Text style={styles.roundLineName}>–</Text>
                <Text style={[styles.roundLineScore, { color: colors.team2 }]}>{state.roundScores[i]?.[2] ?? 0}</Text>
              </View>
            ))}
          </View>
          <ErrorText message={error} />
          {isHost && <Button title="Play again (same teams)" onPress={() => run(() => playAgain(game.code))} disabled={busy} />}
          <Button title="Leave game" onPress={onLeave} variant="secondary" />
        </ScrollView>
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
          <Text style={{ fontSize: 72, textAlign: 'center' }}>🎉</Text>
          <Text style={styles.huge}>The bowl is empty!</Text>
          <Text style={[styles.rule, { textAlign: 'center', color: colors.text }]}>
            Round {state.roundIndex + 1} ({ROUND_LABELS[round]}) is done.
          </Text>
          {scoreboard}
          {!last && (
            <View style={styles.card}>
              <Text style={styles.small}>NEXT UP · ROUND {state.roundIndex + 2}</Text>
              <Text style={styles.roundName}>{ROUND_LABELS[next]}</Text>
              <Text style={[styles.rule, { color: colors.text }]}>{ROUND_RULES[next]}</Text>
              <Text style={[styles.rule, { color: colors.text }]}>All the names go back in the bowl.</Text>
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
            <Text style={[styles.hint, { color: colors.text }]}>Waiting for the host…</Text>
          )}
        </ScrollView>
      </Screen>
    );
  }

  // ---- A turn is running ----
  if (state.phase === 'turn' && turn) {
    const turnGiver = players.find((p) => p.id === turn.giverId);
    const urgent = seconds <= 10;
    return (
      <Screen gradient={teamGradient(state.team)}>
        {header}
        <View style={[styles.timerRing, urgent && styles.timerRingUrgent]}>
          <Text style={[styles.timer, urgent && { color: colors.text }]}>{seconds}</Text>
        </View>
        <Text style={styles.turnScore}>
          {teamName(state.team)} · {turn.guessed.length} this turn
        </Text>

        {isGiver ? (
          <View style={{ flex: 1, gap: 14, justifyContent: 'flex-end', paddingBottom: 24 }}>
            <View style={styles.nameCard}>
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
            <Button
              title={state.bowl.length < 2 ? 'Last name in the bowl' : 'Skip'}
              variant="secondary"
              disabled={busy || state.bowl.length < 2 || remainingMs <= 0}
              onPress={() =>
                run(async () => {
                  sounds.play('skip');
                  return skip(game.code, snapshot, turn.id);
                })
              }
            />
          </View>
        ) : (
          <View style={styles.card}>
            <Text style={styles.roundName}>{turnGiver?.name ?? 'Someone'} is giving clues</Text>
            <Text style={[styles.rule, { color: colors.text }]}>
              {myTeam === state.team ? '📣 Shout out your guesses!' : '👀 Keep them honest!'}
            </Text>
          </View>
        )}
      </Screen>
    );
  }

  // ---- Waiting for the next clue-giver to start ----
  const myTurn = giver?.id === me;
  const turnSeconds = state.carryMs ? Math.ceil(state.carryMs / 1000) : game.settings.secondsPerTurn[round];
  return (
    <Screen>
      <ScrollView contentContainerStyle={{ gap: 16, paddingBottom: 40 }}>
        {header}
        {scoreboard}

        {state.lastTurn && (
          <View style={[styles.card, { borderLeftWidth: 6, borderLeftColor: teamColor(state.lastTurn.team) }]}>
            <Text style={[styles.small, { color: teamColor(state.lastTurn.team) }]}>
              LAST TURN · {state.lastTurn.giverName.toUpperCase()} · +{state.lastTurn.guessed.length}
            </Text>
            {state.lastTurn.guessed.length > 0 && (
              <Text style={[styles.rule, { color: colors.text }]}>{state.lastTurn.guessed.map(textOf).join(' · ')}</Text>
            )}
          </View>
        )}

        <View style={[styles.upNext, { backgroundColor: teamColor(state.team) }]}>
          <Text style={styles.upNextSmall}>UP NEXT · {teamName(state.team).toUpperCase()}</Text>
          <Text style={styles.upNextName}>{myTurn ? "You're up!" : giver?.name ?? 'Nobody on this team'}</Text>
          <Text style={styles.upNextText}>
            {myTurn
              ? `Your team guesses. You get ${turnSeconds} seconds.`
              : myTeam === state.team
                ? "You're guessing. Get ready!"
                : `${teamName(state.team)} is up. Watch closely!`}
          </Text>
        </View>

        <ErrorText message={error} />
        {myTurn && (
          <Button
            title={busy ? 'Starting…' : `Start turn (${turnSeconds}s)`}
            onPress={() => run(() => startTurn(game.code, snapshot, me, players, game.settings.secondsPerTurn[round]))}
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
        <Button title="Leave game" onPress={onLeave} variant="secondary" />
      </ScrollView>
    </Screen>
  );
}

const shadow = { textShadowColor: 'rgba(0,0,0,0.35)', textShadowOffset: { width: 0, height: 3 }, textShadowRadius: 6 };

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  mute: { backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 20, width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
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
  small: { color: colors.muted, fontWeight: '800', letterSpacing: 1.5, fontSize: 13 },
  big: { color: colors.text, fontSize: 32, fontWeight: '900', textAlign: 'center' },
  huge: { color: colors.text, fontSize: 44, fontWeight: '900', textAlign: 'center', ...shadow },
  roundName: { color: colors.text, fontSize: 28, fontWeight: '900', ...shadow },
  rule: { color: 'rgba(255,255,255,0.88)', fontSize: 16, lineHeight: 22, fontWeight: '600' },
  hint: { color: colors.muted, textAlign: 'center', fontSize: 16, fontWeight: '600' },
  card: { backgroundColor: 'rgba(0,0,0,0.25)', borderRadius: 20, padding: 16, gap: 8 },
  scoreRow: { flexDirection: 'row', gap: 12 },
  scoreBox: { flex: 1, borderRadius: 20, padding: 12, alignItems: 'center', borderBottomWidth: 5, borderBottomColor: 'rgba(0,0,0,0.25)' },
  scoreTeam: { color: colors.ink, fontWeight: '900', fontSize: 13, letterSpacing: 1 },
  scoreValue: { color: colors.ink, fontSize: 44, fontWeight: '900' },
  roundLine: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  roundLineName: { color: colors.text, fontSize: 17, fontWeight: '700', flex: 1 },
  roundLineScore: { fontSize: 22, fontWeight: '900', width: 36, textAlign: 'center' },
  timerRing: {
    alignSelf: 'center',
    width: 150,
    height: 150,
    borderRadius: 75,
    borderWidth: 8,
    borderColor: colors.accent,
    backgroundColor: 'rgba(0,0,0,0.25)',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  timerRingUrgent: { borderColor: colors.text, backgroundColor: colors.danger },
  timer: { color: colors.accent, fontSize: 72, fontWeight: '900', fontVariant: ['tabular-nums'] },
  turnScore: { color: colors.text, textAlign: 'center', fontSize: 18, fontWeight: '800' },
  nameCard: {
    backgroundColor: colors.text,
    borderRadius: 24,
    minHeight: 180,
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 8,
    borderBottomColor: 'rgba(0,0,0,0.2)',
  },
  nameText: { color: colors.ink, fontSize: 42, fontWeight: '900', textAlign: 'center' },
  upNext: { borderRadius: 24, padding: 20, gap: 6, borderBottomWidth: 6, borderBottomColor: 'rgba(0,0,0,0.25)' },
  upNextSmall: { color: colors.ink, fontWeight: '900', letterSpacing: 1.5, fontSize: 13 },
  upNextName: { color: colors.ink, fontSize: 38, fontWeight: '900' },
  upNextText: { color: colors.ink, fontSize: 16, fontWeight: '700' },
});
