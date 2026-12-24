import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { GAME_MODES } from '@/lib/categories';
import {
  Game,
  Player,
  ROUND_LABELS,
  addPretendPlayer,
  canSkip,
  isPretend,
  removePretendPlayers,
  setTeam,
  shuffleTeams,
  startWriting,
} from '@/lib/game';
import { Button, ErrorText, Screen, colors } from './ui';

export type PhaseProps = { game: Game; players: Player[]; me: string; onLeave: () => void };

export const teamColor = (team: Player['team']) =>
  team === 1 ? colors.team1 : team === 2 ? colors.team2 : colors.muted;

export function Lobby({ game, players, me, onLeave }: PhaseProps) {
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);

  const isHost = game.host_id === me;
  const team1 = players.filter((p) => p.team === 1);
  const team2 = players.filter((p) => p.team === 2);
  const unassigned = players.filter((p) => p.team == null);
  const readyToStart = unassigned.length === 0 && team1.length >= 1 && team2.length >= 1;

  // Host taps a player to cycle them: no team → Team 1 → Team 2 → no team.
  const cycleTeam = (p: Player) => {
    if (!isHost) return;
    setTeam(p.id, p.team == null ? 1 : p.team === 1 ? 2 : null);
  };

  const start = async () => {
    setStarting(true);
    setError(null);
    try {
      await startWriting(game.code, players, game.settings);
    } catch (e) {
      setError((e as Error).message);
      setStarting(false);
    }
  };

  const renderPlayer = (p: Player) => (
    <Pressable key={p.id} onPress={() => cycleTeam(p)} style={[styles.chip, p.team ? { backgroundColor: teamColor(p.team), borderBottomColor: p.team === 1 ? colors.team1Dark : colors.team2Dark } : null]}>
      <Text style={[styles.chipText, p.team ? { color: colors.white } : null]}>
        {isPretend(p) ? '🤖 ' : ''}{p.name}{p.id === game.host_id ? ' 👑' : ''}{p.id === me ? ' (you)' : ''}
      </Text>
    </Pressable>
  );

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ gap: 14, paddingBottom: 40 }}>
        <View style={styles.codeBox}>
          <Text style={styles.codeLabel}>ROOM CODE</Text>
          <Text style={styles.code}>{game.code}</Text>
        </View>

        <Text style={styles.summary}>
          {GAME_MODES[game.settings.mode ?? 'everything'].emoji} {GAME_MODES[game.settings.mode ?? 'everything'].title}
          {game.settings.customCategories?.length && game.settings.mode !== 'custom'
            ? ` + ${game.settings.customCategories.length} of your own`
            : ''}{' '}
          ·{' '}
          {game.settings.namesPerPlayer} slips each ·{' '}
          {game.settings.roundOrder
            .map((r) => `${ROUND_LABELS[r]} ${game.settings.secondsPerTurn[r]}s${canSkip(game.settings, r) ? '' : ' (no skips)'}`)
            .join(' → ')}
        </Text>

        <Text style={[styles.heading, { color: colors.team1Dark }]}>Team 1 ({team1.length})</Text>
        <View style={styles.row}>{team1.map(renderPlayer)}</View>

        <Text style={[styles.heading, { color: colors.team2Dark }]}>Team 2 ({team2.length})</Text>
        <View style={styles.row}>{team2.map(renderPlayer)}</View>

        {unassigned.length > 0 && (
          <>
            <Text style={styles.heading}>No team yet ({unassigned.length})</Text>
            <View style={styles.row}>{unassigned.map(renderPlayer)}</View>
          </>
        )}

        {isHost ? (
          <>
            <Text style={styles.hint}>Tap a player to move them between teams.</Text>
            <Button title="Shuffle teams" onPress={() => shuffleTeams(players)} variant="secondary" />
            <Button
              title="🤖 Add a pretend player"
              onPress={() => addPretendPlayer(game.code, players).catch((e) => setError(e.message))}
              variant="secondary"
            />
            {players.some(isPretend) && (
              <>
                <Text style={styles.hint}>
                  Pretend players write their slips by themselves. When it&apos;s their turn, you give the clues on
                  your phone.
                </Text>
                <Button
                  title="Remove pretend players"
                  onPress={() => removePretendPlayers(game.code).catch((e) => setError(e.message))}
                  variant="secondary"
                />
              </>
            )}
            <ErrorText message={error} />
            <Button
              title={starting ? 'Starting…' : readyToStart ? 'Start writing slips' : 'Need a player on each team'}
              onPress={start}
              disabled={!readyToStart || starting}
            />
          </>
        ) : (
          <Text style={styles.hint}>Waiting for the host to start…</Text>
        )}
        <Button title="Leave game" onPress={onLeave} variant="secondary" />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  codeLabel: { color: colors.ink, textAlign: 'center', fontWeight: '900', letterSpacing: 2 },
  code: { color: colors.ink, fontSize: 64, fontWeight: '900', textAlign: 'center', letterSpacing: 10 },
  summary: { color: colors.muted, textAlign: 'center', fontSize: 14, fontWeight: '700' },
  heading: { color: colors.muted, fontSize: 20, fontWeight: '900', marginTop: 8 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    backgroundColor: colors.cardStrong,
    borderWidth: 2,
    borderColor: 'transparent',
    borderBottomColor: '#D9CFF7',
    borderBottomWidth: 4,
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  chipText: { color: colors.text, fontSize: 17, fontWeight: '800' },
  codeBox: {
    backgroundColor: colors.accent,
    borderRadius: 24,
    paddingVertical: 14,
    borderBottomWidth: 6,
    borderBottomColor: colors.accentDark,
  },
  hint: { color: colors.muted, textAlign: 'center', fontWeight: '700' },
});
