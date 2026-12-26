import { LinearGradient } from 'expo-linear-gradient';
import { ReactNode } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Text, TextInput, TextInputProps, View, ViewStyle } from 'react-native';

// Bright and happy: a white base with sunny, candy-colored accents.
export const colors = {
  white: '#FFFFFF',
  bg: '#FFFDF7',
  card: '#FFFFFF',
  cardStrong: '#F3EEFF', // soft lavender for secondary buttons and chips
  accent: '#FFC933', // sunshine yellow
  accentDark: '#E0A100',
  team1: '#2BB4FF', // sky blue
  team1Dark: '#0C86CF',
  team1Soft: '#DDF3FF',
  team2: '#FF5C8D', // coral pink
  team2Dark: '#D93068',
  team2Soft: '#FFE3EC',
  good: '#2FD98C', // mint green
  goodDark: '#14A866',
  purple: '#8A5CFF',
  orange: '#FF9A3C',
  text: '#2B2257', // deep indigo for text
  muted: '#7C7699',
  ink: '#2B2257', // text on bright buttons
  danger: '#FF4F4F',
  track: '#E2DDF2', // switch track when off
  shadow: '#6B4FD8',
};

export type Gradient = readonly [string, string, ...string[]];

export const gradients = {
  main: ['#FFFFFF', '#FFFBF0', '#FFF1D6'] as Gradient,
  team1: ['#FFFFFF', '#E8F7FF', '#C9ECFF'] as Gradient,
  team2: ['#FFFFFF', '#FFEFF4', '#FFD4E2'] as Gradient,
  win: ['#FFFFFF', '#FFF6D1', '#FFE59A'] as Gradient,
};

// White card with a soft colored shadow.
export const card: ViewStyle = {
  backgroundColor: colors.card,
  borderRadius: 20,
  padding: 16,
  gap: 8,
  shadowColor: colors.shadow,
  shadowOpacity: 0.12,
  shadowRadius: 14,
  shadowOffset: { width: 0, height: 6 },
  elevation: 4,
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
  secondary: { face: colors.cardStrong, edge: '#D9CFF7', text: colors.text },
  good: { face: colors.good, edge: colors.goodDark, text: colors.white },
  team1: { face: colors.team1, edge: colors.team1Dark, text: colors.white },
  team2: { face: colors.team2, edge: colors.team2Dark, text: colors.white },
  purple: { face: colors.purple, edge: '#6237D9', text: colors.white },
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
  return <TextInput placeholderTextColor="#B3ADCC" {...props} style={[styles.input, props.style]} />;
}

export function ErrorText({ message }: { message: string | null }) {
  return message ? <Text style={styles.error}>{message}</Text> : null;
}

const styles = StyleSheet.create({
  screen: { flex: 1, padding: 24, paddingTop: 64, gap: 12 },
  title: { color: colors.text, fontSize: 34, fontWeight: '900', marginBottom: 8 },
  label: { color: colors.muted, fontSize: 14, fontWeight: '800', marginTop: 8, letterSpacing: 0.5 },
  button: { borderRadius: 18, paddingVertical: 16, alignItems: 'center', borderBottomWidth: 5 },
  buttonBig: { paddingVertical: 26, borderRadius: 22, borderBottomWidth: 7 },
  buttonPressed: { transform: [{ translateY: 3 }], borderBottomWidth: 2 },
  buttonText: { fontSize: 18, fontWeight: '800' },
  buttonTextBig: { fontSize: 28, fontWeight: '900' },
  input: {
    backgroundColor: colors.white,
    borderWidth: 2,
    borderColor: '#E6E0F7',
    color: colors.text,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 18,
    fontWeight: '600',
  },
  error: { color: colors.danger, fontSize: 15, fontWeight: '700' },
});

// "Are you sure?" pop-up. On the web preview, the browser's own confirm box.
export function confirmFirst(title: string, message: string, okLabel: string, onOk: () => void) {
  if (Platform.OS === 'web') {
    if (globalThis.confirm?.(`${title}\n\n${message}`)) onOk();
    return;
  }
  Alert.alert(title, message, [
    { text: 'Cancel', style: 'cancel' },
    { text: okLabel, style: 'destructive', onPress: onOk },
  ]);
}

// A small, out-of-the-way door for leaving the game, with an "Are you sure?" first.
export function LeaveDoor({ onLeave }: { onLeave: () => void }) {
  return (
    <Pressable
      onPress={() => confirmFirst('Leave the game?', 'You can rejoin later with the room code.', 'Leave', onLeave)}
      hitSlop={12}
      style={leaveStyles.door}
      accessibilityLabel="Leave game"
    >
      <Text style={leaveStyles.icon}>🚪</Text>
      <Text style={leaveStyles.arrow}>➜</Text>
    </Pressable>
  );
}

const leaveStyles = StyleSheet.create({
  door: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: colors.white,
    opacity: 0.8,
    marginTop: 8,
  },
  icon: { fontSize: 18 },
  arrow: { fontSize: 14, color: colors.muted, fontWeight: '900' },
});
