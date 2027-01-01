import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, StatusBar, FlatList, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../App';
import { COLORS, SKINS } from '../utils/constants';
import { getSelectedSkin, setSelectedSkin } from '../utils/storage';
import { Skin } from '../utils/types';
import { useProgress } from '../progress/store';
import { playFx } from '../feedback';

type Props = {
  navigation: NativeStackNavigationProp<RootStackParamList, 'Shop'>;
};

export default function ShopScreen({ navigation }: Props) {
  const { progress, buySkin } = useProgress();
  const [selected, setSelected] = useState('classic');

  useEffect(() => {
    getSelectedSkin().then(setSelected);
  }, []);

  const currentMonth = new Date().getMonth() + 1;

  const equip = async (skin: Skin) => {
    setSelected(skin.id);
    await setSelectedSkin(skin.id);
    playFx('tap');
  };

  const onPress = (skin: Skin) => {
    const owned = progress.owned.includes(skin.id);
    if (owned) return equip(skin);

    const inSeason = !skin.season || skin.season.months.includes(currentMonth);
    if (!inSeason) {
      Alert.alert('Out of season', `${skin.name} is a ${skin.season?.label} skin.`);
      return;
    }
    if (progress.coins < skin.price) {
      Alert.alert('Not enough coins', `You need ${skin.price} coins. Play Arena to earn more.`);
      return;
    }
    Alert.alert(`Buy ${skin.name}?`, `${skin.price} coins`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Buy',
        onPress: () => {
          if (buySkin(skin.id)) {
            playFx('coin');
            equip(skin);
          }
        },
      },
    ]);
  };

  const renderSkin = ({ item }: { item: Skin }) => {
    const owned = progress.owned.includes(item.id);
    const isSelected = selected === item.id;
    const inSeason = !item.season || item.season.months.includes(currentMonth);
    const locked = !owned && !inSeason;

    return (
      <TouchableOpacity
        style={[styles.card, isSelected && styles.cardSelected, locked && styles.cardLocked]}
        onPress={() => onPress(item)}
        activeOpacity={0.7}
      >
        {item.season && (
          <View style={styles.seasonTag}>
            <Text style={styles.seasonText}>{item.season.label.toUpperCase()}</Text>
          </View>
        )}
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
        <Text style={styles.skinEmoji}>{item.emoji}</Text>
        <Text style={styles.skinName}>{item.name}</Text>

        {isSelected && owned ? (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>✓ ACTIVE</Text>
          </View>
        ) : owned ? (
          <View style={[styles.badge, styles.badgeOwned]}>
            <Text style={styles.badgeText}>OWNED · TAP TO EQUIP</Text>
          </View>
        ) : locked ? (
          <Text style={styles.sub}>Out of season</Text>
        ) : (
          <View style={styles.priceTag}>
            <Text style={styles.priceText}>🪙 {item.price}</Text>
          </View>
        )}
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={styles.backBtnText}>←</Text>
        </TouchableOpacity>
        <Text style={styles.title}>🛍️  SHOP</Text>
        <View style={styles.chip}>
          <Text style={styles.chipText}>🪙 {progress.coins}</Text>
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
  chip: {
    backgroundColor: COLORS.hudBg,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: COLORS.gridLine,
  },
  chipText: { color: '#FFD700', fontWeight: '700', fontSize: 14 },
  grid: { padding: 12 },
  row: { gap: 12, marginBottom: 12 },
  card: {
    flex: 1,
    backgroundColor: COLORS.hudBg,
    borderRadius: 18,
    padding: 18,
    alignItems: 'center',
    gap: 8,
    borderWidth: 1.5,
    borderColor: COLORS.gridLine,
  },
  cardSelected: { borderColor: '#2ECC71', backgroundColor: '#2ECC7115' },
  cardLocked: { opacity: 0.5 },
  seasonTag: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: '#FDCB6E',
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  seasonText: { color: '#000', fontSize: 9, fontWeight: '900', letterSpacing: 1 },
  snakePreview: { flexDirection: 'row', gap: 3, marginBottom: 4 },
  previewSeg: { width: 20, height: 20 },
  skinEmoji: { fontSize: 32 },
  skinName: { color: '#FFF', fontSize: 16, fontWeight: '800' },
  sub: { color: '#888', fontSize: 12 },
  badge: {
    backgroundColor: '#2ECC71',
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  badgeOwned: { backgroundColor: '#3A3A5C' },
  badgeText: { color: '#FFF', fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  priceTag: {
    backgroundColor: '#FFD70033',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: '#FFD700',
  },
  priceText: { color: '#FFD700', fontWeight: '800', fontSize: 13 },
});
