export type Point = { x: number; y: number };

export type Direction = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';

export type PowerUpType = 'SPEED' | 'MULTIPLIER' | 'SHIELD';

export type GameState = 'IDLE' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export interface PowerUpItem {
  point: Point;
  type: PowerUpType;
}

export interface ActivePowerUp {
  type: PowerUpType;
  expiresAt: number;
}

export interface Skin {
  id: string;
  name: string;
  bodyColor: string;
  headColor: string;
  eyeColor: string;
  emoji: string;
  price: number; // coins; 0 = free
  season?: { label: string; months: number[] }; // shown only in these months (1-12)
  pattern?: 'solid' | 'ribbed' | 'striped'; // body texture
  accent?: string; // second colour for striped bodies
}

export interface LeaderboardEntry {
  id: string;
  score: number;
  skinId: string;
  date: string;
}
