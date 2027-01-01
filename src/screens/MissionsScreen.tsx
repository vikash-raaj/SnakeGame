import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, StatusBar, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../App';
import { COLORS } from '../utils/constants';
import { useProgress } from '../progress/store';
import { ACHIEVEMENTS } from '../progress/config';
import { playFx } from '../feedback';

type Props = {
  navigation: NativeStackNavigationProp<RootStackParamList, 'Missions'>;
};

type Tab = 'daily' | 'achievements';

export default function MissionsScreen({ navigation }: Props) {
  const {
    progress,
    event,
    eventEndsAt,
    todaysMissions,
    canClaimDaily,
    dailyRewardPreview,
    streakToday,
    claimDaily,
    claimMission,
    claimAchievement,
  } = useProgress();
  const [tab, setTab] = useState<Tab>('daily');
  const [toast, setToast] = useState<string | null>(null);

  const say = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 1800);
  };

  const hoursLeft = Math.max(0, Math.floor((eventEndsAt - Date.now()) / 3600000));

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={styles.backBtnText}>←</Text>
        </TouchableOpacity>
        <Text style={styles.title}>🎯  MISSIONS</Text>
        <View style={styles.chip}>
          <Text style={styles.chipText}>🪙 {progress.coins}</Text>
        </View>
      </View>

      <View style={styles.tabs}>
        {(['daily', 'achievements'] as Tab[]).map((t) => (
          <TouchableOpacity
            key={t}
            style={[styles.tab, tab === t && styles.tabActive]}
            onPress={() => setTab(t)}
          >
            <Text style={[styles.tabText, tab === t && styles.tabTextActive]}>
              {t === 'daily' ? 'DAILY' : 'ACHIEVEMENTS'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {tab === 'daily' ? (
          <>
            {/* Live event */}
            <View style={styles.eventCard}>
              <Text style={styles.eventKicker}>LIVE EVENT · ENDS IN {hoursLeft}h</Text>
              <Text style={styles.eventName}>{event.name}</Text>
              <Text style={styles.eventDesc}>{event.description}</Text>
            </View>

            {/* Daily login */}
            <View style={styles.card}>
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>Daily login</Text>
                <Text style={styles.sub}>
                  Streak: {progress.daily.streak} day{progress.daily.streak === 1 ? '' : 's'} · Day 7 gives a bonus
                </Text>
              </View>
              {canClaimDaily ? (
                <TouchableOpacity
                  style={styles.claimBtn}
                  onPress={() => {
                    const r = claimDaily();
                    playFx('reward');
                    say(`+${r} coins! Streak ${streakToday}`);
                  }}
                >
                  <Text style={styles.claimText}>+{dailyRewardPreview}</Text>
                </TouchableOpacity>
              ) : (
                <Text style={styles.doneText}>✓ Claimed</Text>
              )}
            </View>

            <Text style={styles.sectionTitle}>TODAY'S MISSIONS</Text>
            {todaysMissions.map((m) => {
              const cur = progress.missions.progress[m.id] ?? 0;
              const done = cur >= m.target;
              const claimed = progress.missions.claimed.includes(m.id);
              const pct = Math.min(1, cur / m.target);
              return (
                <View key={m.id} style={styles.card}>
                  <View style={{ flex: 1, gap: 6 }}>
                    <Text style={styles.cardTitle}>{m.title}</Text>
                    <View style={styles.barBg}>
                      <View style={[styles.barFill, { width: `${pct * 100}%` }]} />
                    </View>
                    <Text style={styles.sub}>
                      {Math.floor(Math.min(cur, m.target))} / {m.target} · 🪙 {m.reward}
                    </Text>
                  </View>
                  {claimed ? (
                    <Text style={styles.doneText}>✓</Text>
                  ) : done ? (
                    <TouchableOpacity
                      style={styles.claimBtn}
                      onPress={() => {
                        const r = claimMission(m.id);
                        playFx('coin');
                        say(`+${r} coins for "${m.title}"`);
                      }}
                    >
                      <Text style={styles.claimText}>CLAIM</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              );
            })}
          </>
        ) : (
          <>
            <Text style={styles.sectionTitle}>
              {progress.achievements.length} / {ACHIEVEMENTS.length} UNLOCKED
            </Text>
            {ACHIEVEMENTS.map((a) => {
              const unlocked = progress.achievements.includes(a.id);
              const claimed = progress.achievementsClaimed.includes(a.id);
              const [cur, target] = a.progress(progress.lifetime, progress.daily.streak);
              const pct = Math.min(1, cur / target);
              return (
                <View key={a.id} style={[styles.card, !unlocked && styles.cardDim]}>
                  <Text style={styles.icon}>{unlocked ? '🏅' : '🔒'}</Text>
                  <View style={{ flex: 1, gap: 6 }}>
                    <Text style={styles.cardTitle}>{a.title}</Text>
                    <Text style={styles.sub}>{a.description}</Text>
                    <View style={styles.barBg}>
                      <View style={[styles.barFill, { width: `${pct * 100}%` }]} />
                    </View>
                    <Text style={styles.sub}>
                      {Math.min(cur, target)} / {target} · 🪙 {a.reward}
                    </Text>
                  </View>
                  {unlocked && !claimed ? (
                    <TouchableOpacity
                      style={styles.claimBtn}
                      onPress={() => {
                        const r = claimAchievement(a.id);
                        playFx('reward');
                        say(`+${r} coins for ${a.title}`);
                      }}
                    >
                      <Text style={styles.claimText}>CLAIM</Text>
                    </TouchableOpacity>
                  ) : claimed ? (
                    <Text style={styles.doneText}>✓</Text>
                  ) : null}
                </View>
              );
            })}
          </>
        )}
      </ScrollView>

      {toast && (
        <View style={styles.toast} pointerEvents="none">
          <Text style={styles.toastText}>{toast}</Text>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: COLORS.hudBg,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.gridLine,
  },
  backBtnText: { color: '#FFF', fontSize: 18, fontWeight: '700' },
  title: { color: '#FFF', fontSize: 20, fontWeight: '900', letterSpacing: 2 },
  chip: {
    backgroundColor: COLORS.hudBg,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: COLORS.gridLine,
  },
  chipText: { color: '#FFD700', fontWeight: '700', fontSize: 14 },
  tabs: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, marginBottom: 8 },
  tab: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
    backgroundColor: COLORS.hudBg,
    borderWidth: 1,
    borderColor: COLORS.gridLine,
  },
  tabActive: { backgroundColor: '#2ECC71', borderColor: '#2ECC71' },
  tabText: { color: '#888', fontWeight: '900', letterSpacing: 1, fontSize: 12 },
  tabTextActive: { color: '#000' },
  content: { padding: 16, gap: 10, paddingBottom: 40 },
  eventCard: {
    backgroundColor: '#A29BFE22',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#A29BFE',
    gap: 4,
  },
  eventKicker: { color: '#A29BFE', fontSize: 10, fontWeight: '900', letterSpacing: 2 },
  eventName: { color: '#FFF', fontSize: 18, fontWeight: '900' },
  eventDesc: { color: '#CCC', fontSize: 13 },
  sectionTitle: { color: '#666', fontSize: 11, letterSpacing: 2, marginTop: 6, fontWeight: '700' },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.hudBg,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.gridLine,
  },
  cardDim: { opacity: 0.65 },
  cardTitle: { color: '#FFF', fontSize: 15, fontWeight: '800' },
  sub: { color: '#888', fontSize: 12 },
  icon: { fontSize: 26 },
  barBg: { height: 8, borderRadius: 4, backgroundColor: COLORS.background, overflow: 'hidden' },
  barFill: { height: 8, borderRadius: 4, backgroundColor: '#2ECC71' },
  claimBtn: {
    backgroundColor: '#FFD700',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  claimText: { color: '#000', fontWeight: '900', fontSize: 13 },
  doneText: { color: '#2ECC71', fontWeight: '900', fontSize: 14 },
  toast: {
    position: 'absolute',
    bottom: 30,
    alignSelf: 'center',
    backgroundColor: '#2ECC71',
    borderRadius: 20,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  toastText: { color: '#000', fontWeight: '900' },
});
