import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { GAME_MODES, GameMode, builtInCategories, cleanCategory } from '@/lib/categories';
import { DEFAULT_SETTINGS, ROUND_LABELS, RoundType, Settings, canSkip, createGame } from '@/lib/game';
import { Button, ErrorText, Input, Label, Screen, Title, card, colors } from '@/components/ui';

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
  const [peek, setPeek] = useState<GameMode | null>(null);
  const [newCategory, setNewCategory] = useState('');
  const custom = settings.customCategories ?? [];

  const addCategory = () => {
    const cleaned = cleanCategory(newCategory);
    if (!cleaned) return;
    if (custom.some((c) => c.toLowerCase() === cleaned.toLowerCase())) return setNewCategory('');
    setSettings({ ...settings, customCategories: [...custom, cleaned] });
    setNewCategory('');
  };
  const removeCategory = (c: string) =>
    setSettings({ ...settings, customCategories: custom.filter((x) => x !== c) });

  const moveRound = (index: number, dir: -1 | 1) => {
    const order = [...settings.roundOrder];
    const target = index + dir;
    if (target < 0 || target >= order.length) return;
    [order[index], order[target]] = [order[target], order[index]];
    setSettings({ ...settings, roundOrder: order });
  };

  const setSkip = (round: RoundType, allowed: boolean) =>
    setSettings({
      ...settings,
      skipAllowed: { ...(settings.skipAllowed ?? DEFAULT_SETTINGS.skipAllowed!), [round]: allowed },
    });

  const setSeconds = (round: RoundType, seconds: number) =>
    setSettings({ ...settings, secondsPerTurn: { ...settings.secondsPerTurn, [round]: seconds } });

  const submit = async () => {
    if (!name.trim()) return setError('Enter your name.');
    if (settings.mode === 'custom' && custom.length === 0)
      return setError('Add at least one of your own categories, or pick another game mode.');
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

        <Label>Game mode</Label>
        {(Object.keys(GAME_MODES) as GameMode[]).map((mode) => {
          const selected = (settings.mode ?? 'everything') === mode;
          return (
            <Pressable
              key={mode}
              onPress={() => setSettings({ ...settings, mode })}
              style={[styles.modeCard, selected && styles.modeCardSelected]}
            >
              <Text style={styles.modeEmoji}>{GAME_MODES[mode].emoji}</Text>
              <View style={{ flex: 1 }}>
                <Text style={[styles.modeTitle, selected && { color: colors.white }]}>{GAME_MODES[mode].title}</Text>
                <Text style={[styles.modeDetail, selected && { color: 'rgba(255,255,255,0.9)' }]}>
                  {GAME_MODES[mode].detail}
                </Text>
              </View>
              <Text style={[styles.modeCheck, selected && { color: colors.white }]}>{selected ? '●' : '○'}</Text>
            </Pressable>
          );
        })}
        {(settings.mode ?? 'everything') !== 'custom' && (
          <Pressable onPress={() => setPeek(peek ? null : settings.mode ?? 'everything')} hitSlop={8}>
            <Text style={styles.link}>
              {peek ? 'Hide categories ▲' : `See the ${GAME_MODES[settings.mode ?? 'everything'].title} categories ▼`}
            </Text>
          </Pressable>
        )}
        {peek && (settings.mode ?? 'everything') !== 'custom' && (
          <View style={[card, styles.chips]}>
            {builtInCategories(settings.mode).map((c) => (
              <Text key={c} style={styles.peekChip}>{c}</Text>
            ))}
          </View>
        )}

        <Label>Your own categories</Label>
        <Text style={styles.note}>
          {settings.mode === 'custom'
            ? 'Only these will be handed out.'
            : 'Optional. These get mixed in with the game mode’s categories.'}
        </Text>
        <View style={styles.addRow}>
          <View style={{ flex: 1 }}>
            <Input
              value={newCategory}
              onChangeText={setNewCategory}
              placeholder="e.g. Things Grandpa says"
              maxLength={40}
              onSubmitEditing={addCategory}
              returnKeyType="done"
              submitBehavior="submit"
            />
          </View>
          <Pressable style={styles.addBtn} onPress={addCategory}>
            <Text style={styles.addBtnText}>Add</Text>
          </Pressable>
        </View>
        {custom.length > 0 && (
          <View style={styles.chips}>
            {custom.map((c) => (
              <Pressable key={c} onPress={() => removeCategory(c)} style={styles.customChip}>
                <Text style={styles.customChipText}>{c}  ✕</Text>
              </Pressable>
            ))}
          </View>
        )}

        <Label>Words each player writes</Label>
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
            <View style={styles.skipRow}>
              <Text style={styles.skipLabel}>Skipping allowed</Text>
              <Switch
                value={canSkip(settings, round)}
                onValueChange={(on) => setSkip(round, on)}
                trackColor={{ false: colors.track, true: colors.good }}
                thumbColor={colors.white}
              />
            </View>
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
  stepBtn: { backgroundColor: colors.cardStrong, width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  stepBtnText: { color: colors.purple, fontSize: 24, fontWeight: '900' },
  stepValue: { color: colors.text, fontSize: 22, fontWeight: '900', minWidth: 56, textAlign: 'center' },
  link: { color: colors.purple, fontWeight: '900', fontSize: 15, textAlign: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  peekChip: {
    color: colors.text,
    backgroundColor: colors.cardStrong,
    fontWeight: '700',
    fontSize: 14,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    overflow: 'hidden',
  },
  note: { color: colors.muted, fontSize: 14, fontWeight: '700', marginTop: -6 },
  addRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  addBtn: {
    backgroundColor: colors.purple,
    borderRadius: 16,
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 4,
    borderBottomColor: colors.purpleDark,
  },
  addBtnText: { color: colors.white, fontWeight: '900', fontSize: 16 },
  customChip: { backgroundColor: colors.orange, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 7 },
  customChipText: { color: colors.white, fontWeight: '800', fontSize: 15 },
  modeCard: { ...card, flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 3, borderColor: 'transparent' },
  modeCardSelected: { backgroundColor: colors.purple, borderColor: colors.purpleDark },
  modeEmoji: { fontSize: 30 },
  modeTitle: { color: colors.text, fontSize: 18, fontWeight: '900' },
  modeDetail: { color: colors.muted, fontSize: 14, fontWeight: '700', marginTop: 2 },
  modeCheck: { color: colors.purple, fontSize: 22, fontWeight: '900' },
  skipRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  skipLabel: { color: colors.text, fontSize: 16, fontWeight: '700' },
  roundCard: { ...card, gap: 10 },
  roundTitle: { color: colors.text, fontSize: 18, fontWeight: '900', flex: 1 },
  arrow: { color: colors.purple, fontSize: 20, paddingHorizontal: 8 },
});
