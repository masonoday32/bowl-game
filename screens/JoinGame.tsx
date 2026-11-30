import { useState } from 'react';
import { joinGame } from '../lib/game';
import { Button, ErrorText, Input, Label, Screen, Title } from '../ui';

export function JoinGame({ onJoined, onBack }: { onJoined: (code: string) => void; onBack: () => void }) {
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (code.trim().length !== 4) return setError('Room codes are 4 letters.');
    if (!name.trim()) return setError('Enter your name.');
    setBusy(true);
    setError(null);
    try {
      onJoined(await joinGame(code, name));
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Title>Join a game</Title>
      <Label>Room code</Label>
      <Input
        value={code}
        onChangeText={(t) => setCode(t.toUpperCase())}
        placeholder="ABCD"
        autoCapitalize="characters"
        autoCorrect={false}
        maxLength={4}
        style={{ fontSize: 32, letterSpacing: 12, textAlign: 'center', fontWeight: '800' }}
      />
      <Label>Your name</Label>
      <Input value={name} onChangeText={setName} placeholder="e.g. Grandpa" maxLength={20} />
      <ErrorText message={error} />
      <Button title={busy ? 'Joining…' : 'Join'} onPress={submit} disabled={busy} />
      <Button title="Back" onPress={onBack} variant="secondary" />
    </Screen>
  );
}
