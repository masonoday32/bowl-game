import { LinearGradient } from 'expo-linear-gradient';
import { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';

export const colors = {
  bg: '#1A0B3D',
  bgTop: '#3A137A',
  bgBottom: '#12062B',
  card: 'rgba(255,255,255,0.10)',
  cardStrong: 'rgba(255,255,255,0.18)',
  accent: '#FFD23F', // sunshine yellow
  accentDark: '#C99A00',
  team1: '#29C5FF', // electric blue
  team1Dark: '#0A6FBF',
  team2: '#FF4D8D', // hot pink
  team2Dark: '#B81657',
  good: '#2EE59D',
  goodDark: '#0F9E63',
  text: '#FFFFFF',
  muted: '#D4C8F5',
  ink: '#1A0B3D', // dark text on bright buttons
  danger: '#FF5A5A',
};

export type Gradient = readonly [string, string, ...string[]];

export const gradients = {
  main: [colors.bgTop, colors.bg, colors.bgBottom] as Gradient,
  team1: ['#1BA8F0', '#0A4FA8', '#071F5C'] as Gradient,
  team2: ['#FF5C9A', '#B0145A', '#4E0630'] as Gradient,
  win: ['#FFD23F', '#FF8A3D', '#B0145A'] as Gradient,
};

export function Screen({ children, gradient = gradients.main }: { children: ReactNode; gradient?: Gradient }) {
  return (
    <LinearGradient colors={gradient} style={styles.screen}>
      {children}
    </LinearGradient>
  );
}

export function Title({ children }: { children: ReactNode }) {
  return <Text style={styles.title}>{children}</Text>;
}

export function Label({ children }: { children: ReactNode }) {
  return <Text style={styles.label}>{children}</Text>;
}

const buttonColors = {
  primary: { face: colors.accent, edge: colors.accentDark, text: colors.ink },
  secondary: { face: colors.cardStrong, edge: 'rgba(0,0,0,0.25)', text: colors.text },
  good: { face: colors.good, edge: colors.goodDark, text: colors.ink },
  team1: { face: colors.team1, edge: colors.team1Dark, text: colors.ink },
  team2: { face: colors.team2, edge: colors.team2Dark, text: colors.text },
};

// Chunky, candy-colored button that presses down when tapped.
export function Button({
  title,
  onPress,
  variant = 'primary',
  disabled,
  big,
}: {
  title: string;
  onPress: () => void;
  variant?: keyof typeof buttonColors;
  disabled?: boolean;
  big?: boolean;
}) {
  const c = buttonColors[variant];
  return (
    <Pressable onPress={onPress} disabled={disabled}>
      {({ pressed }) => (
        <View
          style={[
            styles.button,
            { backgroundColor: c.face, borderBottomColor: c.edge },
            big && styles.buttonBig,
            pressed && styles.buttonPressed,
            disabled && { opacity: 0.45 },
          ]}
        >
          <Text style={[styles.buttonText, { color: c.text }, big && styles.buttonTextBig]}>{title}</Text>
        </View>
      )}
    </Pressable>
  );
}

export function Input(props: TextInputProps) {
  return <TextInput placeholderTextColor="rgba(255,255,255,0.45)" {...props} style={[styles.input, props.style]} />;
}

export function ErrorText({ message }: { message: string | null }) {
  return message ? <Text style={styles.error}>{message}</Text> : null;
}

const styles = StyleSheet.create({
  screen: { flex: 1, padding: 24, paddingTop: 64, gap: 12 },
  title: { color: colors.text, fontSize: 34, fontWeight: '900', marginBottom: 8 },
  label: { color: colors.muted, fontSize: 14, fontWeight: '700', marginTop: 8, letterSpacing: 0.5 },
  button: { borderRadius: 18, paddingVertical: 16, alignItems: 'center', borderBottomWidth: 5 },
  buttonBig: { paddingVertical: 26, borderRadius: 22, borderBottomWidth: 7 },
  buttonPressed: { transform: [{ translateY: 3 }], borderBottomWidth: 2 },
  buttonText: { fontSize: 18, fontWeight: '800' },
  buttonTextBig: { fontSize: 28, fontWeight: '900' },
  input: {
    backgroundColor: colors.card,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.18)',
    color: colors.text,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 18,
    fontWeight: '600',
  },
  error: { color: '#FFB3B3', fontSize: 15, fontWeight: '600' },
});
