import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
  FlatList,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../App';
import { COLORS, SKINS } from '../utils/constants';
import { getHighScore, getSelectedSkin, setSelectedSkin } from '../utils/storage';
import { Skin } from '../utils/types';

type Props = {
  navigation: NativeStackNavigationProp<RootStackParamList, 'Skins'>;
};

export default function SkinsScreen({ navigation }: Props) {
  const [highScore, setHighScore] = useState(0);
  const [selected, setSelected] = useState('classic');

  useEffect(() => {
    const load = async () => {
      const [hs, skinId] = await Promise.all([getHighScore(), getSelectedSkin()]);
      setHighScore(hs);
      setSelected(skinId);
    };
    load();
  }, []);

  const handleSelect = async (skin: Skin) => {
    if (highScore >= skin.unlockScore) {
      setSelected(skin.id);
      await setSelectedSkin(skin.id);
    }
  };

  const renderSkin = ({ item }: { item: Skin }) => {
    const unlocked = highScore >= item.unlockScore;
    const isSelected = selected === item.id;

    return (
      <TouchableOpacity
        style={[
          styles.card,
          isSelected && styles.cardSelected,
          !unlocked && styles.cardLocked,
        ]}
        onPress={() => handleSelect(item)}
        activeOpacity={unlocked ? 0.7 : 1}
      >
        {/* Snake preview */}
        <View style={styles.snakePreview}>
          {[0, 1, 2, 3].map((i) => (
            <View
              key={i}
              style={[
                styles.previewSeg,
                {
                  backgroundColor: i === 0 ? item.headColor : item.bodyColor,
                  opacity: 1 - i * 0.15,
                  borderRadius: i === 0 ? 8 : 5,
                },
              ]}
            />
          ))}
        </View>

        <Text style={styles.skinEmoji}>{unlocked ? item.emoji : '🔒'}</Text>
        <Text style={[styles.skinName, !unlocked && styles.lockedText]}>{item.name}</Text>

        {!unlocked && (
          <Text style={styles.unlockReq}>Score {item.unlockScore} to unlock</Text>
        )}

        {isSelected && unlocked && (
          <View style={styles.selectedBadge}>
            <Text style={styles.selectedBadgeText}>✓ ACTIVE</Text>
          </View>
        )}
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={styles.backBtnText}>←</Text>
        </TouchableOpacity>
        <Text style={styles.title}>🎨  SKINS</Text>
        <View style={styles.scoreChip}>
          <Text style={styles.scoreChipText}>🏆 {highScore}</Text>
        </View>
      </View>

      <FlatList
        data={SKINS}
        renderItem={renderSkin}
        keyExtractor={(item) => item.id}
        numColumns={2}
        contentContainerStyle={styles.grid}
        columnWrapperStyle={styles.row}
      />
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
  scoreChip: {
    backgroundColor: COLORS.hudBg,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: COLORS.gridLine,
  },
  scoreChipText: { color: '#FFD700', fontWeight: '700', fontSize: 14 },
  grid: { padding: 12 },
  row: { gap: 12, marginBottom: 12 },
  card: {
    flex: 1,
    backgroundColor: COLORS.hudBg,
    borderRadius: 18,
    padding: 20,
    alignItems: 'center',
    gap: 8,
    borderWidth: 1.5,
    borderColor: COLORS.gridLine,
  },
  cardSelected: {
    borderColor: '#2ECC71',
    backgroundColor: '#2ECC7115',
  },
  cardLocked: { opacity: 0.6 },
  snakePreview: { flexDirection: 'row', gap: 3, marginBottom: 4 },
  previewSeg: { width: 20, height: 20 },
  skinEmoji: { fontSize: 36 },
  skinName: { color: '#FFF', fontSize: 16, fontWeight: '800' },
  lockedText: { color: '#666' },
  unlockReq: { color: '#888', fontSize: 11, textAlign: 'center' },
  selectedBadge: {
    backgroundColor: '#2ECC71',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  selectedBadgeText: { color: '#000', fontSize: 11, fontWeight: '900', letterSpacing: 1 },
});
