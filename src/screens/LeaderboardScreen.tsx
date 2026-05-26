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
import { getLeaderboard } from '../utils/storage';
import { LeaderboardEntry } from '../utils/types';

type Props = {
  navigation: NativeStackNavigationProp<RootStackParamList, 'Leaderboard'>;
};

const MEDAL = ['🥇', '🥈', '🥉'];

export default function LeaderboardScreen({ navigation }: Props) {
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);

  useEffect(() => {
    getLeaderboard().then(setEntries);
  }, []);

  const renderEntry = ({ item, index }: { item: LeaderboardEntry; index: number }) => {
    const skin = SKINS.find((s) => s.id === item.skinId) ?? SKINS[0];
    const isTop3 = index < 3;

    return (
      <View style={[styles.row, isTop3 && styles.rowTop]}>
        <Text style={styles.rank}>
          {index < 3 ? MEDAL[index] : `#${index + 1}`}
        </Text>
        <Text style={styles.skinEmoji}>{skin.emoji}</Text>
        <View style={styles.info}>
          <Text style={styles.skinName}>{skin.name}</Text>
          <Text style={styles.date}>{item.date}</Text>
        </View>
        <Text style={[styles.score, isTop3 && styles.scoreTop]}>
          {item.score}
        </Text>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />

      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={styles.backBtnText}>←</Text>
        </TouchableOpacity>
        <Text style={styles.title}>🏆  LEADERBOARD</Text>
        <View style={{ width: 44 }} />
      </View>

      {entries.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyEmoji}>🎮</Text>
          <Text style={styles.emptyTitle}>No scores yet</Text>
          <Text style={styles.emptySubtitle}>Play your first game to see scores here!</Text>
          <TouchableOpacity
            style={styles.playBtn}
            onPress={() => navigation.navigate('Game')}
          >
            <Text style={styles.playBtnText}>▶  PLAY NOW</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={entries}
          renderItem={renderEntry}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
        />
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
  title: { color: '#FFF', fontSize: 18, fontWeight: '900', letterSpacing: 1 },
  list: { paddingHorizontal: 16, paddingTop: 8 },
  separator: { height: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.hudBg,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: COLORS.gridLine,
    gap: 12,
  },
  rowTop: {
    borderColor: '#FFD70040',
    backgroundColor: '#FFD70010',
  },
  rank: { fontSize: 22, width: 36, textAlign: 'center' },
  skinEmoji: { fontSize: 26 },
  info: { flex: 1 },
  skinName: { color: '#FFF', fontWeight: '700', fontSize: 15 },
  date: { color: '#666', fontSize: 12, marginTop: 2 },
  score: { color: '#FFF', fontWeight: '900', fontSize: 24 },
  scoreTop: { color: '#FFD700' },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 32,
  },
  emptyEmoji: { fontSize: 64 },
  emptyTitle: { color: '#FFF', fontSize: 24, fontWeight: '900' },
  emptySubtitle: { color: '#888', fontSize: 15, textAlign: 'center' },
  playBtn: {
    backgroundColor: '#2ECC71',
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 36,
    marginTop: 16,
  },
  playBtnText: { color: '#000', fontWeight: '900', fontSize: 16, letterSpacing: 1 },
});
