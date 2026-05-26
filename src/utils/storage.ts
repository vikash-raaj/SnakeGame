import AsyncStorage from '@react-native-async-storage/async-storage';
import { LeaderboardEntry } from './types';

const LEADERBOARD_KEY = 'snake_leaderboard';
const SELECTED_SKIN_KEY = 'snake_selected_skin';
const HIGH_SCORE_KEY = 'snake_high_score';

export async function getLeaderboard(): Promise<LeaderboardEntry[]> {
  try {
    const data = await AsyncStorage.getItem(LEADERBOARD_KEY);
    return data ? JSON.parse(data) : [];
  } catch {
    return [];
  }
}

export async function saveScore(entry: Omit<LeaderboardEntry, 'id'>): Promise<void> {
  try {
    const entries = await getLeaderboard();
    const newEntry: LeaderboardEntry = {
      ...entry,
      id: Date.now().toString(),
    };
    const updated = [...entries, newEntry]
      .sort((a, b) => b.score - a.score)
      .slice(0, 10);
    await AsyncStorage.setItem(LEADERBOARD_KEY, JSON.stringify(updated));
    const currentHigh = await getHighScore();
    if (entry.score > currentHigh) {
      await AsyncStorage.setItem(HIGH_SCORE_KEY, entry.score.toString());
    }
  } catch {
    // ignore storage errors
  }
}

export async function getHighScore(): Promise<number> {
  try {
    const val = await AsyncStorage.getItem(HIGH_SCORE_KEY);
    return val ? parseInt(val, 10) : 0;
  } catch {
    return 0;
  }
}

export async function getSelectedSkin(): Promise<string> {
  try {
    const val = await AsyncStorage.getItem(SELECTED_SKIN_KEY);
    return val ?? 'classic';
  } catch {
    return 'classic';
  }
}

export async function setSelectedSkin(skinId: string): Promise<void> {
  try {
    await AsyncStorage.setItem(SELECTED_SKIN_KEY, skinId);
  } catch {
    // ignore
  }
}
