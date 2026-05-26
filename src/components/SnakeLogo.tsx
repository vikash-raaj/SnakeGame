import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

export default function SnakeLogo() {
  // S-shaped snake made of colored View segments
  const bodyColor = '#22C55E';
  const headColor = '#16A34A';
  const seg = 18; // segment size
  const gap = 3;
  const step = seg + gap;

  const segments: { x: number; y: number; isHead?: boolean; isTail?: boolean }[] = [
    // Row 1: left → right (tail on left)
    { x: 0, y: 0, isTail: true },
    { x: 1, y: 0 },
    { x: 2, y: 0 },
    { x: 3, y: 0 },
    { x: 4, y: 0 },
    // Turn down (right side)
    { x: 4, y: 1 },
    { x: 4, y: 2 },
    // Row 2: right → left
    { x: 3, y: 2 },
    { x: 2, y: 2 },
    { x: 1, y: 2 },
    { x: 0, y: 2 },
    // Turn down (left side)
    { x: 0, y: 3 },
    { x: 0, y: 4 },
    // Row 3: left → right (head on right)
    { x: 1, y: 4 },
    { x: 2, y: 4 },
    { x: 3, y: 4 },
    { x: 4, y: 4, isHead: true },
  ];

  const gridW = 5 * step + seg;
  const gridH = 5 * step + seg;

  return (
    <View style={styles.wrapper}>
      {/* Snake grid */}
      <View style={[styles.grid, { width: gridW, height: gridH }]}>
        {segments.map((s, i) => {
          const progress = i / (segments.length - 1);
          const opacity = 1 - progress * 0.3;
          return (
            <View
              key={i}
              style={[
                styles.seg,
                {
                  left: s.x * step,
                  top: s.y * step,
                  width: seg,
                  height: seg,
                  backgroundColor: s.isHead ? headColor : bodyColor,
                  borderRadius: s.isHead ? seg * 0.4 : s.isTail ? seg * 0.45 : seg * 0.25,
                  opacity,
                  // Shadow-like inner highlight on head
                  borderTopWidth: s.isHead ? 2 : 0,
                  borderLeftWidth: s.isHead ? 2 : 0,
                  borderColor: '#4ADE80',
                },
              ]}
            >
              {s.isHead && (
                <>
                  <View style={[styles.eye, { left: 3, top: 3 }]} />
                  <View style={[styles.eye, { right: 3, top: 3 }]} />
                  <View style={styles.tongue} />
                </>
              )}
            </View>
          );
        })}
      </View>

      {/* Title */}
      <View style={styles.titleRow}>
        <Text style={styles.titleText}>SNAKE</Text>
        <View style={styles.clashBadge}>
          <Text style={styles.clashText}>CLASH</Text>
        </View>
      </View>

      {/* Dots decoration */}
      <View style={styles.dotsRow}>
        {['#22C55E', '#16A34A', '#15803D', '#166534', '#14532D'].map((c, i) => (
          <View key={i} style={[styles.dot, { backgroundColor: c }]} />
        ))}
      </View>

      <Text style={styles.tagline}>EAT  ·  GROW  ·  SURVIVE</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { alignItems: 'center', gap: 12 },
  grid: { position: 'relative' },
  seg: { position: 'absolute' },
  eye: {
    position: 'absolute',
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#FACC15',
  },
  tongue: {
    position: 'absolute',
    bottom: -5,
    left: '50%',
    marginLeft: -1,
    width: 2,
    height: 5,
    backgroundColor: '#EF4444',
    borderRadius: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 4,
  },
  titleText: {
    fontSize: 38,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 8,
  },
  clashBadge: {
    backgroundColor: '#22C55E',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginTop: 2,
  },
  clashText: {
    color: '#000000',
    fontWeight: '900',
    fontSize: 14,
    letterSpacing: 3,
  },
  dotsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  tagline: {
    color: '#374151',
    fontSize: 11,
    letterSpacing: 3,
    fontWeight: '600',
  },
});
