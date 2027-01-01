import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Pressable,
  StyleSheet,
  StatusBar,
  Modal,
  PanResponder,
  LayoutChangeEvent,
} from 'react-native';
import Svg, { Circle, Line, Rect, Text as SvgText } from 'react-native-svg';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../App';
import { COLORS, SKINS } from '../utils/constants';
import { getSelectedSkin, saveScore } from '../utils/storage';
import { Skin } from '../utils/types';
import { useProgress, RunOutcome } from '../progress/store';
import { Achievement, RunResult } from '../progress/config';
import { useArena } from '../arena/useArena';
import {
  ArenaOptions,
  Snake,
  Vec,
  WORLD_SIZE,
  radiusOf,
} from '../arena/world';
import { playFx } from '../feedback';

type Props = {
  navigation: NativeStackNavigationProp<RootStackParamList, 'Arena'>;
};

const GRID_STEP = 150;
const MINIMAP_SIZE = 90;
const SENSITIVITY = { low: 0.6, normal: 1, high: 1.5 } as const;

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export default function ArenaScreen({ navigation }: Props) {
  const [skin, setSkin] = useState<Skin | null>(null);

  useEffect(() => {
    getSelectedSkin().then((id) => {
      setSkin(SKINS.find((s) => s.id === id) ?? SKINS[0]);
    });
  }, []);

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
      {skin ? <ArenaGame skin={skin} onExit={() => navigation.goBack()} /> : null}
    </SafeAreaView>
  );
}

