import AsyncStorage from '@react-native-async-storage/async-storage';
import { AudioPlayer, setAudioModeAsync, useAudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { useSyncExternalStore } from 'react';

const FILES = {
  ding: require('../../assets/sounds/ding.wav'),
  skip: require('../../assets/sounds/skip.wav'),
  tick: require('../../assets/sounds/tick.wav'),
  buzzer: require('../../assets/sounds/buzzer.wav'),
};
export type SoundName = keyof typeof FILES;
export type SettingName = SoundName | 'vibrate';

// Shown on the settings screen, in this order.
export const SETTING_LABELS: Record<SettingName, { title: string; detail: string }> = {
  ding: { title: 'Got it', detail: 'Chime on each correct guess' },
  skip: { title: 'Skip', detail: 'Whoosh when a name is skipped' },
  tick: { title: 'Countdown', detail: 'Beeps at 5, 4, 3, 2, 1 seconds left' },
  buzzer: { title: "Time's up buzzer", detail: 'Buzzer when the timer hits zero' },
  vibrate: { title: 'Vibration', detail: 'Buzz the phone on guesses and time up' },
};

export type SoundSettings = Record<SettingName, boolean>;
const DEFAULTS: SoundSettings = { ding: true, skip: true, tick: true, buzzer: true, vibrate: true };
const STORAGE_KEY = 'soundSettings';

// One shared copy of the settings for the whole app, saved on this phone.
let settings: SoundSettings = DEFAULTS;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

AsyncStorage.getItem(STORAGE_KEY)
  .then((saved) => {
    if (saved) {
      const parsed = JSON.parse(saved);
      settings = Object.fromEntries(
        (Object.keys(DEFAULTS) as SettingName[]).map((k) => [k, typeof parsed[k] === 'boolean' ? parsed[k] : DEFAULTS[k]]),
      ) as SoundSettings;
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
    ding: useAudioPlayer(FILES.ding),
    skip: useAudioPlayer(FILES.skip),
    tick: useAudioPlayer(FILES.tick),
    buzzer: useAudioPlayer(FILES.buzzer),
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
