import { router } from 'expo-router';
import { ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { Button, Screen, Title, colors } from '@/components/ui';
import { SETTING_LABELS, SettingName, anySoundOn, setAllSounds, setSetting, useSoundSettings } from '@/lib/sounds';

export default function Settings() {
  const settings = useSoundSettings();
  const names = Object.keys(SETTING_LABELS) as SettingName[];

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ gap: 12, paddingBottom: 40 }}>
        <Title>Sound settings</Title>
        <Text style={styles.note}>These only change this phone.</Text>

        <Button
          title={anySoundOn(settings) ? 'Turn all sounds off 🔇' : 'Turn all sounds on 🔊'}
          onPress={() => setAllSounds(!anySoundOn(settings))}
          variant="team1"
        />

        {names.map((name) => (
          <View key={name} style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>{SETTING_LABELS[name].title}</Text>
              <Text style={styles.detail}>{SETTING_LABELS[name].detail}</Text>
            </View>
            <Switch
              value={settings[name]}
              onValueChange={(on) => setSetting(name, on)}
              trackColor={{ false: 'rgba(255,255,255,0.2)', true: colors.good }}
              thumbColor={colors.text}
            />
          </View>
        ))}

        <Button title="Done" onPress={() => router.back()} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  note: { color: colors.muted, fontSize: 15, fontWeight: '600', marginTop: -8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: 'rgba(0,0,0,0.25)',
    borderRadius: 18,
    padding: 16,
  },
  title: { color: colors.text, fontSize: 18, fontWeight: '800' },
  detail: { color: colors.muted, fontSize: 14, fontWeight: '600', marginTop: 2 },
});
