import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Text } from 'react-native';
import { Lobby } from '@/components/Lobby';
import { Writing } from '@/components/Writing';
import { Button, Screen, Title, colors } from '@/components/ui';
import { Game, Player, getDeviceId, leaveGame, watchGame } from '@/lib/game';

// One screen for the whole game; it shows the right phase as the game moves along.
export default function GameScreen() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const [game, setGame] = useState<Game | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [me, setMe] = useState<string | null>(null);

  useEffect(() => {
    getDeviceId().then(setMe);
    return watchGame(code, (g, p) => {
      setGame(g);
      setPlayers(p);
      setLoaded(true);
    });
  }, [code]);

  const leave = async () => {
    await leaveGame();
    router.replace('/');
  };

  if (!loaded || !me) {
    return (
      <Screen>
        <ActivityIndicator color={colors.accent} size="large" style={{ marginTop: 120 }} />
      </Screen>
    );
  }

  if (!game) {
    return (
      <Screen>
        <Title>Game not found</Title>
        <Button title="Back to start" onPress={() => router.replace('/')} />
      </Screen>
    );
  }

  const props = { game, players, me, onLeave: leave };
  if (game.status === 'lobby') return <Lobby {...props} />;
  if (game.status === 'writing') return <Writing {...props} />;

  return (
    <Screen>
      <Title>The bowl is full! 🥣</Title>
      <Text style={{ color: colors.muted, fontSize: 16 }}>Playing rounds are coming in the next update.</Text>
      <Button title="Leave game" onPress={leave} variant="secondary" />
    </Screen>
  );
}
