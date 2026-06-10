import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors, radius, spacing, font } from '../theme';
import { NutrientMeta } from '../types';

interface Props {
  meta: NutrientMeta;
  value: number; // 実績
  goal: number; // 目標
}

export const NutrientProgressBar: React.FC<Props> = ({ meta, value, goal }) => {
  const ratio = goal > 0 ? value / goal : 0;
  const fillPct = Math.max(0, Math.min(1, ratio)) * 100;

  let tag = 'OK';
  let tagColor = colors.primary;
  if (ratio < 0.7) {
    tag = '不足';
    tagColor = colors.danger;
  } else if (ratio < 1.0) {
    tag = 'あと少し';
    tagColor = colors.overshoot;
  } else if (ratio > 1.15) {
    tag = 'オーバー';
    tagColor = colors.overshoot;
  } else {
    tag = '達成';
    tagColor = colors.primary;
  }

  return (
    <View style={styles.row}>
      <View style={styles.header}>
        <View style={styles.left}>
          <View style={[styles.dot, { backgroundColor: meta.color }]} />
          <Text style={styles.label}>{meta.label}</Text>
          <View style={[styles.tag, { backgroundColor: tagColor + '22' }]}>
            <Text style={[styles.tagText, { color: tagColor }]}>{tag}</Text>
          </View>
        </View>
        <Text style={styles.value}>
          <Text style={styles.valueNum}>{Math.round(value)}</Text>
          <Text style={styles.valueGoal}>
            {' '}
            / {Math.round(goal)} {meta.unit}
          </Text>
        </Text>
      </View>
      <View style={styles.track}>
        <View
          style={[
            styles.fill,
            { width: `${fillPct}%`, backgroundColor: ratio > 1.15 ? colors.overshoot : meta.color },
          ]}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  row: { marginBottom: spacing.lg },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  left: { flexDirection: 'row', alignItems: 'center', flexShrink: 1 },
  dot: { width: 10, height: 10, borderRadius: 5, marginRight: spacing.sm },
  label: { fontSize: font.body, fontWeight: '700', color: colors.text },
  tag: {
    marginLeft: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
  },
  tagText: { fontSize: font.tiny, fontWeight: '700' },
  value: { fontSize: font.small },
  valueNum: { fontSize: font.body, fontWeight: '800', color: colors.text },
  valueGoal: { fontSize: font.small, color: colors.subtext },
  track: {
    height: 10,
    borderRadius: radius.pill,
    backgroundColor: colors.track,
    overflow: 'hidden',
  },
  fill: { height: '100%', borderRadius: radius.pill },
});
