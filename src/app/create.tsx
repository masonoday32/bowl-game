import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { DEFAULT_SETTINGS, ROUND_LABELS, RoundType, Settings, createGame } from '@/lib/game';
import { Button, ErrorText, Input, Label, Screen, Title, colors } from '@/components/ui';

function Stepper({ value, onChange, step, min, max, suffix = '' }: {
  value: number; onChange: (v: number) => void; step: number; min: number; max: number; suffix?: string;
}) {
  return (
    <View style={styles.stepper}>
      <Pressable style={styles.stepBtn} onPress={() => onChange(Math.max(min, value - step))}>
        <Text style={styles.stepBtnText}>−</Text>
      </Pressable>
      <Text style={styles.stepValue}>{value}{suffix}</Text>
      <Pressable style={styles.stepBtn} onPress={() => onChange(Math.min(max, value + step))}>
        <Text style={styles.stepBtnText}>+</Text>
      </Pressable>
    </View>
  );
}

export default function CreateGame() {
  const [name, setName] = useState('');
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const moveRound = (index: number, dir: -1 | 1) => {
    const order = [...settings.roundOrder];
    const target = index + dir;
    if (target < 0 || target >= order.length) return;
    [order[index], order[target]] = [order[target], order[index]];
    setSettings({ ...settings, roundOrder: order });
  };

  const setSeconds = (round: RoundType, seconds: number) =>
    setSettings({ ...settings, secondsPerTurn: { ...settings.secondsPerTurn, [round]: seconds } });

  const submit = async () => {
    if (!name.trim()) return setError('Enter your name.');
    setBusy(true);
    setError(null);
    try {
      const code = await createGame(name, settings);
      router.replace({ pathname: '/game/[code]', params: { code } });
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ gap: 12, paddingBottom: 40 }}>
        <Title>Host a game</Title>

        <Label>Your name</Label>
        <Input value={name} onChangeText={setName} placeholder="e.g. Mom" maxLength={20} />

        <Label>Names each player writes</Label>
        <Stepper value={settings.namesPerPlayer} step={1} min={1} max={10}
          onChange={(v) => setSettings({ ...settings, namesPerPlayer: v })} />

        <Label>Round order and time per turn</Label>
        {settings.roundOrder.map((round, i) => (
          <View key={round} style={styles.roundCard}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={styles.roundTitle}>{i + 1}. {ROUND_LABELS[round]}</Text>
              <Pressable onPress={() => moveRound(i, -1)} disabled={i === 0}>
                <Text style={[styles.arrow, i === 0 && { opacity: 0.25 }]}>▲</Text>
              </Pressable>
              <Pressable onPress={() => moveRound(i, 1)} disabled={i === settings.roundOrder.length - 1}>
                <Text style={[styles.arrow, i === settings.roundOrder.length - 1 && { opacity: 0.25 }]}>▼</Text>
              </Pressable>
            </View>
            <Stepper value={settings.secondsPerTurn[round]} step={15} min={15} max={180} suffix="s"
              onChange={(v) => setSeconds(round, v)} />
          </View>
        ))}

        <ErrorText message={error} />
        <Button title={busy ? 'Creating…' : 'Create game'} onPress={submit} disabled={busy} />
        <Button title="Back" onPress={() => router.back()} variant="secondary" />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  stepBtn: { backgroundColor: colors.card, width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  stepBtnText: { color: colors.text, fontSize: 24, fontWeight: '700' },
  stepValue: { color: colors.text, fontSize: 22, fontWeight: '700', minWidth: 56, textAlign: 'center' },
  roundCard: { backgroundColor: colors.card, borderRadius: 14, padding: 14, gap: 10 },
  roundTitle: { color: colors.text, fontSize: 18, fontWeight: '700', flex: 1 },
  arrow: { color: colors.accent, fontSize: 20, paddingHorizontal: 8 },
});
