// The end of the game: a confetti-and-trophy celebration, then the stats.
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { ROUND_LABELS, RoundType, Player } from '@/lib/game';
import { PlayState, Team } from '@/lib/play';
import { card, colors } from './ui';

const teamColor = (t: Team) => (t === 1 ? colors.team1 : colors.team2);
const teamDark = (t: Team) => (t === 1 ? colors.team1Dark : colors.team2Dark);

function seeded(i: number) {
  const x = Math.sin(i * 7919 + 104729) * 10000;
  return x - Math.floor(x);
}

// ---- Celebration ----
const PIECES = 60;

export function Celebration({ winner, onDone }: { winner: Team | null; onDone: () => void }) {
  const { width, height } = useWindowDimensions();
  const [fall] = useState(() => Array.from({ length: PIECES }, () => new Animated.Value(0)));
  const spin = useState(() => new Animated.Value(0))[0];
  const pop = useState(() => new Animated.Value(0))[0];
  const doneRef = useRef(onDone);
  useEffect(() => {
    doneRef.current = onDone;
  });

  useEffect(() => {
    Animated.spring(pop, { toValue: 1, friction: 4, tension: 60, useNativeDriver: true }).start();
    // The trophy spins around three times, slowing down to a stop.
    Animated.timing(spin, { toValue: 3, duration: 2600, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    fall.forEach((a, i) =>
      Animated.timing(a, {
        toValue: 1,
        duration: 2200 + seeded(i) * 1800,
        delay: seeded(i + 50) * 900,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }).start(),
    );
    const t = setTimeout(() => doneRef.current(), 5500);
    return () => {
      clearTimeout(t);
      fall.forEach((a) => a.stopAnimation());
      spin.stopAnimation();
    };
  }, [fall, spin, pop]);

  const palette = winner
    ? [teamColor(winner), teamDark(winner), colors.accent, '#FFFFFF', teamColor(winner)]
    : [colors.team1, colors.team2, colors.accent, colors.purple];

  return (
    <Pressable style={styles.overlay} onPress={onDone}>
      {fall.map((a, i) => {
        const x = seeded(i + 100) * width;
        const drift = (seeded(i + 200) - 0.5) * 120;
        const round = seeded(i + 300) > 0.6;
        return (
          <Animated.View
            key={i}
            pointerEvents="none"
            style={[
              styles.piece,
              round && styles.pieceRound,
              {
                left: x,
                backgroundColor: palette[i % palette.length],
                borderColor: 'rgba(30,42,74,0.12)',
                transform: [
                  { translateY: a.interpolate({ inputRange: [0, 1], outputRange: [-40, height + 40] }) },
                  { translateX: a.interpolate({ inputRange: [0, 1], outputRange: [0, drift] }) },
                  { rotate: a.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${(seeded(i + 400) - 0.5) * 1080}deg`] }) },
                ],
              },
            ]}
          />
        );
      })}

      <Animated.Text
        style={[
          styles.trophy,
          {
            transform: [
              { perspective: 800 },
              { scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.2, 1] }) },
              { rotateY: spin.interpolate({ inputRange: [0, 3], outputRange: ['0deg', '1080deg'] }) },
            ],
          },
        ]}
      >
        {winner ? '🏆' : '🤝'}
      </Animated.Text>
      <Animated.Text
        style={[
          styles.winner,
          { color: winner ? teamDark(winner) : colors.text, opacity: pop, transform: [{ scale: pop }] },
        ]}
      >
        {winner ? `Team ${winner} wins!` : "It's a tie!"}
      </Animated.Text>
      <Text style={styles.tap}>Tap to see the stats</Text>
    </Pressable>
  );
}

// ---- Stats ----
type Line = { player: Player; got: number; skips: number; turns: number };

function namesOf(lines: Line[]) {
  const names = lines.map((l) => l.player.name);
  return names.length <= 2 ? names.join(' & ') : `${names.slice(0, -1).join(', ')} & ${names.at(-1)}`;
}

export function GameStats({ state, players, rounds }: { state: PlayState; players: Player[]; rounds: RoundType[] }) {
  const history = state.history ?? [];
  const lines: Line[] = players
    .filter((p) => p.team)
    .map((player) => {
      const mine = history.filter((h) => h.giverId === player.id);
      return {
        player,
        got: mine.reduce((n, h) => n + h.got, 0),
        skips: mine.reduce((n, h) => n + h.skips, 0),
        turns: mine.length,
      };
    })
    .sort((a, b) => b.got - a.got || a.skips - b.skips);

  const played = lines.filter((l) => l.turns > 0);
  const best = (pickValue: (l: Line) => number, highest = true) => {
    if (!played.length) return null;
    const values = played.map(pickValue);
    const target = highest ? Math.max(...values) : Math.min(...values);
    return { value: target, who: played.filter((l) => pickValue(l) === target) };
  };

  const most = best((l) => l.got);
  const fewest = best((l) => l.got, false);
  const skippiest = best((l) => l.skips);
  const perTurn = best((l) => (l.turns ? l.got / l.turns : 0));
  const bestTurn = history.length ? history.reduce((a, b) => (b.got > a.got ? b : a)) : null;
  const bestTurnPlayer = bestTurn && players.find((p) => p.id === bestTurn.giverId);

  const awards: { emoji: string; title: string; who: string; detail: string; color?: string }[] = [];
  if (most && most.value > 0)
    awards.push({ emoji: '🥇', title: 'Most words', who: namesOf(most.who), detail: `${most.value} words` });
  if (bestTurn && bestTurnPlayer && bestTurn.got > 0)
    awards.push({
      emoji: '🔥',
      title: 'Best single turn',
      who: bestTurnPlayer.name,
      detail: `${bestTurn.got} in one turn · ${ROUND_LABELS[rounds[bestTurn.round]] ?? ''}`,
    });
  if (perTurn && perTurn.value > 0 && played.some((l) => l.turns > 1))
    awards.push({ emoji: '⚡', title: 'Best average', who: namesOf(perTurn.who), detail: `${perTurn.value.toFixed(1)} words a turn` });
  if (skippiest && skippiest.value > 0)
    awards.push({ emoji: '⏭️', title: 'Most skips', who: namesOf(skippiest.who), detail: `${skippiest.value} skips` });
  if (fewest && most && fewest.value < most.value)
    awards.push({ emoji: '🐢', title: 'Fewest words', who: namesOf(fewest.who), detail: `${fewest.value} words · next time!` });

  return (
    <View style={{ gap: 16 }}>
      {awards.length > 0 && (
        <View style={{ gap: 10 }}>
          <Text style={styles.heading}>Awards</Text>
          {awards.map((a) => (
            <View key={a.title} style={[card, styles.award]}>
              <Text style={styles.awardEmoji}>{a.emoji}</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.awardTitle}>{a.title.toUpperCase()}</Text>
                <Text style={styles.awardWho}>{a.who}</Text>
              </View>
              <Text style={styles.awardDetail}>{a.detail}</Text>
            </View>
          ))}
        </View>
      )}

      <Text style={styles.heading}>Words per round</Text>
      <View style={card}>
        {rounds.map((r, i) => (
          <View key={r} style={styles.row}>
            <Text style={styles.rowName}>{ROUND_LABELS[r]}</Text>
            <Text style={[styles.rowScore, { color: colors.team1Dark }]}>{state.roundScores[i]?.[1] ?? 0}</Text>
            <Text style={styles.dash}>–</Text>
            <Text style={[styles.rowScore, { color: colors.team2Dark }]}>{state.roundScores[i]?.[2] ?? 0}</Text>
          </View>
        ))}
      </View>

      {played.length > 0 && (
        <>
          <Text style={styles.heading}>Everyone</Text>
          <View style={card}>
            <View style={styles.row}>
              <Text style={[styles.rowName, styles.colHead]}>PLAYER</Text>
              <Text style={[styles.col, styles.colHead]}>WORDS</Text>
              <Text style={[styles.col, styles.colHead]}>SKIPS</Text>
              <Text style={[styles.col, styles.colHead]}>TURNS</Text>
            </View>
            {lines.map((l) => (
              <View key={l.player.id} style={styles.row}>
                <Text style={[styles.rowName, { color: teamDark(l.player.team as Team) }]} numberOfLines={1}>
                  {l.player.name}
                </Text>
                <Text style={[styles.col, styles.colBig]}>{l.got}</Text>
                <Text style={styles.col}>{l.skips}</Text>
                <Text style={styles.col}>{l.turns}</Text>
              </View>
            ))}
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    zIndex: 20,
    overflow: 'hidden',
  },
  piece: { position: 'absolute', top: 0, width: 10, height: 16, borderRadius: 2, borderWidth: 1 },
  pieceRound: { width: 12, height: 12, borderRadius: 6 },
  trophy: { fontSize: 140 },
  winner: { fontSize: 44, fontWeight: '900', textAlign: 'center', paddingHorizontal: 20 },
  tap: { color: colors.faint, fontSize: 14, fontWeight: '700', position: 'absolute', bottom: 48 },
  heading: { color: colors.text, fontSize: 22, fontWeight: '900' },
  award: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  awardEmoji: { fontSize: 32 },
  awardTitle: { color: colors.muted, fontSize: 12, fontWeight: '900', letterSpacing: 1 },
  awardWho: { color: colors.text, fontSize: 19, fontWeight: '900' },
  awardDetail: { color: colors.muted, fontSize: 14, fontWeight: '800', textAlign: 'right', maxWidth: 120 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 2 },
  rowName: { color: colors.text, fontSize: 17, fontWeight: '800', flex: 1 },
  rowScore: { fontSize: 22, fontWeight: '900', width: 36, textAlign: 'center' },
  dash: { color: colors.muted, fontSize: 17, fontWeight: '800' },
  col: { color: colors.muted, fontSize: 16, fontWeight: '800', width: 54, textAlign: 'center' },
  colBig: { color: colors.text, fontSize: 18, fontWeight: '900' },
  colHead: { color: colors.faint, fontSize: 11, fontWeight: '900', letterSpacing: 1 },
});
