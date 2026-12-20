import AsyncStorage from '@react-native-async-storage/async-storage';
import { AudioPlayer, setAudioModeAsync, useAudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { useSyncExternalStore } from 'react';

const FILES = {
  start: require('../../assets/sounds/start.wav'),
  ding: require('../../assets/sounds/ding.wav'),
  skip: require('../../assets/sounds/skip.wav'),
  tick: require('../../assets/sounds/tick.wav'),
  buzzer: require('../../assets/sounds/buzzer.wav'),
  fanfare: require('../../assets/sounds/fanfare.wav'),
};
export type SoundName = keyof typeof FILES;
export type SettingName = SoundName | 'vibrate';

// Shown on the settings screen, in this order.
export const SETTING_LABELS: Record<SettingName, { title: string; detail: string }> = {
  start: { title: 'Turn start', detail: 'Jingle when a turn begins' },
  ding: { title: 'Got it', detail: 'Chime on each correct guess' },
  skip: { title: 'Skip', detail: 'Whoosh when a name is skipped' },
  tick: { title: 'Countdown ticks', detail: 'Ticks in the last 5 seconds' },
  buzzer: { title: "Time's up buzzer", detail: 'Buzzer when the timer hits zero' },
  fanfare: { title: 'Round over', detail: 'Fanfare at the end of a round and game' },
  vibrate: { title: 'Vibration', detail: 'Buzz the phone on guesses and time up' },
};

export type SoundSettings = Record<SettingName, boolean>;
const DEFAULTS: SoundSettings = { start: true, ding: true, skip: true, tick: true, buzzer: true, fanfare: true, vibrate: true };
const STORAGE_KEY = 'soundSettings';

// One shared copy of the settings for the whole app, saved on this phone.
let settings: SoundSettings = DEFAULTS;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

AsyncStorage.getItem(STORAGE_KEY)
  .then((saved) => {
    if (saved) {
      settings = { ...DEFAULTS, ...JSON.parse(saved) };
      emit();
    }
  })
  .catch(() => {});

export function setSetting(name: SettingName, on: boolean) {
  settings = { ...settings, [name]: on };
  AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(settings)).catch(() => {});
  emit();
}

export function setAllSounds(on: boolean) {
  for (const name of Object.keys(FILES) as SoundName[]) settings = { ...settings, [name]: on };
  AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(settings)).catch(() => {});
  emit();
}

export function useSoundSettings(): SoundSettings {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => settings,
  );
}

export const anySoundOn = (s: SoundSettings) => (Object.keys(FILES) as SoundName[]).some((n) => s[n]);

// Play even when the phone's silent switch is on, alongside any music that's playing.
setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'mixWithOthers' }).catch(() => {});

export function vibrate(type: Haptics.NotificationFeedbackType) {
  if (settings.vibrate) Haptics.notificationAsync(type).catch(() => {});
}

export function useSounds() {
  const players: Record<SoundName, AudioPlayer> = {
    start: useAudioPlayer(FILES.start),
    ding: useAudioPlayer(FILES.ding),
    skip: useAudioPlayer(FILES.skip),
    tick: useAudioPlayer(FILES.tick),
    buzzer: useAudioPlayer(FILES.buzzer),
    fanfare: useAudioPlayer(FILES.fanfare),
  };

  const play = (name: SoundName) => {
    if (!settings[name]) return;
    try {
      const player = players[name];
      player.seekTo(0);
      player.play();
    } catch {
      // a missed sound effect should never break the game
    }
  };

  return { play };
}
