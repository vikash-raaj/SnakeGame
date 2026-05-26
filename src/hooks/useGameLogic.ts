import { useRef, useState, useCallback, useEffect } from 'react';
import {
  Point,
  Direction,
  GameState,
  PowerUpItem,
  ActivePowerUp,
  PowerUpType,
} from '../utils/types';
import {
  GRID_COLS,
  GRID_ROWS,
  BASE_SPEED,
  SPEED_BOOST_MULTIPLIER,
  SCORE_PER_FOOD,
  POWER_UP_SPAWN_CHANCE,
  POWER_UP_DURATION_SPEED,
  POWER_UP_DURATION_MULTIPLIER,
} from '../utils/constants';

const INITIAL_SNAKE: Point[] = [
  { x: 10, y: 12 },
  { x: 10, y: 13 },
  { x: 10, y: 14 },
];

function randomPoint(exclude: Point[]): Point {
  let p: Point;
  do {
    p = {
      x: Math.floor(Math.random() * GRID_COLS),
      y: Math.floor(Math.random() * GRID_ROWS),
    };
  } while (exclude.some((e) => e.x === p.x && e.y === p.y));
  return p;
}

function randomPowerUpType(): PowerUpType {
  const types: PowerUpType[] = ['SPEED', 'MULTIPLIER', 'SHIELD'];
  return types[Math.floor(Math.random() * types.length)];
}

