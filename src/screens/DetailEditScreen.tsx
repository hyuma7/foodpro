import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { format } from 'date-fns';
import { useApp } from '../context/AppContext';
import { Meal, NUTRIENTS, NutrientKey, BaseNutrientKey } from '../types';
import { getRecentMeals, updateMeal, deleteMeal } from '../db/database';
import { deletePhoto } from '../utils/image';
import { Card } from '../components/Card';
import { colors, spacing, font, radius } from '../theme';

interface FormState {
  name: string;
  date: string;
  calories: string;
  protein: string;
  fat: string;
  carbs: string;
  fiber: string;
  note: string;
}

const toForm = (m: Meal): FormState => ({
  name: m.name,
  date: m.date,
  calories: String(m.calories),
  protein: String(m.protein),
  fat: String(m.fat),
  carbs: String(m.carbs),
  fiber: String(m.fiber),
  note: m.note ?? '',
});

const numField = (s: string): number => {
  const n = parseFloat(s.replace(',', '.'));
  return Number.isFinite(n) && n >= 0 ? n : 0;
};

const NUM_FIELDS: { key: BaseNutrientKey; label: string; unit: string }[] = NUTRIENTS.map((n) => ({
  key: n.key as BaseNutrientKey,
  label: n.label,
  unit: n.unit,
}));

