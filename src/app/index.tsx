import { router } from 'expo-router';
import { Text } from 'react-native';
import { Button, Screen, colors } from '@/components/ui';

export default function Home() {
  return (
    <Screen>
      <Text style={{ fontSize: 72, textAlign: 'center', marginTop: 60 }}>🥣</Text>
      <Text style={{ color: colors.text, fontSize: 40, fontWeight: '900', textAlign: 'center' }}>The Bowl Game</Text>
      <Text style={{ color: colors.muted, fontSize: 16, textAlign: 'center', marginBottom: 40 }}>
        Describe it. Say one word. Act it out.
      </Text>
      <Button title="Host a game" onPress={() => router.push('/create')} />
      <Button title="Join with a code" onPress={() => router.push('/join')} variant="secondary" />
    </Screen>
  );
}
