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
import Svg, { Circle, Rect } from 'react-native-svg';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../App';
import { COLORS, SKINS } from '../utils/constants';
import { getSelectedSkin, saveScore } from '../utils/storage';
import { Skin } from '../utils/types';
import { useProgress, RunOutcome } from '../progress/store';
import { Achievement, RunResult, missionsForDay, dateKey } from '../progress/config';
import { BACKGROUNDS, FACES, findBackground } from '../progress/cosmetics';
import { useArena } from '../arena/useArena';
import { ArenaOptions, Snake, Vec, WORLD_SIZE, radiusOf } from '../arena/world';
import { HexFloor, SnakeArt, FoodArt, Pattern } from '../arena/art';
import { playFx } from '../feedback';

type Props = {
  navigation: NativeStackNavigationProp<RootStackParamList, 'Arena'>;
};

const MINIMAP_SIZE = 90;
const JOY_BASE = 120;
const JOY_KNOB = 46;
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

interface Popup {
  id: number;
  text: string;
}

function ArenaGame({ skin, onExit }: { skin: Skin; onExit: () => void }) {
  const { progress, event, recordRun, markTutorialSeen, todaysMissions } = useProgress();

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

  const background = findBackground(progress.equippedBackground);
  const playerFace = progress.equippedFace;
  const playerPattern: Pattern = (skin.pattern ?? 'solid') as Pattern;

  const [size, setSize] = useState({ w: 0, h: 0 });
  const [outcome, setOutcome] = useState<RunOutcome | null>(null);
  const [showTutorial, setShowTutorial] = useState(!progress.tutorialSeen);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [popups, setPopups] = useState<Popup[]>([]);
  const savedRef = useRef(false);
  const lastLenRef = useRef(0);
  const popupId = useRef(1);

  // Joystick: drag from the base; the drag direction sets the heading.
  const joyRef = useRef({ aim });
  joyRef.current.aim = aim;
  const joy = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderMove: (_e, g) => {
          const d = Math.hypot(g.dx, g.dy);
          if (d < 4) {
            setKnob({ x: 0, y: 0 });
            return;
          }
          const k = Math.min(d, JOY_KNOB);
          setKnob({ x: (g.dx / d) * k, y: (g.dy / d) * k });
          joyRef.current.aim(Math.atan2(g.dy, g.dx));
        },
        onPanResponderRelease: () => setKnob({ x: 0, y: 0 }),
        onPanResponderTerminate: () => setKnob({ x: 0, y: 0 }),
      }),
    []
  );

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setSize({ w: width, h: height });
  };

  // "+N" popup each time the player grows.
  useEffect(() => {
    if (!snap) return;
    const delta = snap.length - lastLenRef.current;
    lastLenRef.current = snap.length;
    if (delta > 0 && snap.player.alive) {
      const id = popupId.current++;
      setPopups((p) => [...p.slice(-3), { id, text: `+${delta}` }]);
      setTimeout(() => setPopups((p) => p.filter((x) => x.id !== id)), 800);
    }
  }, [snap?.length]);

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
    lastLenRef.current = 0;
    setOutcome(null);
    setPopups([]);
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

  // Daily mission shown in the top pill: the first one not yet completed.
  const todayKey = dateKey();
  const missions = missionsForDay(progress.missions.date || todayKey);
  const activeMission = missions.find(
    (m) => (progress.missions.progress[m.id] ?? 0) < m.target
  );

  return (
    <View style={styles.game}>
      {/* HUD row */}
      <View style={styles.hud}>
        <TouchableOpacity onPress={onExit} style={styles.hudBtn}>
          <Text style={styles.hudBtnText}>←</Text>
        </TouchableOpacity>
        <View style={styles.missionPill}>
          <Text style={styles.missionIcon}>🎁</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.missionText} numberOfLines={1}>
              {activeMission
                ? `${activeMission.title} · ${Math.floor(
                    Math.min(progress.missions.progress[activeMission.id] ?? 0, activeMission.target)
                  )}/${activeMission.target}`
                : 'All daily missions done!'}
            </Text>
            {activeMission && (
              <View style={styles.missionBar}>
                <View
                  style={[
                    styles.missionFill,
                    {
                      width: `${Math.min(
                        100,
                        ((progress.missions.progress[activeMission.id] ?? 0) / activeMission.target) * 100
                      )}%`,
                    },
                  ]}
                />
              </View>
            )}
          </View>
        </View>
        <TouchableOpacity onPress={togglePause} style={styles.hudBtn} disabled={snap.over}>
          <Text style={styles.hudBtnText}>{snap.paused ? '▶' : '⏸'}</Text>
        </TouchableOpacity>
      </View>

      {/* Playfield */}
      <View style={styles.field} onLayout={onLayout}>
        {w > 0 && h > 0 && (
          <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
            <HexFloor
              w={w}
              h={h}
              anchor={toScreen({ x: 0, y: 0 })}
              spacing={40 * zoom}
              colors={background}
            />
            <Rect
              x={toScreen({ x: 0, y: 0 }).x}
              y={toScreen({ x: 0, y: 0 }).y}
              width={WORLD_SIZE * zoom}
              height={WORLD_SIZE * zoom}
              fill="none"
              stroke="#FF4757"
              strokeWidth={4}
            />
            {snap.orbs.map((o) => {
              const p = toScreen(o);
              if (p.x < -20 || p.y < -20 || p.x > w + 20 || p.y > h + 20) return null;
              return (
                <FoodArt
                  key={o.id}
                  kind={o.kind}
                  x={p.x}
                  y={p.y}
                  size={Math.max(3, (4 + Math.min(o.value, 5) * 1.0) * zoom)}
                  color={o.color}
                  variant={o.id}
                />
              );
            })}
            {snap.snakes.map((s) => {
              const hp = toScreen(s.head);
              if (hp.x < -200 || hp.y < -200 || hp.x > w + 200 || hp.y > h + 200) return null;
              const isMe = s.id === 'player';
              const points = s.body.map(toScreen);
              const index = Number(s.id.replace(/\D/g, '')) || 0;
              const face = isMe ? playerFace : FACES[(index + 1) % FACES.length].id;
              const pattern: Pattern = isMe ? playerPattern : s.isBoss ? 'striped' : 'ribbed';
              return (
                <SnakeArt
                  key={s.id}
                  points={points}
                  radius={radiusOf(s.mass, s.isBoss) * zoom * 1.2}
                  style={s.style}
                  pattern={pattern}
                  accent={isMe ? skin.accent : undefined}
                  face={face}
                  angle={s.angle}
                  boosting={s.boosting}
                  outline={isMe ? skin.accent ?? '#7CFC00' : s.isBoss ? '#FF4FD8' : undefined}
                  isBoss={s.isBoss}
                />
              );
            })}
          </Svg>
        )}

        {/* Top-left: top players */}
        <View style={styles.leaderboard} pointerEvents="none">
          <Text style={styles.lbTitle}>Top players (in the arena: {snap.snakes.length})</Text>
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

        {/* Top-right: minimap */}
        {progress.settings.minimap && (
          <View style={styles.minimap} pointerEvents="none">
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

        {/* Boss banner */}
        {snap.bossAlive && (
          <View style={styles.bossBanner} pointerEvents="none">
            <Text style={styles.bossBannerText}>👑 BOSS SNAKE ON THE FIELD</Text>
          </View>
        )}

        {/* "+N" popups near the head */}
        <View style={styles.popupLayer} pointerEvents="none">
          {popups.map((p) => (
            <Text key={p.id} style={styles.popup}>
              {p.text}
            </Text>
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

        {/* Bottom-left: joystick */}
        <View style={styles.joyBase} {...joy.panHandlers}>
          <View
            style={[
              styles.joyKnob,
              { transform: [{ translateX: knob.x }, { translateY: knob.y }] },
            ]}
          />
        </View>

        {/* Bottom-right: boost */}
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
          <View style={styles.overlay}>
            <Text style={styles.pauseText}>PAUSED</Text>
            <TouchableOpacity style={styles.resumeBtn} onPress={togglePause}>
              <Text style={styles.resumeText}>▶ RESUME</Text>
            </TouchableOpacity>
          </View>
        )}

        {showTutorial && !snap.over && (
          <View style={styles.overlay}>
            <Text style={styles.tutTitle}>HOW TO PLAY</Text>
            <Text style={styles.tutLine}>🕹️ Drag the joystick to steer</Text>
            <Text style={styles.tutLine}>🍓 Eat food to grow longer</Text>
            <Text style={styles.tutLine}>⚡ Hold BOOST to speed up (costs length)</Text>
            <Text style={styles.tutLine}>💀 Don't hit walls or other snakes' bodies</Text>
            <Text style={styles.tutLine}>🪙 Snakes you crash into drop coins for you</Text>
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

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  game: { flex: 1 },
  hud: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  hudBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.hudBg,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.gridLine,
  },
  hudBtnText: { color: '#FFF', fontSize: 16, fontWeight: '700' },
  missionPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#FFD700',
  },
  missionIcon: { fontSize: 18 },
  missionText: { color: '#FFF', fontSize: 12, fontWeight: '800' },
  missionBar: {
    height: 5,
    borderRadius: 3,
    backgroundColor: '#333',
    marginTop: 3,
    overflow: 'hidden',
  },
  missionFill: { height: 5, backgroundColor: '#FFD700' },
  field: {
    flex: 1,
    marginHorizontal: 6,
    marginBottom: 6,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: COLORS.board,
  },
  leaderboard: {
    position: 'absolute',
    top: 8,
    left: 8,
    width: 170,
    backgroundColor: 'rgba(0,0,0,0.72)',
    borderRadius: 8,
    padding: 8,
  },
  lbTitle: { color: '#FFF', fontSize: 11, fontWeight: '800', marginBottom: 4 },
  lbRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 6 },
  lbText: { color: '#DDD', fontSize: 12, flexShrink: 1 },
  lbMe: { color: '#FFD700', fontWeight: '900' },
  lbBoss: { color: '#C39BFF' },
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
  bossBanner: {
    position: 'absolute',
    top: 110,
    alignSelf: 'center',
    backgroundColor: 'rgba(142,45,226,0.85)',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  bossBannerText: { color: '#FFF', fontWeight: '900', fontSize: 12, letterSpacing: 1 },
  popupLayer: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  popup: {
    position: 'absolute',
    top: '40%',
    color: '#7CFC00',
    fontSize: 18,
    fontWeight: '900',
    textShadowColor: '#000',
    textShadowRadius: 4,
  },
  feed: {
    position: 'absolute',
    bottom: 140,
    alignSelf: 'center',
    alignItems: 'center',
    gap: 2,
  },
  feedText: {
    color: '#DDD',
    fontSize: 12,
    backgroundColor: 'rgba(0,0,0,0.35)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    overflow: 'hidden',
  },
  feedKill: { color: '#FF9F43' },
  feedBoss: { color: '#C39BFF', fontWeight: '900' },
  joyBase: {
    position: 'absolute',
    bottom: 16,
    left: 16,
    width: JOY_BASE,
    height: JOY_BASE,
    borderRadius: JOY_BASE / 2,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.25)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  joyKnob: {
    width: JOY_KNOB,
    height: JOY_KNOB,
    borderRadius: JOY_KNOB / 2,
    backgroundColor: 'rgba(255,255,255,0.45)',
  },
  boostBtn: {
    position: 'absolute',
    bottom: 24,
    right: 16,
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: 'rgba(46,204,113,0.35)',
    borderWidth: 2,
    borderColor: '#2ECC71',
    justifyContent: 'center',
    alignItems: 'center',
  },
  boostBtnActive: { backgroundColor: '#2ECC71' },
  boostText: { color: '#FFF', fontWeight: '900', letterSpacing: 1, fontSize: 12 },
  overlay: {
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
