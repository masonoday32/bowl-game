import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Button, Screen, colors } from '@/components/ui';

const TITLE = [
  { word: 'THE', color: colors.accent },
  { word: 'BOWL', color: colors.team1 },
  { word: 'GAME', color: colors.team2 },
];

export default function Home() {
  return (
    <Screen>
      <View style={styles.hero}>
        <View style={styles.bowl}>
          <Text style={{ fontSize: 84 }}>🥣</Text>
        </View>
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
  hero: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16 },
  bowl: {
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 4,
    borderColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleRow: { flexDirection: 'row', gap: 10, flexWrap: 'wrap', justifyContent: 'center' },
  title: {
    fontSize: 46,
    fontWeight: '900',
    textShadowColor: 'rgba(0,0,0,0.4)',
    textShadowOffset: { width: 0, height: 4 },
    textShadowRadius: 0,
  },
  tagline: { color: colors.muted, fontSize: 17, fontWeight: '700', textAlign: 'center' },
});
