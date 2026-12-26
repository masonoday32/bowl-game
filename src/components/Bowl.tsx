// The bowl: a drawing of a bowl holding folded paper slips, plus its animations.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, Ellipse, G, Line, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { colors } from './ui';

// Plain paper, a touch warmer or cooler from slip to slip, like torn notebook paper.
const PAPER = ['#FFFFFF', '#FFFDF6', '#FBF7EC', '#F7F4EE'];
const MAX_DRAWN = 30; // past this the pile just looks full

// Same "random" layout every render, so slips don't jump around.
function seeded(i: number) {
  const x = Math.sin(i * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

type SlipSpot = { x: number; y: number; rotate: number; color: string };

function pileLayout(count: number): SlipSpot[] {
  const n = Math.min(count, MAX_DRAWN);
  const peak = Math.min(36, 6 + n * 1.3); // the pile rises as it fills
  const spots: SlipSpot[] = [];
  for (let i = 0; i < n; i++) {
    const x = 34 + seeded(i + 1) * 132;
    const curve = 1 - ((x - 100) / 72) ** 2;
    const y = 70 - seeded(i + 101) * Math.max(4, peak * curve);
    spots.push({ x, y, rotate: seeded(i + 201) * 90 - 45, color: PAPER[i % PAPER.length] });
  }
  return spots.sort((a, b) => b.y - a.y); // back of the pile first
}

export function Bowl({ count, width = 200, popKey }: { count: number; width?: number; popKey?: string | number }) {
  const spots = useMemo(() => pileLayout(count), [count]);
  const height = width * 0.75;

  // A slip jumping out of the bowl whenever popKey changes (a correct guess).
  const pop = useState(() => new Animated.Value(1))[0];
  const firstKey = useRef(popKey);
  useEffect(() => {
    if (popKey === undefined || popKey === firstKey.current) return;
    pop.setValue(0);
    Animated.timing(pop, { toValue: 1, duration: 700, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [popKey, pop]);

  return (
    <View style={{ width, height }}>
      <Svg width={width} height={height} viewBox="0 0 200 150">
        <Defs>
          <LinearGradient id="body" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#5579D6" />
            <Stop offset="1" stopColor={colors.purpleDark} />
          </LinearGradient>
        </Defs>
        {/* inside of the bowl */}
        <Ellipse cx="100" cy="62" rx="92" ry="18" fill="#22397A" />
        {spots.map((s, i) => (
          <G key={i} transform={`translate(${s.x} ${s.y}) rotate(${s.rotate})`}>
            {/* a folded piece of paper: crease down the middle, one faint ruled line */}
            <Rect x="-13" y="-8" width="26" height="16" rx="1" fill={s.color} stroke="#C9CCD3" strokeWidth="0.8" />
            <Rect x="0" y="-8" width="13" height="16" fill="#000000" opacity="0.05" />
            <Line x1="0" y1="-8" x2="0" y2="8" stroke="#BFC3CC" strokeWidth="0.8" />
            <Line x1="-10" y1="2" x2="-3" y2="2" stroke="#9DB5E0" strokeWidth="0.7" opacity="0.8" />
          </G>
        ))}
        {/* front of the bowl, in front of the slips */}
        <Path d="M8,62 A92,18 0 0 0 192,62 A92,80 0 0 1 8,62 Z" fill="url(#body)" />
        <Path d="M8,62 A92,18 0 0 0 192,62" stroke="#FFFFFF" strokeWidth="5" fill="none" />
        <Path d="M8,62 A92,18 0 0 1 192,62" stroke="#E8EEFB" strokeWidth="4" fill="none" />
        <Path d="M26,88 Q44,116 76,128" stroke="#FFFFFF" strokeOpacity="0.25" strokeWidth="6" strokeLinecap="round" fill="none" />
      </Svg>
      {/* the name on the front of the bowl (regular text, so it uses the app's bold font) */}
      <Text
        pointerEvents="none"
        style={[styles.bowlName, { top: height * 0.6, fontSize: width * 0.095, letterSpacing: width * 0.012 }]}
      >
        BOWL GAME
      </Text>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.slip,
          {
            left: width / 2 - 18,
            top: height * 0.32,
            backgroundColor: '#FFFFFF',
            opacity: pop.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1, 0] }),
            transform: [
              { translateY: pop.interpolate({ inputRange: [0, 1], outputRange: [0, -height * 0.7] }) },
              { rotate: pop.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '25deg'] }) },
              { scale: pop.interpolate({ inputRange: [0, 1], outputRange: [1, 1.6] }) },
            ],
          },
        ]}
      >
        <View style={styles.crease} />
      </Animated.View>
    </View>
  );
}

