import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SKINS } from '../utils/constants';
import { getHighScore } from '../utils/storage';
import { setFeedbackSettings } from '../feedback';
import { FACES, BACKGROUNDS } from './cosmetics';
import {
  ACHIEVEMENTS,
  Achievement,
  EMPTY_LIFETIME,
  Lifetime,
  LiveEvent,
  Mission,
  RunResult,
  coinsForRun,
  dailyReward,
  dateKey,
  getCurrentEvent,
  metricValue,
  missionsForDay,
  yesterdayKey,
} from './config';

const KEY = 'snake_progress_v2';

export interface Settings {
  sound: boolean;
  haptics: boolean;
  minimap: boolean;
  sensitivity: 'low' | 'normal' | 'high';
}

export interface Progress {
  coins: number;
  owned: string[];
  lifetime: Lifetime;
  daily: { lastClaim: string | null; streak: number };
  missions: { date: string; progress: Record<string, number>; claimed: string[] };
  achievements: string[]; // unlocked ids
  achievementsClaimed: string[];
  ownedFaces: string[];
  equippedFace: string;
  ownedBackgrounds: string[];
  equippedBackground: string;
  settings: Settings;
  tutorialSeen: boolean;
}

const DEFAULT_SETTINGS: Settings = {
  sound: true,
  haptics: true,
  minimap: true,
  sensitivity: 'normal',
};

function freshProgress(legacyHighScore: number): Progress {
  // Skins used to unlock by high score; honour that for existing players.
  const owned = SKINS.filter((s) => s.price === 0).map((s) => s.id);
  const legacyThresholds: Record<string, number> = { fire: 50, ocean: 100, galaxy: 200, neon: 350 };
  for (const [id, score] of Object.entries(legacyThresholds)) {
    if (legacyHighScore >= score) owned.push(id);
  }
  return {
    coins: 0,
    owned: Array.from(new Set(owned)),
    lifetime: { ...EMPTY_LIFETIME, bestLength: legacyHighScore },
    daily: { lastClaim: null, streak: 0 },
    missions: { date: '', progress: {}, claimed: [] },
    achievements: [],
    achievementsClaimed: [],
    ownedFaces: ['googly'],
    equippedFace: 'googly',
    ownedBackgrounds: ['checker'],
    equippedBackground: 'checker',
    settings: DEFAULT_SETTINGS,
    tutorialSeen: false,
  };
}

export interface RunOutcome {
  coins: number;
  newAchievements: Achievement[];
}

interface ProgressContextValue {
  loaded: boolean;
  progress: Progress;
  event: LiveEvent;
  eventEndsAt: number;
  todaysMissions: Mission[];
  streakToday: number;
  canClaimDaily: boolean;
  dailyRewardPreview: number;
  buySkin: (id: string) => boolean;
  recordRun: (run: RunResult) => RunOutcome;
  claimDaily: () => number;
  claimMission: (id: string) => number;
  claimAchievement: (id: string) => number;
  updateSettings: (patch: Partial<Settings>) => void;
  markTutorialSeen: () => void;
  replayTutorial: () => void;
  buyFace: (id: string) => boolean;
  buyBackground: (id: string) => boolean;
  equipFace: (id: string) => void;
  equipBackground: (id: string) => void;
  resetProgress: () => void;
}

const ProgressContext = createContext<ProgressContextValue | null>(null);

/** Keeps missions in step with the calendar day without the screen needing to know. */
function rolloverMissions(p: Progress, today: string): Progress {
  if (p.missions.date === today) return p;
  return { ...p, missions: { date: today, progress: {}, claimed: [] } };
}

