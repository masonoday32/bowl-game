import AsyncStorage from '@react-native-async-storage/async-storage';
import { AudioPlayer, setAudioModeAsync, useAudioPlayer } from 'expo-audio';
import { useCallback, useEffect, useState } from 'react';

const FILES = {
  ding: require('../../assets/sounds/ding.wav'),
  skip: require('../../assets/sounds/skip.wav'),
  tick: require('../../assets/sounds/tick.wav'),
  buzzer: require('../../assets/sounds/buzzer.wav'),
  start: require('../../assets/sounds/start.wav'),
  fanfare: require('../../assets/sounds/fanfare.wav'),
};
export type SoundName = keyof typeof FILES;

// Play even when the phone's silent switch is on, alongside any music that's playing.
setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'mixWithOthers' }).catch(() => {});

const MUTE_KEY = 'soundMuted';

export function useSounds() {
  const players: Record<SoundName, AudioPlayer> = {
    ding: useAudioPlayer(FILES.ding),
    skip: useAudioPlayer(FILES.skip),
    tick: useAudioPlayer(FILES.tick),
    buzzer: useAudioPlayer(FILES.buzzer),
    start: useAudioPlayer(FILES.start),
    fanfare: useAudioPlayer(FILES.fanfare),
  };
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(MUTE_KEY).then((v) => setMuted(v === '1')).catch(() => {});
  }, []);

  const toggleMute = useCallback(() => {
    setMuted((m) => {
      AsyncStorage.setItem(MUTE_KEY, m ? '0' : '1').catch(() => {});
      return !m;
    });
  }, []);

  const play = (name: SoundName) => {
    if (muted) return;
    try {
      const player = players[name];
      player.seekTo(0);
      player.play();
    } catch {
      // a missed sound effect should never break the game
    }
  };

  return { play, muted, toggleMute };
}
