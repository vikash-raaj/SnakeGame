import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, StatusBar, FlatList, Alert, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Rect } from 'react-native-svg';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../App';
import { COLORS, SKINS } from '../utils/constants';
import { getSelectedSkin, setSelectedSkin } from '../utils/storage';
import { Skin } from '../utils/types';
import { useProgress } from '../progress/store';
import { FACES, BACKGROUNDS, findBackground, Face, Background } from '../progress/cosmetics';
import { HexFloor, SnakeArt, Pattern } from '../arena/art';
import { playFx } from '../feedback';

type Props = {
  navigation: NativeStackNavigationProp<RootStackParamList, 'Wardrobe'>;
};

type Tab = 'background' | 'skins' | 'faces';

const TABS: { key: Tab; label: string; icon: string }[] = [
  { key: 'background', label: 'Background', icon: '🧩' },
  { key: 'skins', label: 'Skins', icon: '🎨' },
  { key: 'faces', label: 'Faces', icon: '😜' },
];

const PREVIEW_W = 300;
const PREVIEW_H = 130;

export default function WardrobeScreen({ navigation }: Props) {
  const { progress, buySkin, buyFace, buyBackground, equipFace, equipBackground } = useProgress();
  const [tab, setTab] = useState<Tab>('skins');
  const [selectedSkin, setSelectedSkinState] = useState('classic');

  useEffect(() => {
    getSelectedSkin().then(setSelectedSkinState);
  }, []);

  const skin: Skin = SKINS.find((s) => s.id === selectedSkin) ?? SKINS[0];
  const bg = findBackground(progress.equippedBackground);
  const currentMonth = new Date().getMonth() + 1;

  const equipSkin = async (s: Skin) => {
    setSelectedSkinState(s.id);
    await setSelectedSkin(s.id);
    playFx('tap');
  };

  const onSkin = (s: Skin) => {
    if (progress.owned.includes(s.id)) return equipSkin(s);
    const inSeason = !s.season || s.season.months.includes(currentMonth);
    if (!inSeason) return Alert.alert('Out of season', `${s.name} is a ${s.season?.label} skin.`);
    if (progress.coins < s.price) return Alert.alert('Not enough coins', `You need ${s.price} coins. Play Arena to earn more.`);
    Alert.alert(`Buy ${s.name}?`, `${s.price} coins`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Buy',
        onPress: () => {
          if (buySkin(s.id)) {
            playFx('coin');
            equipSkin(s);
          }
        },
      },
    ]);
  };

  const onFace = (f: Face) => {
    if (!progress.ownedFaces.includes(f.id)) {
      if (progress.coins < f.price) return Alert.alert('Not enough coins', `You need ${f.price} coins.`);
      return Alert.alert(`Buy ${f.name}?`, `${f.price} coins`, [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Buy',
          onPress: () => {
            if (buyFace(f.id)) {
              playFx('coin');
              equipFace(f.id);
            }
          },
        },
      ]);
    }
    equipFace(f.id);
    playFx('tap');
  };

  const onBackground = (b: Background) => {
    if (!progress.ownedBackgrounds.includes(b.id)) {
      if (progress.coins < b.price) return Alert.alert('Not enough coins', `You need ${b.price} coins.`);
      return Alert.alert(`Buy ${b.name}?`, `${b.price} coins`, [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Buy',
          onPress: () => {
            if (buyBackground(b.id)) {
              playFx('coin');
              equipBackground(b.id);
            }
          },
        },
      ]);
    }
    equipBackground(b.id);
    playFx('tap');
  };

  // Points for the preview snake, head on the right.
  const previewPoints = useMemo(() => {
    const pts: { x: number; y: number }[] = [];
    const startX = PREVIEW_W - 50;
    for (let i = 0; i < 26; i++) {
      pts.push({ x: startX - i * 9, y: PREVIEW_H / 2 + Math.sin(i * 0.35) * 10 });
    }
    return pts;
  }, []);

  const pattern = (skin.pattern ?? 'solid') as Pattern;
  const face = progress.equippedFace;

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />

      {/* Header: back, gold banner, coins */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.closeBtn}>
          <Text style={styles.closeText}>✕</Text>
        </TouchableOpacity>
        <View style={styles.bannerWrap}>
          <View style={styles.ribbonTailL} />
          <View style={styles.banner}>
            <Text style={styles.bannerText}>Wardrobe</Text>
          </View>
          <View style={styles.ribbonTailR} />
        </View>
        <TouchableOpacity
          style={styles.coinChip}
          onPress={() => Alert.alert('Earn coins', 'Play Arena, finish missions, and claim your daily reward.')}
        >
          <Text style={styles.coinText}>🪙 {progress.coins}</Text>
          <Text style={styles.plus}>＋</Text>
        </TouchableOpacity>
      </View>

      {/* Live preview on the equipped background */}
      <View style={[styles.previewCard, { backgroundColor: bg.base }]}>
        <Svg width={PREVIEW_W} height={PREVIEW_H} style={StyleSheet.absoluteFill}>
          <HexFloor w={PREVIEW_W} h={PREVIEW_H} anchor={{ x: 0, y: 0 }} spacing={24} colors={bg} />
        </Svg>
        <Svg width={PREVIEW_W} height={PREVIEW_H}>
          <SnakeArt
            points={previewPoints}
            radius={11}
            style={{ body: skin.bodyColor, head: skin.headColor, eye: skin.eyeColor }}
            pattern={pattern}
            accent={skin.accent}
            face={face}
            angle={0}
            boosting={false}
          />
        </Svg>
      </View>

      {/* Item grid for the active tab */}
      <ScrollView contentContainerStyle={styles.grid}>
        {tab === 'skins' && (
          <View style={styles.swatchWrap}>
            {SKINS.map((s) => {
              const owned = progress.owned.includes(s.id);
              const active = selectedSkin === s.id;
              return (
                <TouchableOpacity key={s.id} onPress={() => onSkin(s)} style={styles.swatchCell}>
                  <View
                    style={[
                      styles.swatch,
                      { backgroundColor: s.bodyColor },
                      active && styles.swatchActive,
                      !owned && styles.swatchLocked,
                    ]}
                  >
                    <Text style={styles.swatchEmoji}>{owned ? '' : '🔒'}</Text>
                  </View>
                  <Text style={styles.swatchLabel}>
                    {owned ? s.name : `🪙${s.price}`}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {tab === 'faces' && (
          <View style={styles.swatchWrap}>
            {FACES.map((f) => {
              const owned = progress.ownedFaces.includes(f.id);
              const active = progress.equippedFace === f.id;
              return (
                <TouchableOpacity key={f.id} onPress={() => onFace(f)} style={styles.faceCell}>
                  <View style={[styles.faceCard, active && styles.swatchActive]}>
                    <Svg width={64} height={64}>
                      <SnakeArt
                        points={[{ x: 32, y: 32 }]}
                        radius={18}
                        style={{ body: skin.bodyColor, head: skin.headColor, eye: skin.eyeColor }}
                        pattern="solid"
                        face={f.id}
                        angle={0}
                        boosting={false}
                      />
                    </Svg>
                  </View>
                  <Text style={styles.swatchLabel}>{owned ? f.name : `🪙${f.price}`}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {tab === 'background' && (
          <View style={styles.swatchWrap}>
            {BACKGROUNDS.map((b) => {
              const owned = progress.ownedBackgrounds.includes(b.id);
              const active = progress.equippedBackground === b.id;
              return (
                <TouchableOpacity key={b.id} onPress={() => onBackground(b)} style={styles.bgCell}>
                  <View style={[styles.bgCard, { backgroundColor: b.base }, active && styles.swatchActive]}>
                    <Svg width={120} height={70} style={StyleSheet.absoluteFill}>
                      <HexFloor w={120} h={70} anchor={{ x: 0, y: 0 }} spacing={16} colors={b} />
                    </Svg>
                  </View>
                  <Text style={styles.swatchLabel}>{owned ? b.name : `🪙${b.price}`}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Bottom tabs */}
      <View style={styles.tabBar}>
        {TABS.map((t) => (
          <TouchableOpacity
            key={t.key}
            style={[styles.tabBtn, tab === t.key && styles.tabBtnActive]}
            onPress={() => setTab(t.key)}
          >
            <Text style={styles.tabIcon}>{t.icon}</Text>
            <Text style={styles.tabLabel}>{t.label}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#3A3A5C',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeText: { color: '#FFF', fontSize: 16, fontWeight: '800' },
  bannerWrap: { flexDirection: 'row', alignItems: 'center' },
  ribbonTailL: {
    width: 0,
    height: 0,
    borderTopWidth: 14,
    borderBottomWidth: 14,
    borderRightWidth: 12,
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
    borderRightColor: '#8A5A12',
    marginRight: -2,
  },
  ribbonTailR: {
    width: 0,
    height: 0,
    borderTopWidth: 14,
    borderBottomWidth: 14,
    borderLeftWidth: 12,
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
    borderLeftColor: '#8A5A12',
    marginLeft: -2,
  },
  banner: {
    backgroundColor: '#D9A441',
    borderRadius: 10,
    paddingHorizontal: 26,
    paddingVertical: 6,
    borderWidth: 2,
    borderColor: '#8A5A12',
  },
  bannerText: { color: '#2B1A05', fontWeight: '900', fontSize: 17, letterSpacing: 1 },
  coinChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E1E36',
    borderRadius: 16,
    paddingLeft: 10,
    paddingRight: 4,
    paddingVertical: 4,
    gap: 6,
    borderWidth: 1,
    borderColor: COLORS.gridLine,
  },
  coinText: { color: '#FFD700', fontWeight: '800', fontSize: 13 },
  plus: {
    color: '#000',
    backgroundColor: '#2ECC71',
    width: 22,
    height: 22,
    borderRadius: 11,
    textAlign: 'center',
    lineHeight: 22,
    fontWeight: '900',
  },
  previewCard: {
    alignSelf: 'center',
    width: PREVIEW_W,
    height: PREVIEW_H,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.gridLine,
  },
  grid: { padding: 16, paddingBottom: 24 },
  swatchWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, justifyContent: 'center' },
  swatchCell: { width: 62, alignItems: 'center', gap: 4 },
  swatch: {
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  swatchActive: { borderColor: '#FFD700' },
  swatchLocked: { opacity: 0.55 },
  swatchEmoji: { fontSize: 16 },
  swatchLabel: { color: '#DDD', fontSize: 11, fontWeight: '700', textAlign: 'center' },
  faceCell: { width: 92, alignItems: 'center', gap: 6 },
  faceCard: {
    width: 76,
    height: 76,
    borderRadius: 14,
    backgroundColor: '#1E1E36',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  bgCell: { width: 130, alignItems: 'center', gap: 6 },
  bgCard: {
    width: 120,
    height: 70,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  tabBar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.gridLine,
    backgroundColor: '#11111F',
  },
  tabBtn: { alignItems: 'center', paddingHorizontal: 14, paddingVertical: 4, borderRadius: 12, gap: 2 },
  tabBtnActive: { backgroundColor: '#1E1E36' },
  tabIcon: { fontSize: 22 },
  tabLabel: { color: '#AAA', fontSize: 11, fontWeight: '700' },
});
