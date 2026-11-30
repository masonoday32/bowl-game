import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { colors } from '@/components/ui';

export default function RootLayout() {
  return (
    <>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
        {/* No swiping back out of a game by accident. */}
        <Stack.Screen name="game/[code]" options={{ gestureEnabled: false }} />
      </Stack>
    </>
  );
}