function ArenaGame({ skin, onExit }: { skin: Skin; onExit: () => void }) {
  const { progress, event, recordRun, markTutorialSeen } = useProgress();

  const style = useMemo(
    () => ({ body: skin.bodyColor, head: skin.headColor, eye: skin.eyeColor }),
    [skin]
  );
  const options: ArenaOptions = {
    orbMult: event.orbMult,
    bossIntervalSec: event.bossIntervalSec,
    boostCostMult: event.boostCostMult,
    botCount: event.botCount,
    turnMult: SENSITIVITY[progress.settings.sensitivity],
  };
  const { snap, aim, setBoost, togglePause, restart } = useArena(style, 'You', options);

  const [size, setSize] = useState({ w: 0, h: 0 });
  const [outcome, setOutcome] = useState<RunOutcome | null>(null);
  const [showTutorial, setShowTutorial] = useState(!progress.tutorialSeen);
  const areaRef = useRef<View>(null);
  const centerRef = useRef({ x: 0, y: 0 });
  const savedRef = useRef(false);

  // Touch anywhere on the field to steer toward that point (the head is always
  // drawn at the centre of the field, so the touch offset is the heading).
  const aimAt = (px: number, py: number) => {
    const dx = px - centerRef.current.x;
    const dy = py - centerRef.current.y;
    if (Math.hypot(dx, dy) < 8) return;
    aim(Math.atan2(dy, dx));
  };
  const aimRef = useRef(aimAt);
  aimRef.current = aimAt;

  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (_e, g) => aimRef.current(g.x0, g.y0),
        onPanResponderMove: (_e, g) => aimRef.current(g.moveX, g.moveY),
      }),
    []
  );

  const measure = () => {
    areaRef.current?.measureInWindow((x, y, w, h) => {
      centerRef.current = { x: x + w / 2, y: y + h / 2 };
    });
  };

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setSize({ w: width, h: height });
    measure();
  };

  // Record the run once when the player is eliminated.
  useEffect(() => {
    if (snap?.over && !savedRef.current) {
      savedRef.current = true;
      const run: RunResult = {
        mode: 'arena',
        length: snap.length,
        kills: snap.kills,
        bossKills: snap.stats.bossKills,
        orbsEaten: snap.stats.orbsEaten,
        boostSeconds: Math.round(snap.stats.boostSeconds),
        survivalSeconds: Math.floor(snap.time),
      };
      setOutcome(recordRun(run));
      saveScore({ score: snap.length, skinId: skin.id, date: new Date().toLocaleDateString() });
    }
  }, [snap?.over]);

  const handlePlayAgain = () => {
    savedRef.current = false;
    setOutcome(null);
    playFx('tap');
    restart();
  };

  const dismissTutorial = () => {
    setShowTutorial(false);
    markTutorialSeen();
    playFx('tap');
  };

  if (!snap) return null;

  const { w, h } = size;
  const head: Vec = snap.player.head;
  const zoom = clamp(1.1 - snap.length / 400, 0.55, 1.1);
  const toScreen = (p: Vec) => ({
    x: (p.x - head.x) * zoom + w / 2,
    y: (p.y - head.y) * zoom + h / 2,
  });

  return (
    <View style={styles.game}>
      {/* HUD */}
      <View style={styles.hud}>
        <TouchableOpacity onPress={onExit} style={styles.hudBtn}>
          <Text style={styles.hudBtnText}>←</Text>
        </TouchableOpacity>
        <View style={styles.scoreBlock}>
          <Text style={styles.scoreLabel}>LENGTH</Text>
          <Text style={styles.scoreValue}>{snap.length}</Text>
        </View>
        <View style={styles.scoreBlock}>
          <Text style={styles.scoreLabel}>KILLS</Text>
          <Text style={styles.scoreValue}>{snap.kills}</Text>
        </View>
        <TouchableOpacity onPress={togglePause} style={styles.hudBtn} disabled={snap.over}>
          <Text style={styles.hudBtnText}>{snap.paused ? '▶' : '⏸'}</Text>
        </TouchableOpacity>
      </View>

      {/* Playfield */}
      <View ref={areaRef} style={styles.field} onLayout={onLayout} {...pan.panHandlers}>
        {w > 0 && h > 0 && (
          <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
            <Rect x={0} y={0} width={w} height={h} fill={COLORS.board} />
            <FieldGrid toScreen={toScreen} zoom={zoom} w={w} h={h} head={head} />
            <WorldBorder toScreen={toScreen} zoom={zoom} />
            {snap.orbs.map((o) => {
              const p = toScreen(o);
              if (p.x < -20 || p.y < -20 || p.x > w + 20 || p.y > h + 20) return null;
              return (
                <Circle
                  key={o.id}
                  cx={p.x}
                  cy={p.y}
                  r={Math.max(2.5, (4 + Math.min(o.value, 5) * 1.2) * zoom)}
                  fill={o.color}
                  opacity={0.9}
                />
              );
            })}
            {snap.snakes.map((s) => (
              <SnakeView key={s.id} snake={s} toScreen={toScreen} zoom={zoom} w={w} h={h} />
            ))}
          </Svg>
        )}

        {/* Boss banner */}
        {snap.bossAlive && (
          <View style={styles.bossBanner} pointerEvents="none">
            <Text style={styles.bossBannerText}>👑 BOSS SNAKE ON THE FIELD</Text>
          </View>
        )}

        {/* Minimap */}
        {progress.settings.minimap && (
          <View style={styles.minimap}>
            {snap.snakes.map((s) => {
              const isMe = s.id === 'player';
              const dot = isMe ? 6 : s.isBoss ? 7 : 4;
              return (
                <View
                  key={s.id}
                  style={{
                    position: 'absolute',
                    width: dot,
                    height: dot,
                    borderRadius: dot / 2,
                    backgroundColor: isMe ? '#FFFFFF' : s.style.body,
                    left: (s.head.x / WORLD_SIZE) * MINIMAP_SIZE - dot / 2,
                    top: (s.head.y / WORLD_SIZE) * MINIMAP_SIZE - dot / 2,
                  }}
                />
              );
            })}
          </View>
        )}

        {/* Leaderboard */}
        <View style={styles.leaderboard}>
          <Text style={styles.lbTitle}>TOP</Text>
          {snap.leaderboard.slice(0, 5).map((e, i) => (
            <View key={e.id} style={styles.lbRow}>
              <Text
                style={[styles.lbText, e.isPlayer && styles.lbMe, e.isBoss && styles.lbBoss]}
                numberOfLines={1}
              >
                {i + 1}. {e.name}
              </Text>
              <Text style={[styles.lbText, e.isPlayer && styles.lbMe]}>{e.mass}</Text>
            </View>
          ))}
        </View>

        {/* Kill feed */}
        <View style={styles.feed} pointerEvents="none">
          {snap.feed.map((f) => (
            <Text
              key={f.id}
              style={[
                styles.feedText,
                f.kind === 'kill' && styles.feedKill,
                f.kind === 'boss' && styles.feedBoss,
              ]}
            >
              {f.text}
            </Text>
          ))}
        </View>

        {/* Boost */}
        <Pressable
          onPressIn={() => setBoost(true)}
          onPressOut={() => setBoost(false)}
          style={({ pressed }) => [
            styles.boostBtn,
            (pressed || snap.player.boosting) && styles.boostBtnActive,
          ]}
          disabled={snap.over}
        >
          <Text style={styles.boostText}>BOOST</Text>
        </Pressable>

        {snap.paused && !snap.over && (
          <View style={styles.pauseOverlay}>
            <Text style={styles.pauseText}>PAUSED</Text>
            <TouchableOpacity style={styles.resumeBtn} onPress={togglePause}>
              <Text style={styles.resumeText}>▶ RESUME</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* First-time tutorial */}
        {showTutorial && !snap.over && (
          <View style={styles.pauseOverlay}>
            <Text style={styles.tutTitle}>HOW TO PLAY</Text>
            <Text style={styles.tutLine}>👆 Touch the field to steer toward your finger</Text>
            <Text style={styles.tutLine}>🟢 Eat glowing orbs to grow longer</Text>
            <Text style={styles.tutLine}>⚡ Hold BOOST to speed up (costs length)</Text>
            <Text style={styles.tutLine}>💀 Don't hit walls or other snakes' bodies</Text>
            <Text style={styles.tutLine}>🎯 Snakes you crash into drop food for you</Text>
            <TouchableOpacity style={styles.resumeBtn} onPress={dismissTutorial}>
              <Text style={styles.resumeText}>GOT IT</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* Elimination */}
      <Modal visible={snap.over} transparent animationType="fade">
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <Text style={styles.gameOverTitle}>ELIMINATED</Text>
            <Text style={styles.killedBy}>{snap.killer ? `by ${snap.killer}` : ''}</Text>
            <Text style={styles.finalLabel}>LENGTH</Text>
            <Text style={styles.finalScore}>{snap.length}</Text>
            <View style={styles.statRow}>
              <StatBox value={String(snap.kills)} label="KILLS" />
              <StatBox value={`${Math.floor(snap.time)}s`} label="SURVIVED" />
              <StatBox value={String(snap.stats.bossKills)} label="BOSSES" />
            </View>
            {outcome && (
              <View style={styles.rewardBox}>
                <Text style={styles.rewardText}>🪙 +{outcome.coins} coins</Text>
                {outcome.newAchievements.map((a: Achievement) => (
                  <Text key={a.id} style={styles.achieveText}>
                    🏅 {a.title} unlocked! (claim in Missions)
                  </Text>
                ))}
              </View>
            )}
            <TouchableOpacity style={styles.playAgainBtn} onPress={handlePlayAgain}>
              <Text style={styles.playAgainText}>▶  PLAY AGAIN</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.homeBtn} onPress={onExit}>
              <Text style={styles.homeBtnText}>← Home</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function StatBox({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.statBox}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function FieldGrid({
  toScreen,
  zoom,
  w,
  h,
  head,
}: {
  toScreen: (p: Vec) => Vec;
  zoom: number;
  w: number;
  h: number;
  head: Vec;
}) {
  const halfW = w / 2 / zoom;
  const halfH = h / 2 / zoom;
  const lines: React.ReactElement[] = [];
  const x0 = Math.max(0, Math.floor((head.x - halfW) / GRID_STEP) * GRID_STEP);
  const x1 = Math.min(WORLD_SIZE, head.x + halfW);
  for (let gx = x0; gx <= x1; gx += GRID_STEP) {
    const sx = toScreen({ x: gx, y: 0 }).x;
    lines.push(
      <Line key={`gx${gx}`} x1={sx} y1={0} x2={sx} y2={h} stroke={COLORS.gridLine} strokeWidth={1} />
    );
  }
  const y0 = Math.max(0, Math.floor((head.y - halfH) / GRID_STEP) * GRID_STEP);
  const y1 = Math.min(WORLD_SIZE, head.y + halfH);
  for (let gy = y0; gy <= y1; gy += GRID_STEP) {
    const sy = toScreen({ x: 0, y: gy }).y;
    lines.push(
      <Line key={`gy${gy}`} x1={0} y1={sy} x2={w} y2={sy} stroke={COLORS.gridLine} strokeWidth={1} />
    );
  }
  return <>{lines}</>;
}

function WorldBorder({ toScreen, zoom }: { toScreen: (p: Vec) => Vec; zoom: number }) {
  const o = toScreen({ x: 0, y: 0 });
  const s = WORLD_SIZE * zoom;
  return <Rect x={o.x} y={o.y} width={s} height={s} fill="none" stroke="#FF4757" strokeWidth={4} />;
}

function SnakeView({
  snake,
  toScreen,
  zoom,
  w,
  h,
}: {
  snake: Snake;
  toScreen: (p: Vec) => Vec;
  zoom: number;
  w: number;
  h: number;
}) {
  const r = radiusOf(snake.mass, snake.isBoss) * zoom;
  const hp = toScreen(snake.head);
  const offscreen = hp.x < -200 || hp.y < -200 || hp.x > w + 200 || hp.y > h + 200;
  if (offscreen) return null;

  const eyeOff = r * 0.45;
  const eyeR = Math.max(1.5, r * 0.25);
  const ea = snake.angle;
  const eyeAt = (d: number) => ({
    x: hp.x + Math.cos(ea + d) * eyeOff,
    y: hp.y + Math.sin(ea + d) * eyeOff,
  });
  const eyeA = eyeAt(Math.PI / 4);
  const eyeB = eyeAt(-Math.PI / 4);

  const segments: React.ReactElement[] = [];
  // Draw tail first so the head sits on top.
  for (let i = snake.body.length - 1; i >= 1; i--) {
    const p = toScreen(snake.body[i]);
    segments.push(<Circle key={i} cx={p.x} cy={p.y} r={r} fill={snake.style.body} />);
  }

  return (
    <>
      {snake.boosting && (
        <Circle cx={hp.x} cy={hp.y} r={r * 1.7} fill={snake.style.body} opacity={0.25} />
      )}
      {segments}
      <Circle cx={hp.x} cy={hp.y} r={r} fill={snake.style.head} />
      <Circle cx={eyeA.x} cy={eyeA.y} r={eyeR} fill={snake.style.eye} />
      <Circle cx={eyeB.x} cy={eyeB.y} r={eyeR} fill={snake.style.eye} />
      <SvgText
        x={hp.x}
        y={hp.y - r - 6}
        fill={snake.isBoss ? '#FF4757' : '#FFFFFF'}
        fontSize={snake.isBoss ? 14 : 12}
        fontWeight="bold"
        textAnchor="middle"
      >
        {snake.isBoss ? `👑 ${snake.name}` : snake.name}
      </SvgText>
    </>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  game: { flex: 1 },
  hud: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 8,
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
  scoreValue: { color: '#FFF', fontSize: 22, fontWeight: '900' },
  field: {
    flex: 1,
    marginHorizontal: 8,
    marginBottom: 8,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: COLORS.board,
    borderWidth: 1,
    borderColor: COLORS.gridLine,
  },
  bossBanner: {
    position: 'absolute',
    top: 8,
    alignSelf: 'center',
    backgroundColor: 'rgba(142,45,226,0.8)',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  bossBannerText: { color: '#FFF', fontWeight: '900', fontSize: 12, letterSpacing: 1 },
  minimap: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: MINIMAP_SIZE,
    height: MINIMAP_SIZE,
    backgroundColor: 'rgba(0,0,0,0.45)',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.gridLine,
  },
  leaderboard: {
    position: 'absolute',
    top: 8,
    left: 8,
    width: 140,
    backgroundColor: 'rgba(0,0,0,0.45)',
    borderRadius: 8,
    padding: 8,
  },
  lbTitle: { color: '#FFD700', fontSize: 11, fontWeight: '900', letterSpacing: 2, marginBottom: 4 },
  lbRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 6 },
  lbText: { color: '#DDD', fontSize: 12, flexShrink: 1 },
  lbMe: { color: '#FFD700', fontWeight: '900' },
  lbBoss: { color: '#FF4757' },
  feed: { position: 'absolute', bottom: 12, left: 12, right: 120, gap: 2 },
  feedText: {
    color: '#BBB',
    fontSize: 12,
    backgroundColor: 'rgba(0,0,0,0.35)',
    alignSelf: 'flex-start',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    overflow: 'hidden',
  },
  feedKill: { color: '#FF9F43' },
  feedBoss: { color: '#C39BFF', fontWeight: '900' },
  boostBtn: {
    position: 'absolute',
    bottom: 16,
    right: 16,
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: 'rgba(46,204,113,0.35)',
    borderWidth: 2,
    borderColor: '#2ECC71',
    justifyContent: 'center',
    alignItems: 'center',
  },
  boostBtnActive: { backgroundColor: '#2ECC71' },
  boostText: { color: '#FFF', fontWeight: '900', letterSpacing: 1 },
  pauseOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 14,
    padding: 24,
  },
  pauseText: { color: '#FFF', fontSize: 32, fontWeight: '900', letterSpacing: 6 },
  tutTitle: { color: '#FFD700', fontSize: 22, fontWeight: '900', letterSpacing: 3 },
  tutLine: { color: '#EEE', fontSize: 15, textAlign: 'center' },
  resumeBtn: {
    backgroundColor: '#2ECC71',
    borderRadius: 50,
    paddingHorizontal: 32,
    paddingVertical: 14,
  },
  resumeText: { color: '#000', fontWeight: '900', fontSize: 16, letterSpacing: 2 },
  modalBg: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalCard: {
    backgroundColor: COLORS.hudBg,
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    width: '86%',
    borderWidth: 1,
    borderColor: COLORS.gridLine,
    gap: 8,
  },
  gameOverTitle: { color: '#FF4757', fontSize: 26, fontWeight: '900', letterSpacing: 4 },
  killedBy: { color: '#AAA', fontSize: 14 },
  finalLabel: { color: '#666', fontSize: 11, letterSpacing: 3, marginTop: 4 },
  finalScore: { color: '#FFF', fontSize: 48, fontWeight: '900' },
  statRow: { flexDirection: 'row', gap: 8, marginTop: 4, alignSelf: 'stretch' },
  statBox: {
    flex: 1,
    backgroundColor: COLORS.background,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
  },
  statValue: { color: '#FFD700', fontSize: 18, fontWeight: '900' },
  statLabel: { color: '#666', fontSize: 10, letterSpacing: 2, marginTop: 2 },
  rewardBox: { alignItems: 'center', gap: 4, marginTop: 4 },
  rewardText: { color: '#FFD700', fontSize: 16, fontWeight: '900' },
  achieveText: { color: '#A29BFE', fontSize: 13, fontWeight: '700' },
  playAgainBtn: {
    backgroundColor: '#2ECC71',
    borderRadius: 14,
    paddingVertical: 14,
    alignSelf: 'stretch',
    alignItems: 'center',
    marginTop: 8,
  },
  playAgainText: { color: '#000', fontWeight: '900', fontSize: 16, letterSpacing: 1 },
  homeBtn: { paddingVertical: 10 },
  homeBtnText: { color: '#888', fontSize: 14 },
});
