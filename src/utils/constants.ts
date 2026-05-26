import { Dimensions } from 'react-native';
import { Skin } from './types';

const { width } = Dimensions.get('window');

export const GRID_COLS = 20;
export const GRID_ROWS = 25;
export const BOARD_PADDING = 12;
export const CELL_SIZE = Math.floor((width - BOARD_PADDING * 2) / GRID_COLS);
export const BOARD_WIDTH = CELL_SIZE * GRID_COLS;
export const BOARD_HEIGHT = CELL_SIZE * GRID_ROWS;

export const BASE_SPEED = 160;
export const SPEED_BOOST_MULTIPLIER = 0.55;
export const SCORE_PER_FOOD = 10;
export const POWER_UP_SPAWN_CHANCE = 0.25;
export const POWER_UP_DURATION_SPEED = 5000;
export const POWER_UP_DURATION_MULTIPLIER = 8000;

export const COLORS = {
  background: '#0D0D1A',
  board: '#111128',
  gridLine: '#1A1A35',
  food: '#FF4757',
  foodGlow: '#FF6B7A',
  powerUpSpeed: '#FFD700',
  powerUpMultiplier: '#00CEC9',
  powerUpShield: '#A29BFE',
  scoreText: '#FFFFFF',
  hudBg: '#1A1A35',
};

export const SKINS: Skin[] = [
  {
    id: 'classic',
    name: 'Classic',
    bodyColor: '#2ECC71',
    headColor: '#27AE60',
    eyeColor: '#FFFFFF',
    emoji: '🐍',
    unlockScore: 0,
  },
  {
    id: 'fire',
    name: 'Fire',
    bodyColor: '#E74C3C',
    headColor: '#C0392B',
    eyeColor: '#FFD700',
    emoji: '🔥',
    unlockScore: 50,
  },
  {
    id: 'ocean',
    name: 'Ocean',
    bodyColor: '#3498DB',
    headColor: '#2980B9',
    eyeColor: '#FFFFFF',
    emoji: '🌊',
    unlockScore: 100,
  },
  {
    id: 'galaxy',
    name: 'Galaxy',
    bodyColor: '#9B59B6',
    headColor: '#8E44AD',
    eyeColor: '#00CEC9',
    emoji: '🌌',
    unlockScore: 200,
  },
  {
    id: 'neon',
    name: 'Neon',
    bodyColor: '#00FF88',
    headColor: '#00CC6A',
    eyeColor: '#FF00FF',
    emoji: '⚡',
    unlockScore: 350,
  },
];

export const POWER_UP_CONFIG = {
  SPEED: { emoji: '⚡', color: '#FFD700', label: 'Speed Boost' },
  MULTIPLIER: { emoji: '✨', color: '#00CEC9', label: '2x Score' },
  SHIELD: { emoji: '🛡️', color: '#A29BFE', label: 'Shield' },
};