export function ProgressProvider({ children }: { children: React.ReactNode }) {
  const [progress, setProgress] = useState<Progress | null>(null);
  const [tick, setTick] = useState(0); // re-renders across midnight / event rollovers
  const stateRef = useRef<Progress | null>(null);

  // Load, migrate, persist.
  useEffect(() => {
    (async () => {
      let loaded: Progress | null = null;
      try {
        const raw = await AsyncStorage.getItem(KEY);
        if (raw) loaded = JSON.parse(raw) as Progress;
      } catch {
        loaded = null;
      }
      if (!loaded) {
        loaded = freshProgress(await getHighScore());
      } else {
        // Older saves lack the wardrobe fields; fill them with defaults.
        loaded = { ...freshProgress(0), ...loaded, settings: { ...DEFAULT_SETTINGS, ...loaded.settings } };
      }
      const rolled = rolloverMissions(loaded, dateKey());
      stateRef.current = rolled;
      setFeedbackSettings(rolled.settings);
      setProgress(rolled);
    })();
  }, []);

  const commit = useCallback((next: Progress) => {
    stateRef.current = next;
    setFeedbackSettings(next.settings);
    setProgress(next);
    AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
  }, []);

  // Refresh once a minute so date-based things (missions, events) roll over.
  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 60_000);
    return () => clearInterval(t);
  }, []);

  const value = useMemo<ProgressContextValue | null>(() => {
    if (!progress) return null;
    const now = new Date();
    const { event, endsAt } = getCurrentEvent(now);
    const today = dateKey(now);
    const claimedToday = progress.daily.lastClaim === today;
    const streakToday = claimedToday
      ? progress.daily.streak
      : progress.daily.lastClaim === yesterdayKey(now)
        ? progress.daily.streak + 1
        : 1;

    return {
      loaded: true,
      progress,
      event,
      eventEndsAt: endsAt,
      todaysMissions: missionsForDay(progress.missions.date || today),
      streakToday,
      canClaimDaily: !claimedToday,
      dailyRewardPreview: dailyReward(streakToday),

      buySkin: (id) => {
        const s = stateRef.current!;
        const skin = SKINS.find((x) => x.id === id);
        if (!skin || s.owned.includes(id) || s.coins < skin.price) return false;
        commit({ ...s, coins: s.coins - skin.price, owned: [...s.owned, id] });
        return true;
      },

      recordRun: (run) => {
        const s = rolloverMissions(stateRef.current!, dateKey());
        const { event: ev } = getCurrentEvent();
        const coins = coinsForRun(run, ev.coinMult);

        const lifetime: Lifetime = {
          runs: s.lifetime.runs + (run.mode === 'arena' ? 1 : 0),
          classicRuns: s.lifetime.classicRuns + (run.mode === 'classic' ? 1 : 0),
          bestLength: Math.max(s.lifetime.bestLength, run.length),
          bestSurvival: Math.max(s.lifetime.bestSurvival, run.survivalSeconds),
          totalKills: s.lifetime.totalKills + run.kills,
          bossKills: s.lifetime.bossKills + run.bossKills,
          orbsEaten: s.lifetime.orbsEaten + run.orbsEaten,
          boostSeconds: s.lifetime.boostSeconds + run.boostSeconds,
          coinsEarned: s.lifetime.coinsEarned + coins,
        };

        // Mission progress (only for today's set).
        const missionProgress = { ...s.missions.progress };
        for (const m of missionsForDay(s.missions.date)) {
          const v = metricValue(m.metric, run);
          missionProgress[m.id] =
            m.agg === 'max'
              ? Math.max(missionProgress[m.id] ?? 0, v)
              : (missionProgress[m.id] ?? 0) + v;
        }

        // Achievements: unlock any newly satisfied ones.
        const streak = s.daily.streak;
        const newly = ACHIEVEMENTS.filter(
          (a) => !s.achievements.includes(a.id) && (() => {
            const [cur, target] = a.progress(lifetime, streak);
            return cur >= target;
          })()
        );

        const next: Progress = {
          ...s,
          coins: s.coins + coins,
          lifetime,
          missions: { ...s.missions, progress: missionProgress },
          achievements: [...s.achievements, ...newly.map((a) => a.id)],
        };
        commit(next);
        return { coins, newAchievements: newly };
      },

      claimDaily: () => {
        const s = rolloverMissions(stateRef.current!, dateKey());
        const today = dateKey();
        if (s.daily.lastClaim === today) return 0;
        const streak = s.daily.lastClaim === yesterdayKey() ? s.daily.streak + 1 : 1;
        const reward = dailyReward(streak);
        commit({
          ...s,
          coins: s.coins + reward,
          daily: { lastClaim: today, streak },
          lifetime: { ...s.lifetime, coinsEarned: s.lifetime.coinsEarned + reward },
        });
        return reward;
      },

      claimMission: (id) => {
        const s = stateRef.current!;
        const mission = missionsForDay(s.missions.date).find((m) => m.id === id);
        if (!mission || s.missions.claimed.includes(id)) return 0;
        if ((s.missions.progress[id] ?? 0) < mission.target) return 0;
        commit({
          ...s,
          coins: s.coins + mission.reward,
          lifetime: { ...s.lifetime, coinsEarned: s.lifetime.coinsEarned + mission.reward },
          missions: { ...s.missions, claimed: [...s.missions.claimed, id] },
        });
        return mission.reward;
      },

      claimAchievement: (id) => {
        const s = stateRef.current!;
        const a = ACHIEVEMENTS.find((x) => x.id === id);
        if (!a || !s.achievements.includes(id) || s.achievementsClaimed.includes(id)) return 0;
        commit({
          ...s,
          coins: s.coins + a.reward,
          lifetime: { ...s.lifetime, coinsEarned: s.lifetime.coinsEarned + a.reward },
          achievementsClaimed: [...s.achievementsClaimed, id],
        });
        return a.reward;
      },

      updateSettings: (patch) => {
        const s = stateRef.current!;
        commit({ ...s, settings: { ...s.settings, ...patch } });
      },

      markTutorialSeen: () => {
        const s = stateRef.current!;
        if (!s.tutorialSeen) commit({ ...s, tutorialSeen: true });
      },

      buyFace: (id) => {
        const s = stateRef.current!;
        const face = FACES.find((f) => f.id === id);
        if (!face || s.ownedFaces.includes(id) || s.coins < face.price) return false;
        commit({ ...s, coins: s.coins - face.price, ownedFaces: [...s.ownedFaces, id] });
        return true;
      },

      buyBackground: (id) => {
        const s = stateRef.current!;
        const bg = BACKGROUNDS.find((b) => b.id === id);
        if (!bg || s.ownedBackgrounds.includes(id) || s.coins < bg.price) return false;
        commit({ ...s, coins: s.coins - bg.price, ownedBackgrounds: [...s.ownedBackgrounds, id] });
        return true;
      },

      equipFace: (id) => {
        const s = stateRef.current!;
        if (s.ownedFaces.includes(id)) commit({ ...s, equippedFace: id });
      },

      equipBackground: (id) => {
        const s = stateRef.current!;
        if (s.ownedBackgrounds.includes(id)) commit({ ...s, equippedBackground: id });
      },

      replayTutorial: () => {
        const s = stateRef.current!;
        commit({ ...s, tutorialSeen: false });
      },

      resetProgress: () => {
        commit(freshProgress(0));
      },
    };
    // `tick` forces recomputation of date-based values.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [progress, tick, commit]);

  if (!value) return null;
  return <ProgressContext.Provider value={value}>{children}</ProgressContext.Provider>;
}

export function useProgress(): ProgressContextValue {
  const ctx = useContext(ProgressContext);
  if (!ctx) throw new Error('useProgress must be used inside ProgressProvider');
  return ctx;
}
