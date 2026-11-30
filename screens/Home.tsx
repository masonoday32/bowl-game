import { Text } from 'react-native';
import { Button, Screen, colors } from '../ui';

export function Home({ onCreate, onJoin }: { onCreate: () => void; onJoin: () => void }) {
  return (
    <Screen>
      <Text style={{ fontSize: 72, textAlign: 'center', marginTop: 60 }}>🥣</Text>
      <Text style={{ color: colors.text, fontSize: 40, fontWeight: '900', textAlign: 'center' }}>The Bowl Game</Text>
      <Text style={{ color: colors.muted, fontSize: 16, textAlign: 'center', marginBottom: 40 }}>
        Describe it. Say one word. Act it out.
      </Text>
      <Button title="Host a game" onPress={onCreate} />
      <Button title="Join with a code" onPress={onJoin} variant="secondary" />
    </Screen>
  );
}
