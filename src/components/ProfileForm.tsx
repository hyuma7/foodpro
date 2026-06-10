import React, { useMemo, useState } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet } from 'react-native';
import { SegmentedControl } from './SegmentedControl';
import {
  Profile,
  Sex,
  Activity,
  GoalDir,
  SEX_OPTIONS,
  ACTIVITY_OPTIONS,
  GOAL_OPTIONS,
  computeTargets,
} from '../utils/profile';
import { colors, spacing, font, radius } from '../theme';

interface Props {
  initial: Profile;
  submitLabel: string;
  onSubmit: (p: Profile) => void;
  busy?: boolean;
}

const numOrNaN = (s: string) => parseFloat(s.replace(',', '.'));

export const ProfileForm: React.FC<Props> = ({ initial, submitLabel, onSubmit, busy }) => {
  const [sex, setSex] = useState<Sex>(initial.sex);
  const [age, setAge] = useState(String(initial.age));
  const [height, setHeight] = useState(String(initial.height));
  const [weight, setWeight] = useState(String(initial.weight));
  const [activity, setActivity] = useState<Activity>(initial.activity);
  const [goalDir, setGoalDir] = useState<GoalDir>(initial.goalDir);

  const ageN = numOrNaN(age);
  const heightN = numOrNaN(height);
  const weightN = numOrNaN(weight);

  const valid =
    ageN >= 5 && ageN <= 120 && heightN >= 80 && heightN <= 250 && weightN >= 20 && weightN <= 300;

  const targets = useMemo(() => {
    if (!valid) return null;
    return computeTargets({ sex, age: ageN, height: heightN, weight: weightN, activity, goalDir });
  }, [valid, sex, ageN, heightN, weightN, activity, goalDir]);

  const submit = () => {
    if (!valid) return;
    onSubmit({ sex, age: Math.round(ageN), height: heightN, weight: weightN, activity, goalDir });
  };

  return (
    <View>
      {/* 性別 */}
      <Text style={styles.label}>性別</Text>
      <SegmentedControl options={SEX_OPTIONS} value={sex} onChange={setSex} />

      {/* 年齢・身長・体重 */}
      <View style={styles.row3}>
        <NumBox label="年齢" unit="歳" value={age} onChange={setAge} />
        <NumBox label="身長" unit="cm" value={height} onChange={setHeight} />
        <NumBox label="体重" unit="kg" value={weight} onChange={setWeight} />
      </View>

      {/* 活動量 */}
      <Text style={styles.label}>活動量</Text>
      {ACTIVITY_OPTIONS.map((o) => {
        const active = o.key === activity;
        return (
          <Pressable
            key={o.key}
            onPress={() => setActivity(o.key)}
            style={[styles.actRow, active && styles.actRowActive]}
          >
            <View style={[styles.radio, active && styles.radioActive]}>
              {active ? <View style={styles.radioDot} /> : null}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.actLabel, active && { color: colors.text }]}>{o.label}</Text>
              <Text style={styles.actDesc}>{o.desc}</Text>
            </View>
            <Text style={styles.actFactor}>×{o.factor}</Text>
          </Pressable>
        );
      })}

      {/* 目標 */}
      <Text style={styles.label}>目標</Text>
      <SegmentedControl options={GOAL_OPTIONS} value={goalDir} onChange={setGoalDir} />
      <Text style={styles.goalDesc}>
        {GOAL_OPTIONS.find((o) => o.key === goalDir)?.desc}
      </Text>

      {/* 概算プレビュー */}
      <View style={styles.preview}>
        {targets ? (
          <>
            <Text style={styles.previewTitle}>1日のおすすめ目標</Text>
            {/* 筋トレの主役: タンパク質を体重1kgあたりで強調 */}
            <View style={styles.calRow}>
              <Text style={styles.calNum}>{targets.protein}</Text>
              <Text style={styles.calUnit}>g</Text>
            </View>
            <Text style={styles.proteinSub}>
              タンパク質（体重1kgあたり {(targets.protein / weightN).toFixed(1)}g）
            </Text>
            <Text style={styles.macroLine}>
              {targets.calories}kcal ・ 脂質 {targets.fat}g ・ 炭水化物 {targets.carbs}g ・
              食物繊維 {targets.fiber}g
            </Text>
          </>
        ) : (
          <Text style={styles.previewWarn}>年齢・身長・体重を正しく入力してください。</Text>
        )}
      </View>

      <Pressable
        style={[styles.submitBtn, (!valid || busy) && { opacity: 0.5 }]}
        onPress={submit}
        disabled={!valid || busy}
      >
        <Text style={styles.submitText}>{submitLabel}</Text>
      </Pressable>
    </View>
  );
};

