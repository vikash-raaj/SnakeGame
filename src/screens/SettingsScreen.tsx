import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, StatusBar, ScrollView, Switch, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../App';
import { COLORS } from '../utils/constants';
import { useProgress, Settings } from '../progress/store';
import { playFx } from '../feedback';

type Props = {
  navigation: NativeStackNavigationProp<RootStackParamList, 'Settings'>;
};

const SENS_OPTIONS: { key: Settings['sensitivity']; label: string }[] = [
  { key: 'low', label: 'Relaxed' },
  { key: 'normal', label: 'Normal' },
  { key: 'high', label: 'Quick' },
];

export default function SettingsScreen({ navigation }: Props) {
  const { progress, updateSettings, replayTutorial, resetProgress } = useProgress();
  const s = progress.settings;

  const toggle = (key: 'sound' | 'haptics' | 'minimap', value: boolean) => {
    updateSettings({ [key]: value } as Partial<Settings>);
    if (key !== 'minimap') playFx('tap');
  };

  const confirmReset = () => {
    Alert.alert(
      'Reset all progress?',
      'This clears coins, skins, missions, achievements and your streak. Scores stay.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Reset', style: 'destructive', onPress: resetProgress },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={styles.backBtnText}>←</Text>
        </TouchableOpacity>
        <Text style={styles.title}>⚙️  SETTINGS</Text>
        <View style={{ width: 44 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.section}>AUDIO & FEEL</Text>
        <Row label="Sound effects" value={s.sound} onChange={(v) => toggle('sound', v)} />
        <Row label="Haptic feedback" value={s.haptics} onChange={(v) => toggle('haptics', v)} />

        <Text style={styles.section}>ARENA CONTROLS</Text>
        <View style={styles.row}>
          <Text style={styles.label}>Steering speed</Text>
          <View style={styles.segment}>
            {SENS_OPTIONS.map((o) => (
              <TouchableOpacity
                key={o.key}
                style={[styles.segBtn, s.sensitivity === o.key && styles.segBtnActive]}
                onPress={() => {
                  updateSettings({ sensitivity: o.key });
                  playFx('tap');
                }}
              >
                <Text style={[styles.segText, s.sensitivity === o.key && styles.segTextActive]}>
                  {o.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
        <Row label="Show minimap" value={s.minimap} onChange={(v) => toggle('minimap', v)} />

        <Text style={styles.section}>HELP</Text>
        <TouchableOpacity
          style={styles.action}
          onPress={() => {
            replayTutorial();
            navigation.navigate('Arena');
          }}
        >
          <Text style={styles.actionText}>📖  Replay Arena tutorial</Text>
        </TouchableOpacity>

        <Text style={styles.section}>DANGER ZONE</Text>
        <TouchableOpacity style={[styles.action, styles.dangerBtn]} onPress={confirmReset}>
          <Text style={[styles.actionText, styles.dangerText]}>🗑  Reset all progress</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

function Row({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ false: '#333', true: '#2ECC71' }}
        thumbColor="#FFF"
      />
    </View>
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
  content: { padding: 16, gap: 10, paddingBottom: 40 },
  section: { color: '#666', fontSize: 11, letterSpacing: 2, marginTop: 12, fontWeight: '700' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.hudBg,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.gridLine,
    gap: 10,
  },
  label: { color: '#FFF', fontSize: 15, fontWeight: '700' },
  segment: { flexDirection: 'row', gap: 4 },
  segBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.gridLine,
  },
  segBtnActive: { backgroundColor: '#2ECC71', borderColor: '#2ECC71' },
  segText: { color: '#888', fontWeight: '800', fontSize: 12 },
  segTextActive: { color: '#000' },
  action: {
    backgroundColor: COLORS.hudBg,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.gridLine,
  },
  actionText: { color: '#FFF', fontSize: 15, fontWeight: '700' },
  dangerBtn: { borderColor: '#FF475799' },
  dangerText: { color: '#FF4757' },
});
