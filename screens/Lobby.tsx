import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Game, Player, ROUND_LABELS, getDeviceId, leaveGame, setTeam, shuffleTeams, watchGame } from '../lib/game';
import { Button, Screen, colors } from '../ui';

const teamColor = (team: Player['team']) => (team === 1 ? colors.team1 : team === 2 ? colors.team2 : colors.muted);

export function Lobby({ code, onLeave }: { code: string; onLeave: () => void }) {
  const [game, setGame] = useState<Game | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);
  const [me, setMe] = useState<string | null>(null);

  useEffect(() => {
    getDeviceId().then(setMe);
    return watchGame(code, (g, p) => {
      setGame(g);
      setPlayers(p);
    });
  }, [code]);

  const isHost = game != null && game.host_id === me;
  const team1 = players.filter((p) => p.team === 1);
  const team2 = players.filter((p) => p.team === 2);
  const unassigned = players.filter((p) => p.team == null);
  const readyToStart = players.length >= 4 && unassigned.length === 0 && team1.length >= 2 && team2.length >= 2;

  // Host taps a player to cycle them: no team → Team 1 → Team 2 → no team.
  const cycleTeam = (p: Player) => {
    if (!isHost) return;
    setTeam(p.id, p.team == null ? 1 : p.team === 1 ? 2 : null);
  };

  const leave = async () => {
    await leaveGame();
    onLeave();
  };

  const renderPlayer = (p: Player) => (
    <Pressable key={p.id} onPress={() => cycleTeam(p)} style={[styles.chip, { borderColor: teamColor(p.team) }]}>
      <Text style={styles.chipText}>
        {p.name}{p.id === game?.host_id ? ' 👑' : ''}{p.id === me ? ' (you)' : ''}
      </Text>
    </Pressable>
  );

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ gap: 14, paddingBottom: 40 }}>
        <Text style={styles.codeLabel}>ROOM CODE</Text>
        <Text style={styles.code}>{code}</Text>

        {game && (
          <Text style={styles.summary}>
            {game.settings.namesPerPlayer} names each ·{' '}
            {game.settings.roundOrder.map((r) => `${ROUND_LABELS[r]} ${game.settings.secondsPerTurn[r]}s`).join(' → ')}
          </Text>
        )}

        <Text style={[styles.heading, { color: colors.team1 }]}>Team 1 ({team1.length})</Text>
        <View style={styles.row}>{team1.map(renderPlayer)}</View>

        <Text style={[styles.heading, { color: colors.team2 }]}>Team 2 ({team2.length})</Text>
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
              title={readyToStart ? 'Start game' : 'Need 2+ players on each team'}
              onPress={() => { /* Next step: name-writing phase */ }}
              disabled={!readyToStart}
            />
          </>
        ) : (
          <Text style={styles.hint}>Waiting for the host to start…</Text>
        )}
        <Button title="Leave game" onPress={leave} variant="secondary" />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  codeLabel: { color: colors.muted, textAlign: 'center', fontWeight: '700', letterSpacing: 2 },
  code: { color: colors.accent, fontSize: 64, fontWeight: '900', textAlign: 'center', letterSpacing: 10 },
  summary: { color: colors.muted, textAlign: 'center', fontSize: 14 },
  heading: { color: colors.muted, fontSize: 18, fontWeight: '800', marginTop: 8 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { backgroundColor: colors.card, borderWidth: 2, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8 },
  chipText: { color: colors.text, fontSize: 16, fontWeight: '600' },
  hint: { color: colors.muted, textAlign: 'center' },
});
