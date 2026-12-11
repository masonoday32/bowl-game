import * as Haptics from 'expo-haptics';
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
import { PhaseProps, teamColor } from './Lobby';
import { Button, ErrorText, Screen, colors } from './ui';

const vibrate = (type: Haptics.NotificationFeedbackType) => Haptics.notificationAsync(type).catch(() => {});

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
  const isGiver = turn?.giverId === me;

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
  const teamName = (t: Team) => `Team ${t}`;

  const scoreboard = (
    <View style={styles.scoreRow}>
      {([1, 2] as Team[]).map((t) => (
        <View key={t} style={[styles.scoreBox, { borderColor: teamColor(t) }, state.team === t && styles.scoreBoxActive]}>
          <Text style={[styles.scoreTeam, { color: teamColor(t) }]}>{teamName(t)}</Text>
          <Text style={styles.scoreValue}>{state.scores[t]}</Text>
        </View>
      ))}
    </View>
  );

  const header = (
    <View style={{ gap: 4 }}>
      <Text style={styles.small}>
        ROUND {state.roundIndex + 1} OF {rounds.length} · 🥣 {state.bowl.length} LEFT
      </Text>
      <Text style={styles.roundName}>{ROUND_LABELS[round]}</Text>
      <Text style={styles.rule}>{ROUND_RULES[round]}</Text>
    </View>
  );

  // ---- Game over ----
  if (game.status === 'finished') {
    const [s1, s2] = [state.scores[1], state.scores[2]];
    const winner: Team | null = s1 === s2 ? null : s1 > s2 ? 1 : 2;
    return (
      <Screen>
        <ScrollView contentContainerStyle={{ gap: 16, paddingBottom: 40 }}>
          <Text style={{ fontSize: 72, textAlign: 'center', marginTop: 20 }}>{winner ? '🏆' : '🤝'}</Text>
          <Text style={[styles.big, { color: winner ? teamColor(winner) : colors.text }]}>
            {winner ? `${teamName(winner)} wins!` : "It's a tie!"}
          </Text>
          {scoreboard}
          {rounds.map((r, i) => (
            <Text key={r} style={styles.roundLine}>
              {ROUND_LABELS[r]}: {state.roundScores[i]?.[1] ?? 0} – {state.roundScores[i]?.[2] ?? 0}
            </Text>
          ))}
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
      <Screen>
        <ScrollView contentContainerStyle={{ gap: 16, paddingBottom: 40 }}>
          <Text style={styles.big}>The bowl is empty! 🎉</Text>
          <Text style={styles.rule}>Round {state.roundIndex + 1} ({ROUND_LABELS[round]}) is done.</Text>
          {scoreboard}
          {!last && (
            <View style={styles.card}>
              <Text style={styles.small}>NEXT UP · ROUND {state.roundIndex + 2}</Text>
              <Text style={styles.roundName}>{ROUND_LABELS[next]}</Text>
              <Text style={styles.rule}>{ROUND_RULES[next]}</Text>
              <Text style={styles.rule}>All the names go back in the bowl.</Text>
              {state.carryMs && giver && (
                <Text style={[styles.rule, { color: teamColor(state.team) }]}>
                  {giver.name} keeps going with {Math.ceil(state.carryMs / 1000)}s left over.
                </Text>
              )}
            </View>
          )}
          <ErrorText message={error} />
          {isHost ? (
            <Button
              title={last ? 'See who won' : `Start round ${state.roundIndex + 2}`}
              onPress={() => run(() => nextRound(game.code, snapshot, rounds.length))}
              disabled={busy}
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
    const seconds = Math.max(0, Math.ceil(remainingMs / 1000));
    const turnGiver = players.find((p) => p.id === turn.giverId);
    return (
      <Screen>
        {header}
        <Text style={[styles.timer, seconds <= 10 && { color: colors.danger }]}>{seconds}</Text>
        <Text style={[styles.hint, { color: teamColor(state.team) }]}>
          {teamName(state.team)} got {turn.guessed.length} so far
        </Text>

        {isGiver ? (
          <View style={{ flex: 1, gap: 14, justifyContent: 'flex-end', paddingBottom: 24 }}>
            <View style={styles.nameCard}>
              <Text style={styles.nameText} adjustsFontSizeToFit numberOfLines={3}>
                {textOf(turn.current)}
              </Text>
            </View>
            <ErrorText message={error} />
            <Pressable
              style={({ pressed }) => [styles.gotIt, (pressed || busy) && { opacity: 0.7 }]}
              disabled={busy || remainingMs <= 0}
              onPress={() =>
                run(async () => {
                  vibrate(Haptics.NotificationFeedbackType.Success);
                  return gotIt(game.code, snapshot, turn.id, players);
                })
              }
            >
              <Text style={styles.gotItText}>Got it ✓</Text>
            </Pressable>
            <Button
              title={state.bowl.length < 2 ? 'Last name in the bowl' : 'Skip'}
              variant="secondary"
              disabled={busy || state.bowl.length < 2 || remainingMs <= 0}
              onPress={() => run(() => skip(game.code, snapshot, turn.id))}
            />
          </View>
        ) : (
          <View style={styles.card}>
            <Text style={[styles.roundName, { color: teamColor(state.team) }]}>
              {turnGiver?.name ?? 'Someone'} is giving clues
            </Text>
            <Text style={styles.rule}>
              {myTeam === state.team ? 'Shout out your guesses!' : 'Keep them honest!'}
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
          <View style={styles.card}>
            <Text style={[styles.small, { color: teamColor(state.lastTurn.team) }]}>
              LAST TURN · {state.lastTurn.giverName.toUpperCase()} · {state.lastTurn.guessed.length} POINT
              {state.lastTurn.guessed.length === 1 ? '' : 'S'}
            </Text>
            {state.lastTurn.guessed.length > 0 && (
              <Text style={styles.rule}>{state.lastTurn.guessed.map(textOf).join(' · ')}</Text>
            )}
          </View>
        )}

        <View style={[styles.card, { borderColor: teamColor(state.team), borderWidth: 2 }]}>
          <Text style={styles.small}>UP NEXT · {teamName(state.team).toUpperCase()}</Text>
          <Text style={[styles.big, { color: teamColor(state.team) }]}>
            {myTurn ? "You're up!" : giver?.name ?? 'Nobody on this team'}
          </Text>
          <Text style={styles.rule}>
            {myTurn
              ? `Your team guesses. You get ${turnSeconds} seconds.`
              : myTeam === state.team
                ? `You're guessing. Get ready!`
                : `${teamName(state.team)} is up. Watch closely!`}
          </Text>
        </View>

        <ErrorText message={error} />
        {myTurn && (
          <Button
            title={busy ? 'Starting…' : `Start turn (${turnSeconds}s)`}
            onPress={() => run(() => startTurn(game.code, snapshot, me, players, game.settings.secondsPerTurn[round]))}
            disabled={busy}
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

const styles = StyleSheet.create({
  small: { color: colors.muted, fontWeight: '700', letterSpacing: 1.5, fontSize: 13 },
  big: { color: colors.text, fontSize: 32, fontWeight: '900', textAlign: 'center' },
  roundName: { color: colors.text, fontSize: 24, fontWeight: '800' },
  rule: { color: colors.muted, fontSize: 16, lineHeight: 22 },
  hint: { color: colors.muted, textAlign: 'center', fontSize: 16 },
  card: { backgroundColor: colors.card, borderRadius: 16, padding: 16, gap: 8, borderColor: 'transparent' },
  scoreRow: { flexDirection: 'row', gap: 12 },
  scoreBox: { flex: 1, backgroundColor: colors.card, borderRadius: 16, borderWidth: 2, padding: 12, alignItems: 'center', opacity: 0.7 },
  scoreBoxActive: { opacity: 1 },
  scoreTeam: { fontWeight: '800', fontSize: 15 },
  scoreValue: { color: colors.text, fontSize: 36, fontWeight: '900' },
  roundLine: { color: colors.muted, fontSize: 16, textAlign: 'center' },
  timer: { color: colors.accent, fontSize: 96, fontWeight: '900', textAlign: 'center', fontVariant: ['tabular-nums'] },
  nameCard: { backgroundColor: colors.text, borderRadius: 20, minHeight: 180, padding: 20, alignItems: 'center', justifyContent: 'center' },
  nameText: { color: colors.bg, fontSize: 40, fontWeight: '900', textAlign: 'center' },
  gotIt: { backgroundColor: '#3DDC97', borderRadius: 18, paddingVertical: 26, alignItems: 'center' },
  gotItText: { color: colors.bg, fontSize: 26, fontWeight: '900' },
});
