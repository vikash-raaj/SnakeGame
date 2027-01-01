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
  { id: 'classic', name: 'Classic', bodyColor: '#2ECC71', headColor: '#27AE60', eyeColor: '#FFFFFF', emoji: '🐍', price: 0, pattern: 'ribbed' },
  { id: 'fire', name: 'Fire', bodyColor: '#E74C3C', headColor: '#C0392B', eyeColor: '#FFD700', emoji: '🔥', price: 150, pattern: 'striped', accent: '#FFD700' },
  { id: 'ocean', name: 'Ocean', bodyColor: '#3498DB', headColor: '#2980B9', eyeColor: '#FFFFFF', emoji: '🌊', price: 300, pattern: 'ribbed' },
  { id: 'galaxy', name: 'Galaxy', bodyColor: '#9B59B6', headColor: '#8E44AD', eyeColor: '#00CEC9', emoji: '🌌', price: 500, pattern: 'striped', accent: '#00CEC9' },
  { id: 'neon', name: 'Neon', bodyColor: '#00FF88', headColor: '#00CC6A', eyeColor: '#FF00FF', emoji: '⚡', price: 800, pattern: 'solid' },
  { id: 'gold', name: 'Gold', bodyColor: '#F1C40F', headColor: '#D4AC0D', eyeColor: '#000000', emoji: '👑', price: 1200, pattern: 'ribbed' },
  { id: 'sunset', name: 'Sunset', bodyColor: '#FF7E5F', headColor: '#FEB47B', eyeColor: '#2D3436', emoji: '🌅', price: 400, pattern: 'striped', accent: '#FFF3B0' },
  { id: 'frost', name: 'Frost', bodyColor: '#A8E6FF', headColor: '#74B9FF', eyeColor: '#0984E3', emoji: '❄️', price: 450, pattern: 'ribbed',
    season: { label: 'Winter', months: [12, 1, 2] } },
  { id: 'pumpkin', name: 'Pumpkin', bodyColor: '#FF9F1A', headColor: '#E17055', eyeColor: '#2D3436', emoji: '🎃', price: 450, pattern: 'striped', accent: '#2D3436',
    season: { label: 'Autumn', months: [9, 10, 11] } },
  { id: 'sakura', name: 'Sakura', bodyColor: '#FFB7C5', headColor: '#FF8FAB', eyeColor: '#6D214F', emoji: '🌸', price: 450, pattern: 'striped', accent: '#FFFFFF',
    season: { label: 'Spring', months: [3, 4, 5] } },
  { id: 'beach', name: 'Beach', bodyColor: '#55EFC4', headColor: '#00B894', eyeColor: '#2D3436', emoji: '🏖️', price: 450, pattern: 'ribbed',
    season: { label: 'Summer', months: [6, 7, 8] } },
];

export const POWER_UP_CONFIG = {
  SPEED: { emoji: '⚡', color: '#FFD700', label: 'Speed Boost' },
  MULTIPLIER: { emoji: '✨', color: '#00CEC9', label: '2x Score' },
  SHIELD: { emoji: '🛡️', color: '#A29BFE', label: 'Shield' },
};
