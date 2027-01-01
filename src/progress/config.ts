// Pure rules for progression: events, missions, achievements, rewards.
// No React or storage here.

export interface RunResult {
  mode: 'arena' | 'classic';
  length: number; // final length (arena) or score (classic)
  kills: number;
  bossKills: number;
  orbsEaten: number;
  boostSeconds: number;
  survivalSeconds: number;
}

export interface Lifetime {
  runs: number;
  classicRuns: number;
  bestLength: number;
  bestSurvival: number;
  totalKills: number;
  bossKills: number;
  orbsEaten: number;
  boostSeconds: number;
  coinsEarned: number;
}

export const EMPTY_LIFETIME: Lifetime = {
  runs: 0,
  classicRuns: 0,
  bestLength: 0,
  bestSurvival: 0,
  totalKills: 0,
  bossKills: 0,
  orbsEaten: 0,
  boostSeconds: 0,
  coinsEarned: 0,
};

// ---------- weekly live events ----------

export interface LiveEvent {
  id: string;
  name: string;
  description: string;
  orbMult: number; // multiplier on orb length gain
  bossIntervalSec: number; // seconds between boss spawns
  boostCostMult: number; // multiplier on boost mass cost
  coinMult: number; // multiplier on coins earned
  botCount: number;
}

const EVENTS: LiveEvent[] = [
  {
    id: 'golden',
    name: 'Golden Hour',
    description: 'Orbs are worth double. Coins x1.5.',
    orbMult: 2,
    bossIntervalSec: 90,
    boostCostMult: 1,
    coinMult: 1.5,
    botCount: 10,
  },
  {
    id: 'bossrush',
    name: 'Boss Rush',
    description: 'Boss snakes arrive every 45s. Coins x1.25.',
    orbMult: 1,
    bossIntervalSec: 45,
    boostCostMult: 1,
    coinMult: 1.25,
    botCount: 10,
  },
  {
    id: 'frenzy',
    name: 'Boost Frenzy',
    description: 'Boosting costs half as much.',
    orbMult: 1,
    bossIntervalSec: 90,
    boostCostMult: 0.5,
    coinMult: 1,
    botCount: 10,
  },
  {
    id: 'doublecoins',
    name: 'Double Coins',
    description: 'Every coin is doubled this week.',
    orbMult: 1,
    bossIntervalSec: 90,
    boostCostMult: 1,
    coinMult: 2,
    botCount: 10,
  },
  {
    id: 'calm',
    name: 'Calm Waters',
    description: 'Fewer snakes in the arena.',
    orbMult: 1,
    bossIntervalSec: 120,
    boostCostMult: 1,
    coinMult: 1,
    botCount: 5,
  },
];

const DAY_MS = 24 * 60 * 60 * 1000;

/** Events rotate every ISO-style week (Monday 00:00 UTC boundary). */
export function getCurrentEvent(now: Date = new Date()): { event: LiveEvent; endsAt: number } {
  const msPerWeek = 7 * DAY_MS;
  const epoch = Date.UTC(1970, 0, 5); // a Monday
  const weekIndex = Math.floor((now.getTime() - epoch) / msPerWeek);
  const event = EVENTS[((weekIndex % EVENTS.length) + EVENTS.length) % EVENTS.length];
  const endsAt = epoch + (weekIndex + 1) * msPerWeek;
  return { event, endsAt };
}

// ---------- dates ----------

export function dateKey(d: Date = new Date()): string {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

export function yesterdayKey(d: Date = new Date()): string {
  return dateKey(new Date(d.getTime() - DAY_MS));
}

// ---------- daily login reward ----------

/** Streak-based reward. Day 7 of a streak adds a bonus. */
export function dailyReward(streak: number): number {
  const base = Math.min(20 + (streak - 1) * 10, 150);
  return streak % 7 === 0 ? base + 100 : base;
}

// ---------- missions ----------

export type MissionMetric = 'orbs' | 'kills' | 'games' | 'length' | 'boost' | 'boss' | 'survive' | 'classic';

export interface Mission {
  id: string;
  title: string;
  metric: MissionMetric;
  target: number;
  reward: number;
  /** 'max' missions track the best single run; 'sum' missions add up across runs. */
  agg: 'sum' | 'max';
}

export const MISSION_POOL: Mission[] = [
  { id: 'orbs100', title: 'Eat 100 orbs', metric: 'orbs', target: 100, reward: 40, agg: 'sum' },
  { id: 'orbs250', title: 'Eat 250 orbs', metric: 'orbs', target: 250, reward: 90, agg: 'sum' },
  { id: 'kills3', title: 'Eliminate 3 snakes', metric: 'kills', target: 3, reward: 50, agg: 'sum' },
  { id: 'kills8', title: 'Eliminate 8 snakes', metric: 'kills', target: 8, reward: 120, agg: 'sum' },
  { id: 'games3', title: 'Play 3 Arena games', metric: 'games', target: 3, reward: 35, agg: 'sum' },
  { id: 'len60', title: 'Reach length 60 in one run', metric: 'length', target: 60, reward: 60, agg: 'max' },
  { id: 'len120', title: 'Reach length 120 in one run', metric: 'length', target: 120, reward: 110, agg: 'max' },
  { id: 'boost30', title: 'Boost for 30 seconds total', metric: 'boost', target: 30, reward: 50, agg: 'sum' },
  { id: 'boss1', title: 'Defeat a boss snake', metric: 'boss', target: 1, reward: 100, agg: 'sum' },
  { id: 'survive90', title: 'Survive 90 seconds in one run', metric: 'survive', target: 90, reward: 70, agg: 'max' },
  { id: 'classic2', title: 'Play 2 Classic games', metric: 'classic', target: 2, reward: 30, agg: 'sum' },
];

/** Picks 3 missions for a given day, deterministically, so every player gets the same set. */
export function missionsForDay(key: string): Mission[] {
  let seed = 0;
  for (let i = 0; i < key.length; i++) seed = (seed * 31 + key.charCodeAt(i)) >>> 0;
  const rand = () => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let t = seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const pool = [...MISSION_POOL];
  const picked: Mission[] = [];
  while (picked.length < 3 && pool.length) {
    picked.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]);
  }
  return picked;
}

