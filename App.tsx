import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Text } from 'react-native';
import { supabaseConfigured } from './lib/supabase';
import { CreateGame } from './screens/CreateGame';
import { Home } from './screens/Home';
import { JoinGame } from './screens/JoinGame';
import { Lobby } from './screens/Lobby';
import { Screen, Title, colors } from './ui';

type Route = { name: 'home' } | { name: 'create' } | { name: 'join' } | { name: 'lobby'; code: string };

export default function App() {
  const [route, setRoute] = useState<Route>({ name: 'home' });
  const home = () => setRoute({ name: 'home' });
  const lobby = (code: string) => setRoute({ name: 'lobby', code });

  if (!supabaseConfigured) {
    return (
      <Screen>
        <Title>Setup needed</Title>
        <Text style={{ color: colors.muted, fontSize: 16 }}>
          Copy .env.example to .env and fill in your Supabase project URL and anon key, then restart the app.
        </Text>
      </Screen>
    );
  }

  return (
    <>
      <StatusBar style="light" />
      {route.name === 'home' && <Home onCreate={() => setRoute({ name: 'create' })} onJoin={() => setRoute({ name: 'join' })} />}
      {route.name === 'create' && <CreateGame onCreated={lobby} onBack={home} />}
      {route.name === 'join' && <JoinGame onJoined={lobby} onBack={home} />}
      {route.name === 'lobby' && <Lobby code={route.code} onLeave={home} />}
    </>
  );
}