// Full-screen moment at the start of each round: the slips drop into the bowl.
export function BowlFillIntro({ total, title, onDone }: { total: number; title: string; onDone: () => void }) {
  const BOWL = 260;
  const drops = Math.min(total, 24);
  const [anims] = useState(() => Array.from({ length: drops }, () => new Animated.Value(0)));
  const [landed, setLanded] = useState(0);
  const [ready, setReady] = useState(drops === 0);
  const go = useState(() => new Animated.Value(0))[0];
  const doneRef = useRef(onDone);
  useEffect(() => {
    doneRef.current = onDone;
  });

  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    anims.forEach((a, i) => {
      Animated.timing(a, {
        toValue: 1,
        duration: 650,
        delay: 300 + i * 110,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }).start(({ finished }) => finished && setLanded((n) => n + 1));
    });
    timers.push(setTimeout(() => setReady(true), 300 + drops * 110 + 750));
    return () => {
      timers.forEach(clearTimeout);
      anims.forEach((a) => a.stopAnimation());
    };
  }, [anims, drops]);

  useEffect(() => {
    if (!ready) return;
    Animated.spring(go, { toValue: 1, friction: 5, useNativeDriver: true }).start();
    const t = setTimeout(() => doneRef.current(), 1300);
    return () => clearTimeout(t);
  }, [ready, go]);

  const shown = ready ? total : Math.round((landed / Math.max(1, drops)) * total);

  return (
    <Pressable style={styles.overlay} onPress={onDone}>
      <Text style={styles.introTitle}>{title}</Text>
      <View style={{ width: BOWL, height: BOWL * 0.75 + 160, justifyContent: 'flex-end' }}>
        <Bowl count={shown} width={BOWL} />
        {anims.map((a, i) => {
          const startX = seeded(i + 301) * (BOWL - 60) + 10;
          const endX = BOWL / 2 - 18 + (seeded(i + 401) - 0.5) * BOWL * 0.45;
          return (
            <Animated.View
              key={i}
              pointerEvents="none"
              style={[
                styles.slip,
                {
                  left: 0,
                  top: 0,
                  backgroundColor: PAPER[i % PAPER.length],
                  opacity: a.interpolate({ inputRange: [0, 0.05, 0.9, 1], outputRange: [0, 1, 1, 0] }),
                  transform: [
                    { translateX: a.interpolate({ inputRange: [0, 1], outputRange: [startX, endX] }) },
                    { translateY: a.interpolate({ inputRange: [0, 1], outputRange: [0, 160 + BOWL * 0.18] }) },
                    {
                      rotate: a.interpolate({
                        inputRange: [0, 1],
                        outputRange: ['0deg', `${(seeded(i + 501) - 0.5) * 540}deg`],
                      }),
                    },
                  ],
                },
              ]}
            >
              <View style={styles.crease} />
            </Animated.View>
          );
        })}
      </View>
      <Text style={styles.introCount}>
        {shown} {shown === 1 ? 'word' : 'words'} in the bowl
      </Text>
      <Animated.Text
        style={[
          styles.introGo,
          { opacity: go, transform: [{ scale: go.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }] },
        ]}
      >
        {"Let's play!"}
      </Animated.Text>
      <Text style={styles.introSkip}>Tap to skip</Text>
    </Pressable>
  );
}

// "Got it" banner everyone sees, popping in with the word that was just guessed.
export function GuessReveal({ text, popKey }: { text: string; popKey: string }) {
  const scale = useState(() => new Animated.Value(0))[0];
  useEffect(() => {
    scale.setValue(0);
    Animated.spring(scale, { toValue: 1, friction: 5, tension: 120, useNativeDriver: true }).start();
  }, [popKey, scale]);
  return (
    <Animated.View style={[styles.reveal, { opacity: scale, transform: [{ scale }] }]}>
      <Text style={styles.revealSmall}>GOT IT ✓</Text>
      <Text style={styles.revealText} numberOfLines={2} adjustsFontSizeToFit>
        {text}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  slip: {
    position: 'absolute',
    width: 36,
    height: 22,
    borderRadius: 1,
    borderWidth: 1,
    borderColor: '#C9CCD3',
    shadowColor: '#000000',
    shadowOpacity: 0.12,
    shadowRadius: 2,
    shadowOffset: { width: 0, height: 1 },
  },
  bowlName: { position: 'absolute', left: 0, right: 0, textAlign: 'center', color: '#FFFFFF', fontWeight: '900' },
  crease: { position: 'absolute', left: 17, top: 0, bottom: 0, width: 1, backgroundColor: '#BFC3CC' },
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    zIndex: 10,
  },
  introTitle: { color: colors.text, fontSize: 30, fontWeight: '900', textAlign: 'center', paddingHorizontal: 24 },
  introCount: { color: colors.muted, fontSize: 18, fontWeight: '800' },
  introGo: { color: colors.purple, fontSize: 44, fontWeight: '900' },
  introSkip: { color: colors.faint, fontSize: 14, fontWeight: '700', position: 'absolute', bottom: 48 },
  reveal: {
    backgroundColor: colors.good,
    borderRadius: 18,
    paddingVertical: 10,
    paddingHorizontal: 16,
    alignItems: 'center',
    borderBottomWidth: 5,
    borderBottomColor: colors.goodDark,
  },
  revealSmall: { color: colors.white, fontSize: 12, fontWeight: '900', letterSpacing: 1.5 },
  revealText: { color: colors.white, fontSize: 26, fontWeight: '900', textAlign: 'center' },
});