/** How much a single run adds to a mission metric. */
export function metricValue(metric: MissionMetric, run: RunResult): number {
  switch (metric) {
    case 'orbs': return run.orbsEaten;
    case 'kills': return run.kills;
    case 'games': return 1;
    case 'length': return run.length;
    case 'boost': return run.boostSeconds;
    case 'boss': return run.bossKills;
    case 'survive': return run.survivalSeconds;
    case 'classic': return run.mode === 'classic' ? 1 : 0;
  }
}

// ---------- achievements ----------

export interface Achievement {
  id: string;
  title: string;
  description: string;
  reward: number;
  /** Returns [current, target] for the progress bar. */
  progress: (lt: Lifetime, streak: number) => [number, number];
}

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'first', title: 'First Bite', description: 'Finish your first run', reward: 20,
    progress: (lt) => [lt.runs, 1] },
  { id: 'len50', title: 'Growing Up', description: 'Reach length 50', reward: 50,
    progress: (lt) => [lt.bestLength, 50] },
  { id: 'len150', title: 'Giant', description: 'Reach length 150', reward: 150,
    progress: (lt) => [lt.bestLength, 150] },
  { id: 'len400', title: 'Colossus', description: 'Reach length 400', reward: 400,
    progress: (lt) => [lt.bestLength, 400] },
  { id: 'kills10', title: 'Hunter', description: 'Eliminate 10 snakes in total', reward: 80,
    progress: (lt) => [lt.totalKills, 10] },
  { id: 'kills100', title: 'Apex Predator', description: 'Eliminate 100 snakes in total', reward: 300,
    progress: (lt) => [lt.totalKills, 100] },
  { id: 'boss1', title: 'Giant Slayer', description: 'Defeat a boss snake', reward: 100,
    progress: (lt) => [lt.bossKills, 1] },
  { id: 'boss10', title: 'Boss Hunter', description: 'Defeat 10 boss snakes', reward: 400,
    progress: (lt) => [lt.bossKills, 10] },
  { id: 'orbs1000', title: 'Glutton', description: 'Eat 1,000 orbs', reward: 100,
    progress: (lt) => [lt.orbsEaten, 1000] },
  { id: 'orbs10000', title: 'Bottomless', description: 'Eat 10,000 orbs', reward: 500,
    progress: (lt) => [lt.orbsEaten, 10000] },
  { id: 'boost60', title: 'Speed Demon', description: 'Boost for 60 seconds in total', reward: 80,
    progress: (lt) => [Math.floor(lt.boostSeconds), 60] },
  { id: 'survive2', title: 'Survivor', description: 'Survive 2 minutes in one run', reward: 150,
    progress: (lt) => [Math.floor(lt.bestSurvival), 120] },
  { id: 'classic10', title: 'Classicist', description: 'Play 10 Classic games', reward: 100,
    progress: (lt) => [lt.classicRuns, 10] },
  { id: 'streak7', title: 'Loyal Snake', description: 'Claim a 7-day login streak', reward: 200,
    progress: (_lt, streak) => [streak, 7] },
  { id: 'rich', title: 'Treasure Hoard', description: 'Earn 5,000 coins in total', reward: 200,
    progress: (lt) => [lt.coinsEarned, 5000] },
];

// ---------- run rewards ----------

/** Coins for one finished run, including live-event multipliers. */
export function coinsForRun(run: RunResult, coinMult: number): number {
  const base =
    run.mode === 'arena'
      ? Math.floor(run.length / 2) + run.kills * 10 + run.bossKills * 50
      : Math.floor(run.length / 20);
  return Math.round(base * coinMult);
}
