import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Bowl } from '@/components/Bowl';
import { Button, Screen, colors } from '@/components/ui';

const TITLE = [
  { word: 'THE', color: colors.orange },
  { word: 'BOWL', color: colors.team1 },
  { word: 'GAME', color: colors.team2 },
];

export default function Home() {
  return (
    <Screen>
      <Pressable onPress={() => router.push('/settings')} hitSlop={12} style={styles.gear}>
        <Text style={{ fontSize: 20 }}>⚙️</Text>
      </Pressable>
      <View style={styles.hero}>
        <Bowl count={22} width={240} />
        <View style={styles.titleRow}>
          {TITLE.map(({ word, color }) => (
            <Text key={word} style={[styles.title, { color }]}>
              {word}
            </Text>
          ))}
        </View>
        <Text style={styles.tagline}>Describe it. Say one word. Act it out.</Text>
      </View>
      <Button title="Host a game" onPress={() => router.push('/create')} big />
      <Button title="Join with a code" onPress={() => router.push('/join')} variant="team1" />
    </Screen>
  );
}

const styles = StyleSheet.create({
  gear: {
    alignSelf: 'flex-end',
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
  hero: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14 },
  titleRow: { flexDirection: 'row', gap: 10, flexWrap: 'wrap', justifyContent: 'center' },
  title: {
    fontSize: 48,
    fontWeight: '900',
    textShadowColor: 'rgba(43,34,87,0.18)',
    textShadowOffset: { width: 0, height: 4 },
    textShadowRadius: 0,
  },
  tagline: { color: colors.muted, fontSize: 17, fontWeight: '800', textAlign: 'center' },
});