export function useGameLogic() {
  const [gameState, setGameState] = useState<GameState>('IDLE');
  const [snake, setSnake] = useState<Point[]>(INITIAL_SNAKE);
  const [food, setFood] = useState<Point>({ x: 5, y: 5 });
  const [powerUp, setPowerUp] = useState<PowerUpItem | null>(null);
  const [activePowerUps, setActivePowerUps] = useState<ActivePowerUp[]>([]);
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(0);

  const directionRef = useRef<Direction>('UP');
  const nextDirectionRef = useRef<Direction>('UP');
  const snakeRef = useRef<Point[]>(INITIAL_SNAKE);
  const foodRef = useRef<Point>({ x: 5, y: 5 });
  const powerUpRef = useRef<PowerUpItem | null>(null);
  const activePowerUpsRef = useRef<ActivePowerUp[]>([]);
  const scoreRef = useRef(0);
  const shieldActiveRef = useRef(false);
  const gameLoopRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const gameStateRef = useRef<GameState>('IDLE');

  const getSpeed = useCallback(() => {
    const hasSpeed = activePowerUpsRef.current.some((p) => p.type === 'SPEED');
    return hasSpeed ? BASE_SPEED * SPEED_BOOST_MULTIPLIER : BASE_SPEED;
  }, []);

  const getScoreMultiplier = useCallback(() => {
    return activePowerUpsRef.current.some((p) => p.type === 'MULTIPLIER') ? 2 : 1;
  }, []);

  const spawnFood = useCallback((excludePoints: Point[]) => {
    const newFood = randomPoint(excludePoints);
    foodRef.current = newFood;
    setFood(newFood);
  }, []);

  const maybeSpawnPowerUp = useCallback((excludePoints: Point[]) => {
    if (powerUpRef.current) return;
    if (Math.random() < POWER_UP_SPAWN_CHANCE) {
      const newPU: PowerUpItem = {
        point: randomPoint(excludePoints),
        type: randomPowerUpType(),
      };
      powerUpRef.current = newPU;
      setPowerUp(newPU);
    }
  }, []);

  const tick = useCallback(() => {
    if (gameStateRef.current !== 'PLAYING') return;

    // Expire power-ups
    const now = Date.now();
    const stillActive = activePowerUpsRef.current.filter((p) => p.expiresAt > now);
    if (stillActive.length !== activePowerUpsRef.current.length) {
      activePowerUpsRef.current = stillActive;
      shieldActiveRef.current = stillActive.some((p) => p.type === 'SHIELD');
      setActivePowerUps([...stillActive]);
    }

    // Move snake
    directionRef.current = nextDirectionRef.current;
    const head = snakeRef.current[0];
    let newHead: Point;

    switch (directionRef.current) {
      case 'UP':    newHead = { x: head.x, y: head.y - 1 }; break;
      case 'DOWN':  newHead = { x: head.x, y: head.y + 1 }; break;
      case 'LEFT':  newHead = { x: head.x - 1, y: head.y }; break;
      case 'RIGHT': newHead = { x: head.x + 1, y: head.y }; break;
    }

    // Wall collision
    const hitWall =
      newHead.x < 0 || newHead.x >= GRID_COLS ||
      newHead.y < 0 || newHead.y >= GRID_ROWS;

    // Self collision (skip tail tip since it will move)
    const hitSelf = snakeRef.current
      .slice(0, -1)
      .some((s) => s.x === newHead.x && s.y === newHead.y);

    if (hitWall || hitSelf) {
      if (shieldActiveRef.current) {
        // Shield absorbs one hit
        shieldActiveRef.current = false;
        const withoutShield = activePowerUpsRef.current.filter((p) => p.type !== 'SHIELD');
        activePowerUpsRef.current = withoutShield;
        setActivePowerUps([...withoutShield]);
        // Reverse direction to avoid immediate re-collision
        const reverseMap: Record<Direction, Direction> = {
          UP: 'DOWN', DOWN: 'UP', LEFT: 'RIGHT', RIGHT: 'LEFT',
        };
        nextDirectionRef.current = reverseMap[directionRef.current];
        scheduleNextTick();
        return;
      }
      endGame();
      return;
    }

    let newSnake = [newHead, ...snakeRef.current];

    // Check food collision
    const atFood = newHead.x === foodRef.current.x && newHead.y === foodRef.current.y;
    if (!atFood) {
      newSnake = newSnake.slice(0, -1);
    } else {
      const gained = SCORE_PER_FOOD * getScoreMultiplier();
      scoreRef.current += gained;
      setScore(scoreRef.current);
      spawnFood(newSnake);
      maybeSpawnPowerUp(newSnake);
    }

    // Check power-up collision
    const pu = powerUpRef.current;
    if (pu && newHead.x === pu.point.x && newHead.y === pu.point.y) {
      powerUpRef.current = null;
      setPowerUp(null);
      const duration =
        pu.type === 'SPEED' ? POWER_UP_DURATION_SPEED :
        pu.type === 'MULTIPLIER' ? POWER_UP_DURATION_MULTIPLIER :
        999999999; // shield lasts until hit
      const newActive: ActivePowerUp = { type: pu.type, expiresAt: Date.now() + duration };
      if (pu.type === 'SHIELD') shieldActiveRef.current = true;
      activePowerUpsRef.current = [
        ...activePowerUpsRef.current.filter((p) => p.type !== pu.type),
        newActive,
      ];
      setActivePowerUps([...activePowerUpsRef.current]);
    }

    snakeRef.current = newSnake;
    setSnake([...newSnake]);
    scheduleNextTick();
  }, [getScoreMultiplier, spawnFood, maybeSpawnPowerUp]);

  const scheduleNextTick = useCallback(() => {
    if (gameLoopRef.current) clearTimeout(gameLoopRef.current);
    gameLoopRef.current = setTimeout(tick, getSpeed());
  }, [tick, getSpeed]);

  const endGame = useCallback(() => {
    if (gameLoopRef.current) clearTimeout(gameLoopRef.current);
    gameStateRef.current = 'GAME_OVER';
    setGameState('GAME_OVER');
    if (scoreRef.current > highScore) {
      setHighScore(scoreRef.current);
    }
  }, [highScore]);

  const startGame = useCallback(() => {
    if (gameLoopRef.current) clearTimeout(gameLoopRef.current);

    const initialSnake = INITIAL_SNAKE;
    snakeRef.current = initialSnake;
    foodRef.current = randomPoint(initialSnake);
    powerUpRef.current = null;
    activePowerUpsRef.current = [];
    shieldActiveRef.current = false;
    scoreRef.current = 0;
    nextDirectionRef.current = 'UP';
    directionRef.current = 'UP';

    setSnake(initialSnake);
    setFood(foodRef.current);
    setPowerUp(null);
    setActivePowerUps([]);
    setScore(0);
    gameStateRef.current = 'PLAYING';
    setGameState('PLAYING');

    gameLoopRef.current = setTimeout(tick, BASE_SPEED);
  }, [tick]);

  const pauseGame = useCallback(() => {
    if (gameStateRef.current === 'PLAYING') {
      if (gameLoopRef.current) clearTimeout(gameLoopRef.current);
      gameStateRef.current = 'PAUSED';
      setGameState('PAUSED');
    } else if (gameStateRef.current === 'PAUSED') {
      gameStateRef.current = 'PLAYING';
      setGameState('PLAYING');
      scheduleNextTick();
    }
  }, [scheduleNextTick]);

  const changeDirection = useCallback((dir: Direction) => {
    const opposites: Record<Direction, Direction> = {
      UP: 'DOWN', DOWN: 'UP', LEFT: 'RIGHT', RIGHT: 'LEFT',
    };
    if (dir !== opposites[directionRef.current]) {
      nextDirectionRef.current = dir;
    }
  }, []);

  useEffect(() => {
    return () => {
      if (gameLoopRef.current) clearTimeout(gameLoopRef.current);
    };
  }, []);

  return {
    gameState,
    snake,
    food,
    powerUp,
    activePowerUps,
    score,
    highScore,
    setHighScore,
    startGame,
    pauseGame,
    changeDirection,
  };
}
