import React, { useRef, useCallback } from 'react';
import {
  View,
  PanResponder,
  StyleSheet,
  Text,
} from 'react-native';
import { Point, PowerUpItem, Skin } from '../utils/types';
import {
  CELL_SIZE,
  BOARD_WIDTH,
  BOARD_HEIGHT,
  GRID_COLS,
  GRID_ROWS,
  COLORS,
  POWER_UP_CONFIG,
} from '../utils/constants';
import { Direction } from '../utils/types';

interface Props {
  snake: Point[];
  food: Point;
  powerUp: PowerUpItem | null;
  skin: Skin;
  onSwipe: (dir: Direction) => void;
  isPaused: boolean;
}

export default function GameBoard({ snake, food, powerUp, skin, onSwipe, isPaused }: Props) {
  const swipeThreshold = 10;
  const startRef = useRef<{ x: number; y: number } | null>(null);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (e) => {
        startRef.current = {
          x: e.nativeEvent.pageX,
          y: e.nativeEvent.pageY,
        };
      },
      onPanResponderRelease: (e) => {
        if (!startRef.current) return;
        const dx = e.nativeEvent.pageX - startRef.current.x;
        const dy = e.nativeEvent.pageY - startRef.current.y;
        if (Math.abs(dx) < swipeThreshold && Math.abs(dy) < swipeThreshold) return;

        if (Math.abs(dx) > Math.abs(dy)) {
          onSwipe(dx > 0 ? 'RIGHT' : 'LEFT');
        } else {
          onSwipe(dy > 0 ? 'DOWN' : 'UP');
        }
        startRef.current = null;
      },
    })
  ).current;

  const snakeSet = new Set(snake.map((p) => `${p.x},${p.y}`));
  const headKey = snake[0] ? `${snake[0].x},${snake[0].y}` : '';

  const renderCells = useCallback(() => {
    const cells: React.ReactElement[] = [];

    // Snake body
    snake.forEach((seg, i) => {
      const isHead = i === 0;
      const isTail = i === snake.length - 1;
      const progress = i / (snake.length - 1 || 1);
      const opacity = 1 - progress * 0.35;

      cells.push(
        <View
          key={`s-${i}`}
          style={[
            styles.cell,
            {
              left: seg.x * CELL_SIZE,
              top: seg.y * CELL_SIZE,
              backgroundColor: isHead ? skin.headColor : skin.bodyColor,
              opacity,
              borderRadius: isHead ? CELL_SIZE * 0.35 : isTail ? CELL_SIZE * 0.3 : CELL_SIZE * 0.2,
              width: isHead ? CELL_SIZE - 1 : CELL_SIZE - 2,
              height: isHead ? CELL_SIZE - 1 : CELL_SIZE - 2,
              margin: isHead ? 0.5 : 1,
            },
          ]}
        >
          {isHead && (
            <View style={styles.eyeRow}>
              <View style={[styles.eye, { backgroundColor: skin.eyeColor }]} />
              <View style={[styles.eye, { backgroundColor: skin.eyeColor }]} />
            </View>
          )}
        </View>
      );
    });

    // Food
    cells.push(
      <View
        key="food"
        style={[
          styles.cell,
          styles.food,
          {
            left: food.x * CELL_SIZE + 1,
            top: food.y * CELL_SIZE + 1,
          },
        ]}
      >
        <Text style={styles.foodEmoji}>🍎</Text>
      </View>
    );

    // Power-up
    if (powerUp) {
      const cfg = POWER_UP_CONFIG[powerUp.type];
      cells.push(
        <View
          key="powerup"
          style={[
            styles.cell,
            {
              left: powerUp.point.x * CELL_SIZE + 1,
              top: powerUp.point.y * CELL_SIZE + 1,
              backgroundColor: cfg.color + '33',
              borderWidth: 1,
              borderColor: cfg.color,
              borderRadius: CELL_SIZE * 0.3,
              width: CELL_SIZE - 2,
              height: CELL_SIZE - 2,
              justifyContent: 'center',
              alignItems: 'center',
            },
          ]}
        >
          <Text style={{ fontSize: CELL_SIZE * 0.55 }}>{cfg.emoji}</Text>
        </View>
      );
    }

    return cells;
  }, [snake, food, powerUp, skin]);

  return (
    <View {...panResponder.panHandlers} style={styles.board}>
      {isPaused && (
        <View style={styles.pauseOverlay}>
          <Text style={styles.pauseText}>PAUSED</Text>
        </View>
      )}
      {renderCells()}
    </View>
  );
}

const styles = StyleSheet.create({
  board: {
    width: BOARD_WIDTH,
    height: BOARD_HEIGHT,
    backgroundColor: COLORS.board,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.gridLine,
  },
  cell: {
    position: 'absolute',
    width: CELL_SIZE - 2,
    height: CELL_SIZE - 2,
  },
  food: {
    width: CELL_SIZE - 2,
    height: CELL_SIZE - 2,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  foodEmoji: {
    fontSize: CELL_SIZE * 0.65,
  },
  eyeRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingHorizontal: 2,
    marginTop: 2,
  },
  eye: {
    width: 3,
    height: 3,
    borderRadius: 2,
  },
  pauseOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 100,
  },
  pauseText: {
    color: '#FFFFFF',
    fontSize: 32,
    fontWeight: '900',
    letterSpacing: 6,
  },
});
