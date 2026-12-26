import { LinearGradient } from 'expo-linear-gradient';
import { ReactNode } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Text, TextInput, TextInputProps, View, ViewStyle } from 'react-native';

// Light and fresh: warm paper white, navy ink, teal vs. tangerine teams, marigold buttons.
export const colors = {
  white: '#FFFFFF',
  bg: '#FBF8F3',
  card: '#FFFFFF',
  cardStrong: '#EEF1F7', // soft blue-grey for secondary buttons and chips
  edge: '#D5DBE8', // bottom edge of soft buttons and chips
  line: '#E3E7EF', // input borders
  accent: '#FFBE3D', // marigold
  accentDark: '#E09A12',
  team1: '#22A699', // teal
  team1Dark: '#16786F',
  team1Soft: '#DDF3F0',
  team2: '#F57A3D', // tangerine
  team2Dark: '#C9581F',
  team2Soft: '#FDE7DB',
  good: '#3DBE7E', // green
  goodDark: '#279160',
  purple: '#3F63C6', // blueberry: the bowl and highlights
  purpleDark: '#2B4A9E',
  orange: '#FF9F40',
  text: '#1E2A4A', // navy ink
  muted: '#6B7590',
  faint: '#AEB5C7', // placeholders and tiny hints
  ink: '#1E2A4A', // text on marigold buttons
  danger: '#E5484D',
  track: '#DFE3EC', // switch track when off
  shadow: '#1E2A4A',
};

export type Gradient = readonly [string, string, ...string[]];

export const gradients = {
  main: ['#FFFFFF', '#FCF9F3', '#F6EFE2'] as Gradient,
  team1: ['#FFFFFF', '#EAF7F5', '#CFEDE8'] as Gradient,
  team2: ['#FFFFFF', '#FEF1EA', '#FBDCCB'] as Gradient,
  win: ['#FFFFFF', '#FFF7E3', '#FFE8B3'] as Gradient,
};

// White card with a soft colored shadow.
export const card: ViewStyle = {
  backgroundColor: colors.card,
  borderRadius: 20,
  padding: 16,
  gap: 8,
  shadowColor: colors.shadow,
  shadowOpacity: 0.08,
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
  secondary: { face: colors.cardStrong, edge: colors.edge, text: colors.text },
  good: { face: colors.good, edge: colors.goodDark, text: colors.white },
  team1: { face: colors.team1, edge: colors.team1Dark, text: colors.white },
  team2: { face: colors.team2, edge: colors.team2Dark, text: colors.white },
  purple: { face: colors.purple, edge: colors.purpleDark, text: colors.white },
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
  return <TextInput placeholderTextColor={colors.faint} {...props} style={[styles.input, props.style]} />;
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
    borderColor: colors.line,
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