const NumBox: React.FC<{
  label: string;
  unit: string;
  value: string;
  onChange: (v: string) => void;
}> = ({ label, unit, value, onChange }) => (
  <View style={styles.numBox}>
    <Text style={styles.numLabel}>{label}</Text>
    <View style={styles.numInputWrap}>
      <TextInput
        style={styles.numInput}
        value={value}
        onChangeText={onChange}
        keyboardType="number-pad"
        maxLength={5}
      />
      <Text style={styles.numUnit}>{unit}</Text>
    </View>
  </View>
);

const styles = StyleSheet.create({
  label: {
    fontSize: font.small,
    color: colors.subtext,
    fontWeight: '700',
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
  },
  row3: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.lg },
  numBox: { flex: 1 },
  numLabel: { fontSize: font.small, color: colors.subtext, marginBottom: 6, fontWeight: '600' },
  numInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.cardAlt,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
  },
  numInput: { flex: 1, paddingVertical: spacing.md, fontSize: font.h3, fontWeight: '800', color: colors.text },
  numUnit: { fontSize: font.small, color: colors.subtext },

  actRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.sm,
    backgroundColor: colors.card,
  },
  actRowActive: { borderColor: colors.primary, backgroundColor: '#EAF8F1' },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: colors.border,
    marginRight: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioActive: { borderColor: colors.primary },
  radioDot: { width: 11, height: 11, borderRadius: 6, backgroundColor: colors.primary },
  actLabel: { fontSize: font.body, fontWeight: '700', color: colors.subtext },
  actDesc: { fontSize: font.tiny, color: colors.subtext, marginTop: 1 },
  actFactor: { fontSize: font.small, color: colors.subtext, fontWeight: '600' },

  preview: {
    marginTop: spacing.xl,
    backgroundColor: '#EAF8F1',
    borderRadius: radius.lg,
    padding: spacing.lg,
    alignItems: 'center',
  },
  previewTitle: { fontSize: font.small, color: colors.primaryDark, fontWeight: '700' },
  calRow: { flexDirection: 'row', alignItems: 'flex-end', marginTop: spacing.xs },
  calNum: { fontSize: 44, fontWeight: '900', color: colors.primaryDark, lineHeight: 48 },
  calUnit: { fontSize: font.h3, color: colors.primaryDark, marginLeft: 6, marginBottom: 6, fontWeight: '700' },
  proteinSub: { fontSize: font.small, color: colors.primaryDark, fontWeight: '700', marginTop: 2 },
  goalDesc: { fontSize: font.tiny, color: colors.subtext, marginTop: spacing.sm },
  macroLine: { fontSize: font.small, color: colors.text, marginTop: spacing.sm, textAlign: 'center', lineHeight: 19 },
  previewWarn: { fontSize: font.small, color: colors.overshoot, fontWeight: '600' },

  submitBtn: {
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingVertical: spacing.lg,
    alignItems: 'center',
    marginTop: spacing.lg,
  },
  submitText: { color: '#fff', fontSize: font.h3, fontWeight: '800' },
});
