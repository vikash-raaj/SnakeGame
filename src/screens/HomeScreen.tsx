import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../App';
import { COLORS, SKINS } from '../utils/constants';
import { getHighScore, getSelectedSkin } from '../utils/storage';
import SnakeLogo from '../components/SnakeLogo';

type Props = {
  navigation: NativeStackNavigationProp<RootStackParamList, 'Home'>;
};

export default function HomeScreen({ navigation }: Props) {
  const [highScore, setHighScore] = useState(0);
  const [selectedSkin, setSelectedSkin] = useState(SKINS[0]);

  useEffect(() => {
    const load = async () => {
      const [hs, skinId] = await Promise.all([getHighScore(), getSelectedSkin()]);
      setHighScore(hs);
      setSelectedSkin(SKINS.find((s) => s.id === skinId) ?? SKINS[0]);
    };
    const unsubscribe = navigation.addListener('focus', load);
    return unsubscribe;
  }, [navigation]);

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
      <View style={styles.container}>

        {/* Snake Logo */}
        <SnakeLogo />

        {/* High score */}
        <View style={styles.scoreBlock}>
          <Text style={styles.scoreLabel}>BEST SCORE</Text>
          <Text style={styles.scoreValue}>{highScore}</Text>
        </View>

        {/* Current skin preview */}
        <View style={styles.skinPreview}>
          <Text style={styles.skinEmoji}>{selectedSkin.emoji}</Text>
          <Text style={styles.skinName}>{selectedSkin.name} skin active</Text>
        </View>

        {/* Buttons */}
        <TouchableOpacity
          style={[styles.btn, styles.playBtn]}
          onPress={() => navigation.navigate('Game')}
          activeOpacity={0.8}
        >
          <Text style={styles.playBtnText}>▶  PLAY</Text>
        </TouchableOpacity>

        <View style={styles.row}>
          <TouchableOpacity
            style={[styles.btn, styles.secondaryBtn]}
            onPress={() => navigation.navigate('Skins')}
            activeOpacity={0.8}
          >
            <Text style={styles.secondaryBtnText}>🎨 Skins</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.btn, styles.secondaryBtn]}
            onPress={() => navigation.navigate('Leaderboard')}
            activeOpacity={0.8}
          >
            <Text style={styles.secondaryBtnText}>🏆 Scores</Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    gap: 16,
  },
  scoreBlock: {
    backgroundColor: COLORS.hudBg,
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 40,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.gridLine,
  },
  scoreLabel: { color: '#888', fontSize: 11, letterSpacing: 3, fontWeight: '600' },
  scoreValue: { color: '#FFF', fontSize: 34, fontWeight: '900', marginTop: 2 },
  skinPreview: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  skinEmoji: { fontSize: 26 },
  skinName: { color: '#666', fontSize: 13, fontWeight: '600' },
  btn: {
    width: '100%',
    borderRadius: 16,
    paddingVertical: 18,
    alignItems: 'center',
  },
  playBtn: { backgroundColor: '#22C55E' },
  playBtnText: { color: '#000', fontSize: 20, fontWeight: '900', letterSpacing: 2 },
  row: { flexDirection: 'row', gap: 12, width: '100%' },
  secondaryBtn: {
    flex: 1,
    backgroundColor: COLORS.hudBg,
    borderWidth: 1,
    borderColor: COLORS.gridLine,
    paddingVertical: 16,
  },
  secondaryBtnText: { color: '#FFF', fontSize: 15, fontWeight: '700' },
});
