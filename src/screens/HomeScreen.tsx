import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, StatusBar, Modal, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../App';
import { COLORS, SKINS } from '../utils/constants';
import { getHighScore, getSelectedSkin } from '../utils/storage';
import { useProgress } from '../progress/store';
import { playFx } from '../feedback';
import SnakeLogo from '../components/SnakeLogo';

type Props = {
  navigation: NativeStackNavigationProp<RootStackParamList, 'Home'>;
};

export default function HomeScreen({ navigation }: Props) {
  const { progress, event, canClaimDaily, dailyRewardPreview, streakToday, claimDaily } = useProgress();
  const [highScore, setHighScore] = useState(0);
  const [selectedSkin, setSelectedSkin] = useState(SKINS[0]);
  const [rewardOpen, setRewardOpen] = useState(false);
  const [claimed, setClaimed] = useState(0);

  useEffect(() => {
    const load = async () => {
      const [hs, skinId] = await Promise.all([getHighScore(), getSelectedSkin()]);
      setHighScore(hs);
      setSelectedSkin(SKINS.find((s) => s.id === skinId) ?? SKINS[0]);
    };
    const unsubscribe = navigation.addListener('focus', load);
    load();
    return unsubscribe;
  }, [navigation]);

  // Offer the daily reward once per day, as soon as the progress has loaded.
  useEffect(() => {
    if (canClaimDaily) setRewardOpen(true);
  }, [canClaimDaily]);

  const claim = () => {
    const r = claimDaily();
    setClaimed(r);
    playFx('reward');
  };

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />

      {/* Top bar: coins */}
      <View style={styles.topBar}>
        <View style={styles.coinChip}>
          <Text style={styles.coinText}>🪙 {progress.coins}</Text>
        </View>
        <TouchableOpacity style={styles.gearBtn} onPress={() => navigation.navigate('Settings')}>
          <Text style={styles.gearText}>⚙️</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.container}>
        <SnakeLogo />

        {/* Live event banner */}
        <View style={styles.eventBanner}>
          <Text style={styles.eventKicker}>LIVE EVENT</Text>
          <Text style={styles.eventName}>{event.name}</Text>
          <Text style={styles.eventDesc}>{event.description}</Text>
        </View>

        {/* High score + current skin */}
        <View style={styles.scoreBlock}>
          <Text style={styles.scoreLabel}>BEST SCORE</Text>
          <Text style={styles.scoreValue}>{highScore}</Text>
        </View>
        <View style={styles.skinPreview}>
          <Text style={styles.skinEmoji}>{selectedSkin.emoji}</Text>
          <Text style={styles.skinName}>{selectedSkin.name} skin active</Text>
        </View>

        {/* Play buttons */}
        <TouchableOpacity
          style={[styles.btn, styles.arenaBtn]}
          onPress={() => navigation.navigate('Arena')}
          activeOpacity={0.8}
        >
          <Text style={styles.arenaBtnText}>🌀  ARENA  ·  Eat, boost, survive</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.btn, styles.playBtn]}
          onPress={() => navigation.navigate('Game')}
          activeOpacity={0.8}
        >
          <Text style={styles.playBtnText}>▶  CLASSIC</Text>
        </TouchableOpacity>

        {/* Menu grid */}
        <View style={styles.grid}>
          <MenuBtn label="👕 Wardrobe" onPress={() => navigation.navigate('Wardrobe')} />
          <MenuBtn
            label="🎯 Missions"
            onPress={() => navigation.navigate('Missions')}
            badge={canClaimDaily}
          />
          <MenuBtn label="🏆 Scores" onPress={() => navigation.navigate('Leaderboard')} />
          <MenuBtn label="⚙️ Settings" onPress={() => navigation.navigate('Settings')} />
        </View>
      </ScrollView>

      {/* Daily login reward */}
      <Modal visible={rewardOpen} transparent animationType="fade">
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <Text style={styles.modalKicker}>DAILY REWARD</Text>
            {claimed === 0 ? (
              <>
                <Text style={styles.modalBig}>🎁</Text>
                <Text style={styles.modalText}>
                  Day {streakToday} streak · Come back every day for bigger rewards!
                </Text>
                <TouchableOpacity style={styles.claimBtn} onPress={claim}>
                  <Text style={styles.claimText}>CLAIM +{dailyRewardPreview} 🪙</Text>
                </TouchableOpacity>
              </>
            ) : (
              <>
                <Text style={styles.modalBig}>🪙</Text>
                <Text style={styles.modalText}>You got {claimed} coins!</Text>
                <TouchableOpacity style={styles.claimBtn} onPress={() => setRewardOpen(false)}>
                  <Text style={styles.claimText}>AWESOME</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function MenuBtn({ label, onPress, badge }: { label: string; onPress: () => void; badge?: boolean }) {
  return (
    <TouchableOpacity style={styles.menuBtn} onPress={onPress} activeOpacity={0.8}>
      <Text style={styles.menuBtnText}>{label}</Text>
      {badge && <View style={styles.badgeDot} />}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 4,
  },
  coinChip: {
    backgroundColor: COLORS.hudBg,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: COLORS.gridLine,
  },
  coinText: { color: '#FFD700', fontWeight: '800', fontSize: 14 },
  gearBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.hudBg,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.gridLine,
  },
  gearText: { fontSize: 18 },
  container: {
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingBottom: 24,
    gap: 14,
  },
  eventBanner: {
    width: '100%',
    backgroundColor: '#A29BFE22',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#A29BFE',
    alignItems: 'center',
    gap: 2,
  },
  eventKicker: { color: '#A29BFE', fontSize: 10, fontWeight: '900', letterSpacing: 2 },
  eventName: { color: '#FFF', fontSize: 16, fontWeight: '900' },
  eventDesc: { color: '#CCC', fontSize: 12, textAlign: 'center' },
  scoreBlock: {
    backgroundColor: COLORS.hudBg,
    borderRadius: 16,
    paddingVertical: 10,
    paddingHorizontal: 40,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.gridLine,
  },
  scoreLabel: { color: '#888', fontSize: 11, letterSpacing: 3, fontWeight: '600' },
  scoreValue: { color: '#FFF', fontSize: 30, fontWeight: '900', marginTop: 2 },
  skinPreview: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  skinEmoji: { fontSize: 24 },
  skinName: { color: '#666', fontSize: 13, fontWeight: '600' },
  btn: { width: '100%', borderRadius: 16, paddingVertical: 16, alignItems: 'center' },
  arenaBtn: { backgroundColor: '#A29BFE' },
  arenaBtnText: { color: '#000', fontSize: 15, fontWeight: '800' },
  playBtn: { backgroundColor: '#22C55E' },
  playBtnText: { color: '#000', fontSize: 18, fontWeight: '900', letterSpacing: 2 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, width: '100%' },
  menuBtn: {
    width: '48.5%',
    backgroundColor: COLORS.hudBg,
    borderWidth: 1,
    borderColor: COLORS.gridLine,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
  },
  menuBtnText: { color: '#FFF', fontSize: 14, fontWeight: '700' },
  badgeDot: {
    position: 'absolute',
    top: 8,
    right: 10,
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: '#FF4757',
  },
  modalBg: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalCard: {
    backgroundColor: COLORS.hudBg,
    borderRadius: 24,
    padding: 28,
    alignItems: 'center',
    width: '80%',
    borderWidth: 1,
    borderColor: COLORS.gridLine,
    gap: 12,
  },
  modalKicker: { color: '#FFD700', fontSize: 12, fontWeight: '900', letterSpacing: 3 },
  modalBig: { fontSize: 56 },
  modalText: { color: '#DDD', fontSize: 14, textAlign: 'center' },
  claimBtn: {
    backgroundColor: '#FFD700',
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 24,
    alignSelf: 'stretch',
    alignItems: 'center',
  },
  claimText: { color: '#000', fontWeight: '900', fontSize: 15, letterSpacing: 1 },
});