export default function DetailEditScreen() {
  const insets = useSafeAreaInsets();
  const { dataVersion, bumpData } = useApp();
  const [meals, setMeals] = useState<Meal[]>([]);
  const [editing, setEditing] = useState<Meal | null>(null);
  const [form, setForm] = useState<FormState | null>(null);

  const load = useCallback(() => {
    getRecentMeals().then(setMeals);
  }, []);

  useEffect(() => {
    load();
  }, [load, dataVersion]);

  const openEdit = (m: Meal) => {
    setEditing(m);
    setForm(toForm(m));
  };

  const close = () => {
    setEditing(null);
    setForm(null);
  };

  const save = async () => {
    if (!editing || !form) return;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(form.date)) {
      Alert.alert('日付の形式が不正です', 'YYYY-MM-DD の形式で入力してください。');
      return;
    }
    const updated: Meal = {
      ...editing,
      name: form.name.trim() || '食事',
      date: form.date,
      calories: numField(form.calories),
      protein: numField(form.protein),
      fat: numField(form.fat),
      carbs: numField(form.carbs),
      fiber: numField(form.fiber),
      note: form.note.trim() || null,
    };
    await updateMeal(updated);
    bumpData();
    load();
    close();
  };

  const confirmDelete = () => {
    if (!editing) return;
    Alert.alert('削除しますか？', `「${editing.name}」の記録を削除します。`, [
      { text: 'キャンセル', style: 'cancel' },
      {
        text: '削除',
        style: 'destructive',
        onPress: async () => {
          await deletePhoto(editing.photoUri);
          await deleteMeal(editing.id);
          bumpData();
          load();
          close();
        },
      },
    ]);
  };

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 120 }}>
        <View style={{ height: insets.top }} />
        <Text style={styles.title}>詳細編集</Text>
        <Text style={styles.subtitle}>記録をタップして数値を細かく調整・削除できます</Text>

        {meals.length === 0 ? (
          <Card>
            <Text style={styles.emptyText}>まだ記録がありません。</Text>
          </Card>
        ) : (
          meals.map((m) => (
            <Pressable key={m.id} onPress={() => openEdit(m)}>
              <Card style={styles.row}>
                {m.photoUri ? (
                  <Image source={{ uri: m.photoUri }} style={styles.thumb} contentFit="cover" />
                ) : (
                  <View style={[styles.thumb, styles.thumbEmpty]}>
                    <Text style={{ fontSize: 22 }}>🍽️</Text>
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <Text style={styles.name}>{m.name}</Text>
                  <Text style={styles.meta}>
                    {format(m.createdAt, 'M/d HH:mm')} ・ {Math.round(m.calories)}kcal
                  </Text>
                  <Text style={styles.macros}>
                    P{Math.round(m.protein)} / F{Math.round(m.fat)} / C{Math.round(m.carbs)} / 繊維
                    {Math.round(m.fiber)}
                  </Text>
                </View>
                <Text style={styles.chevron}>›</Text>
              </Card>
            </Pressable>
          ))
        )}
      </ScrollView>

      {/* 編集モーダル */}
      <Modal visible={!!editing} animationType="slide" transparent onRequestClose={close}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalRoot}
        >
          <View style={styles.sheet}>
            <ScrollView contentContainerStyle={{ padding: spacing.lg }}>
              <View style={styles.sheetHandle} />
              <Text style={styles.sheetTitle}>記録を編集</Text>

              {form && editing && (
                <>
                  {editing.photoUri ? (
                    <Image
                      source={{ uri: editing.photoUri }}
                      style={styles.editPhoto}
                      contentFit="cover"
                    />
                  ) : null}

                  <Field
                    label="料理名"
                    value={form.name}
                    onChange={(v) => setForm({ ...form, name: v })}
                  />
                  <Field
                    label="日付 (YYYY-MM-DD)"
                    value={form.date}
                    onChange={(v) => setForm({ ...form, date: v })}
                    keyboardType="numbers-and-punctuation"
                  />

                  <View style={styles.grid2}>
                    {NUM_FIELDS.map((f) => (
                      <View key={f.key} style={styles.half}>
                        <Field
                          label={`${f.label} (${f.unit})`}
                          value={form[f.key]}
                          onChange={(v) => setForm({ ...form, [f.key]: v })}
                          keyboardType="decimal-pad"
                        />
                      </View>
                    ))}
                  </View>

                  <Field
                    label="メモ"
                    value={form.note}
                    onChange={(v) => setForm({ ...form, note: v })}
                    multiline
                  />

                  <Pressable style={styles.saveBtn} onPress={save}>
                    <Text style={styles.saveBtnText}>保存</Text>
                  </Pressable>
                  <View style={styles.modalBtnRow}>
                    <Pressable style={styles.cancelBtn} onPress={close}>
                      <Text style={styles.cancelBtnText}>キャンセル</Text>
                    </Pressable>
                    <Pressable style={styles.deleteBtn} onPress={confirmDelete}>
                      <Text style={styles.deleteBtnText}>削除</Text>
                    </Pressable>
                  </View>
                </>
              )}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const Field: React.FC<{
  label: string;
  value: string;
  onChange: (v: string) => void;
  keyboardType?: any;
  multiline?: boolean;
}> = ({ label, value, onChange, keyboardType, multiline }) => (
  <View style={{ marginBottom: spacing.md }}>
    <Text style={styles.fieldLabel}>{label}</Text>
    <TextInput
      style={[styles.input, multiline && { height: 70, textAlignVertical: 'top' }]}
      value={value}
      onChangeText={onChange}
      keyboardType={keyboardType}
      multiline={multiline}
      placeholderTextColor={colors.subtext}
    />
  </View>
);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  title: { fontSize: font.h1, fontWeight: '800', color: colors.text },
  subtitle: { fontSize: font.body, color: colors.subtext, marginTop: 2, marginBottom: spacing.lg },
  emptyText: { fontSize: font.body, color: colors.subtext },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md },
  thumb: { width: 60, height: 60, borderRadius: radius.md, backgroundColor: colors.cardAlt },
  thumbEmpty: { alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: font.body, fontWeight: '700', color: colors.text },
  meta: { fontSize: font.small, color: colors.subtext, marginTop: 2 },
  macros: { fontSize: font.tiny, color: colors.subtext, marginTop: 2 },
  chevron: { fontSize: 26, color: colors.subtext },

  modalRoot: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: {
    backgroundColor: colors.bg,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    maxHeight: '92%',
  },
  sheetHandle: {
    alignSelf: 'center',
    width: 40,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.border,
    marginBottom: spacing.md,
  },
  sheetTitle: { fontSize: font.h2, fontWeight: '800', color: colors.text, marginBottom: spacing.lg },
  editPhoto: { width: '100%', height: 180, borderRadius: radius.lg, marginBottom: spacing.lg },
  fieldLabel: { fontSize: font.small, color: colors.subtext, marginBottom: 6, fontWeight: '600' },
  input: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    fontSize: font.body,
    color: colors.text,
    borderWidth: 1,
    borderColor: colors.border,
  },
  grid2: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  half: { width: '48%' },
  saveBtn: {
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingVertical: spacing.lg,
    alignItems: 'center',
    marginTop: spacing.sm,
  },
  saveBtnText: { color: '#fff', fontSize: font.h3, fontWeight: '800' },
  modalBtnRow: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.md },
  cancelBtn: {
    flex: 1,
    paddingVertical: spacing.lg,
    alignItems: 'center',
    borderRadius: radius.md,
    backgroundColor: colors.cardAlt,
  },
  cancelBtnText: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  deleteBtn: {
    flex: 1,
    paddingVertical: spacing.lg,
    alignItems: 'center',
    borderRadius: radius.md,
    backgroundColor: colors.danger + '15',
  },
  deleteBtnText: { color: colors.danger, fontSize: font.body, fontWeight: '700' },
});
