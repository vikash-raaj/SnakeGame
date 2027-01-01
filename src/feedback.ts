import { createAudioPlayer, setAudioModeAsync, AudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';

// Sound + haptic feedback. Settings are pushed in by the progress store,
// so game code can call playFx() without needing React.

export type FxName =
  | 'eat'
  | 'boost'
  | 'kill'
  | 'death'
  | 'boss'
  | 'coin'
  | 'tap'
  | 'reward';

const SOURCES: Record<FxName, number> = {
  eat: require('../assets/sounds/eat.wav'),
  boost: require('../assets/sounds/boost.wav'),
  kill: require('../assets/sounds/kill.wav'),
  death: require('../assets/sounds/death.wav'),
  boss: require('../assets/sounds/boss.wav'),
  coin: require('../assets/sounds/coin.wav'),
  tap: require('../assets/sounds/tap.wav'),
  reward: require('../assets/sounds/reward.wav'),
};

let soundOn = true;
let hapticsOn = true;
let ready = false;
const players: Partial<Record<FxName, AudioPlayer>> = {};

export function setFeedbackSettings(s: { sound: boolean; haptics: boolean }) {
  soundOn = s.sound;
  hapticsOn = s.haptics;
}

function ensureReady() {
  if (ready) return;
  ready = true;
  // Play even when the iPhone silent switch is on, and mix with other audio.
  setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'mixWithOthers' }).catch(() => {});
  (Object.keys(SOURCES) as FxName[]).forEach((name) => {
    try {
      players[name] = createAudioPlayer(SOURCES[name]);
    } catch {
      // sound unavailable on this device: stay silent
    }
  });
}

/** Plays a sound effect and, for the bigger moments, a matching haptic. */
export function playFx(name: FxName) {
  ensureReady();
  if (soundOn) {
    const p = players[name];
    if (p) {
      p.volume = name === 'tap' ? 0.4 : 0.8;
      p.seekTo(0).then(() => p.play()).catch(() => {});
    }
  }
  if (hapticsOn) {
    switch (name) {
      case 'eat':
      case 'tap':
        Haptics.selectionAsync().catch(() => {});
        break;
      case 'boost':
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        break;
      case 'kill':
      case 'coin':
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
        break;
      case 'boss':
      case 'death':
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
        break;
      case 'reward':
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        break;
    }
  }
}
