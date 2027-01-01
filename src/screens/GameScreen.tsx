import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../App';
import { useGameLogic } from '../hooks/useGameLogic';
import GameBoard from '../components/GameBoard';
import { COLORS, SKINS, POWER_UP_CONFIG } from '../utils/constants';
import { getSelectedSkin, saveScore, getHighScore } from '../utils/storage';
import { Skin } from '../utils/types';
import { useProgress } from '../progress/store';
import { playFx } from '../feedback';

type Props = {
  navigation: NativeStackNavigationProp<RootStackParamList, 'Game'>;
};

export default function GameScreen({ navigation }: Props) {
  const {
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
  } = useGameLogic();

  const { recordRun } = useProgress();
  const [skin, setSkin] = useState<Skin>(SKINS[0]);
  const lastScoreRef = useRef(0);
  const [showGameOver, setShowGameOver] = useState(false);
  const [savedScore, setSavedScore] = useState(false);

  useEffect(() => {
    const load = async () => {
      const [skinId, hs] = await Promise.all([getSelectedSkin(), getHighScore()]);
      setSkin(SKINS.find((s) => s.id === skinId) ?? SKINS[0]);
      setHighScore(hs);
    };
    load();
  }, []);

  useEffect(() => {
    if (gameState === 'GAME_OVER' && !savedScore) {
      setSavedScore(true);
      setShowGameOver(true);
      playFx('death');
      if (score > 0) {
        saveScore({ score, skinId: skin.id, date: new Date().toLocaleDateString() });
      }
      recordRun({
        mode: 'classic',
        length: score,
        kills: 0,
        bossKills: 0,
        orbsEaten: score / 10,
        boostSeconds: 0,
        survivalSeconds: 0,
      });
    }
  }, [gameState, score, skin.id, savedScore]);

  // Little "munch" sound each time the classic snake eats.
  useEffect(() => {
    if (score > lastScoreRef.current) playFx('eat');
    lastScoreRef.current = score;
  }, [score]);

  const handleStart = useCallback(() => {
    lastScoreRef.current = 0;
    setSavedScore(false);
    setShowGameOver(false);
    startGame();
  }, [startGame]);

  const handleGoHome = useCallback(() => {
    navigation.goBack();
  }, [navigation]);


  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />

      {/* HUD */}
      <View style={styles.hud}>
        <TouchableOpacity onPress={handleGoHome} style={styles.hudBtn}>
          <Text style={styles.hudBtnText}>←</Text>
        </TouchableOpacity>

        <View style={styles.scoreBlock}>
          <Text style={styles.scoreLabel}>SCORE</Text>
          <Text style={styles.scoreValue}>{score}</Text>
        </View>

        <View style={styles.scoreBlock}>
          <Text style={styles.scoreLabel}>BEST</Text>
          <Text style={styles.scoreValue}>{Math.max(score, highScore)}</Text>
        </View>

        <TouchableOpacity
          onPress={pauseGame}
          style={styles.hudBtn}
          disabled={gameState === 'IDLE' || gameState === 'GAME_OVER'}
        >
          <Text style={styles.hudBtnText}>
            {gameState === 'PAUSED' ? '▶' : '⏸'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Active power-ups bar */}
      {activePowerUps.length > 0 && (
        <View style={styles.powerUpBar}>
          {activePowerUps.map((ap) => {
            const cfg = POWER_UP_CONFIG[ap.type];
            return (
              <View key={ap.type} style={[styles.powerUpTag, { borderColor: cfg.color }]}>
                <Text style={styles.powerUpEmoji}>{cfg.emoji}</Text>
                <Text style={[styles.powerUpLabel, { color: cfg.color }]}>{cfg.label}</Text>
              </View>
            );
          })}
        </View>
      )}

      {/* Board */}
      <View style={styles.boardContainer}>
        <GameBoard
          snake={snake}
          food={food}
          powerUp={powerUp}
          skin={skin}
          onSwipe={changeDirection}
          isPaused={gameState === 'PAUSED'}
        />

        {/* Start overlay */}
        {gameState === 'IDLE' && (
          <View style={styles.overlay}>
            <TouchableOpacity style={styles.startBtn} onPress={handleStart}>
              <Text style={styles.startBtnText}>TAP TO START</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* D-pad */}
      <View style={styles.dpad}>
        <TouchableOpacity
          style={[styles.dpadBtn, styles.dpadUp]}
          onPress={() => changeDirection('UP')}
        >
          <Text style={styles.dpadText}>▲</Text>
        </TouchableOpacity>
        <View style={styles.dpadRow}>
          <TouchableOpacity
            style={[styles.dpadBtn, styles.dpadSide]}
            onPress={() => changeDirection('LEFT')}
          >
            <Text style={styles.dpadText}>◀</Text>
          </TouchableOpacity>
          <View style={styles.dpadCenter} />
          <TouchableOpacity
            style={[styles.dpadBtn, styles.dpadSide]}
            onPress={() => changeDirection('RIGHT')}
          >
            <Text style={styles.dpadText}>▶</Text>
          </TouchableOpacity>
        </View>
        <TouchableOpacity
          style={[styles.dpadBtn, styles.dpadDown]}
          onPress={() => changeDirection('DOWN')}
        >
          <Text style={styles.dpadText}>▼</Text>
        </TouchableOpacity>
      </View>

      {/* Game Over Modal */}
      <Modal visible={showGameOver} transparent animationType="fade">
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <Text style={styles.gameOverTitle}>GAME OVER</Text>
            <Text style={styles.gameOverEmoji}>{skin.emoji}</Text>
            <Text style={styles.finalScoreLabel}>YOUR SCORE</Text>
            <Text style={styles.finalScore}>{score}</Text>
            {score >= highScore && score > 0 && (
              <Text style={styles.newHighScore}>🎉 New High Score!</Text>
            )}
            <TouchableOpacity style={styles.playAgainBtn} onPress={handleStart}>
              <Text style={styles.playAgainText}>▶  PLAY AGAIN</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.homeBtn} onPress={handleGoHome}>
              <Text style={styles.homeBtnText}>← Home</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  hud: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  hudBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: COLORS.hudBg,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.gridLine,
  },
  hudBtnText: { color: '#FFF', fontSize: 18, fontWeight: '700' },
  scoreBlock: { alignItems: 'center' },
  scoreLabel: { color: '#666', fontSize: 10, letterSpacing: 2 },
  scoreValue: { color: '#FFF', fontSize: 24, fontWeight: '900' },
  powerUpBar: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    paddingBottom: 8,
    flexWrap: 'wrap',
    paddingHorizontal: 16,
  },
  powerUpTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 4,
    backgroundColor: COLORS.hudBg,
  },
  powerUpEmoji: { fontSize: 14 },
  powerUpLabel: { fontSize: 12, fontWeight: '700' },
  boardContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
    paddingHorizontal: 12,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderRadius: 12,
  },
  startBtn: {
    backgroundColor: '#2ECC71',
    paddingHorizontal: 32,
    paddingVertical: 16,
    borderRadius: 50,
  },
  startBtnText: { color: '#000', fontWeight: '900', fontSize: 18, letterSpacing: 2 },
  dpad: {
    alignItems: 'center',
    paddingBottom: 24,
    paddingTop: 16,
    paddingHorizontal: 24,
    width: '100%',
  },
  dpadRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', width: '100%' },
  dpadBtn: {
    width: 72,
    height: 72,
    backgroundColor: COLORS.hudBg,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    margin: 6,
    borderWidth: 1,
    borderColor: COLORS.gridLine,
  },
  dpadUp: {},
  dpadDown: {},
  dpadSide: {},
  dpadCenter: { width: 100, height: 72, margin: 6 },
  dpadText: { color: '#FFF', fontSize: 24 },
  modalBg: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalCard: {
    backgroundColor: COLORS.hudBg,
    borderRadius: 24,
    padding: 32,
    alignItems: 'center',
    width: '80%',
    borderWidth: 1,
    borderColor: COLORS.gridLine,
    gap: 10,
  },
  gameOverTitle: {
    color: '#FF4757',
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: 4,
  },
  gameOverEmoji: { fontSize: 48 },
  finalScoreLabel: { color: '#666', fontSize: 11, letterSpacing: 3 },
  finalScore: { color: '#FFF', fontSize: 48, fontWeight: '900' },
  newHighScore: { color: '#FFD700', fontSize: 16, fontWeight: '700' },
  playAgainBtn: {
    backgroundColor: '#2ECC71',
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 36,
    width: '100%',
    alignItems: 'center',
    marginTop: 8,
  },
  playAgainText: { color: '#000', fontWeight: '900', fontSize: 16, letterSpacing: 1 },
  homeBtn: { paddingVertical: 10 },
  homeBtnText: { color: '#888', fontSize: 14 },
});
