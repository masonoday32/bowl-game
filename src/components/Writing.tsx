import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SimilarNamesError, submitNames, swapCategory } from '@/lib/game';
import { openCategory } from '@/lib/categories';
import { startPlaying } from '@/lib/play';
import { PhaseProps, teamColor } from './Lobby';
import { Bowl } from './Bowl';
import { Button, ErrorText, Input, Label, Screen, card, colors } from './ui';

export function Writing({ game, players, me, onLeave }: PhaseProps) {
  const player = players.find((p) => p.id === me);
  const count = game.settings.namesPerPlayer;
  const [names, setNames] = useState<string[]>(() => Array(count).fill(''));
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [similarWarning, setSimilarWarning] = useState(false);

  const isHost = game.host_id === me;
  const done = players.filter((p) => p.submitted);
  const everyoneDone = players.length > 0 && done.length === players.length;

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    setSimilarWarning(false);
    try {
      await action();
      setEditing(false);
    } catch (e) {
      setError((e as Error).message);
      setSimilarWarning(e instanceof SimilarNamesError);
    } finally {
      setBusy(false);
    }
  };

  const waitingList = (
    <View style={{ gap: 8 }}>
      <Label>
        {done.length} of {players.length} players finished
      </Label>
      {players.map((p) => (
        <Text key={p.id} style={[styles.status, { color: teamColor(p.team) }]}>
          {p.submitted ? '✅' : '✏️'} {p.name}
          {p.id === me ? ' (you)' : ''}
        </Text>
      ))}
    </View>
  );

  if (!player) {
    return (
      <Screen>
        <Text style={styles.title}>This game has already started.</Text>
        <Button title="Leave" onPress={onLeave} variant="secondary" />
      </Screen>
    );
  }

  // Finished writing: wait for everyone else.
  if (player.submitted && !editing) {
    return (
      <Screen>
        <ScrollView contentContainerStyle={{ gap: 14, paddingBottom: 40 }}>
          <Text style={styles.title}>Your slips are in the bowl!</Text>
          <View style={{ alignItems: 'center' }}>
            <Bowl count={done.length * count} width={220} popKey={done.length} />
          </View>
          <View style={card}>{waitingList}</View>
          <ErrorText message={error} />
          {isHost ? (
            <Button
              title={everyoneDone ? 'Start playing' : 'Waiting for everyone…'}
              onPress={() => run(() => startPlaying(game.code, game.settings.roundOrder.length))}
              disabled={!everyoneDone || busy}
            />
          ) : (
            <Text style={styles.hint}>
              {everyoneDone ? 'Waiting for the host to start…' : 'Waiting for everyone to finish…'}
            </Text>
          )}
          <Button title="Change my slips" onPress={() => setEditing(true)} variant="secondary" />
        </ScrollView>
      </Screen>
    );
  }

  return (
    <Screen>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ gap: 12, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
          <View style={styles.categoryCard}>
            <Text style={styles.small}>YOUR CATEGORY</Text>
            <Text style={styles.category}>{player.category ?? openCategory(game.settings.mode)}</Text>
          </View>
          <Button title="Swap category" onPress={() => run(() => swapCategory(player, game.settings.mode))} variant="secondary" disabled={busy} />

          <Label>
            Write {count} {count === 1 ? 'thing' : 'things'} that fit your category. Keep them secret!
          </Label>
          {names.map((value, i) => (
            <Input
              key={i}
              value={value}
              onChangeText={(t) => setNames(names.map((n, j) => (j === i ? t : n)))}
              placeholder={`Slip ${i + 1}`}
              maxLength={40}
              autoCapitalize="words"
              autoCorrect={false}
              returnKeyType={i === count - 1 ? 'done' : 'next'}
            />
          ))}

          <ErrorText message={error} />
          <Button
            title={busy ? 'Adding…' : 'Put them in the bowl'}
            onPress={() => run(() => submitNames(game.code, me, names))}
            disabled={busy}
          />
          {similarWarning && (
            <Button
              title="They're different, add anyway"
              onPress={() => run(() => submitNames(game.code, me, names, true))}
              variant="secondary"
              disabled={busy}
            />
          )}
          <View style={card}>{waitingList}</View>
          <Button title="Leave game" onPress={onLeave} variant="secondary" />
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { color: colors.text, fontSize: 28, fontWeight: '900', textAlign: 'center' },
  small: { color: 'rgba(255,255,255,0.85)', fontWeight: '900', letterSpacing: 2, textAlign: 'center' },
  category: { color: colors.white, fontSize: 32, fontWeight: '900', textAlign: 'center' },
  categoryCard: {
    backgroundColor: colors.purple,
    borderRadius: 22,
    padding: 18,
    gap: 4,
    borderBottomWidth: 6,
    borderBottomColor: '#6237D9',
  },
  status: { fontSize: 18, fontWeight: '800' },
  hint: { color: colors.muted, textAlign: 'center', fontWeight: '700' },
});
