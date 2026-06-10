import React, { useEffect, useState } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Switch,
  Alert,
} from 'react-native';
import { useApp } from '../context/AppContext';
import {
  NUTRIENTS,
  PREMIUM_CATEGORIES,
  nutrientsByCategory,
  NutrientKey,
  Template,
} from '../types';
import { colors, spacing, font, radius } from '../theme';

type Mode = 'meal' | 'template';

interface Props {
  visible: boolean;
  mode: Mode;
  editingTemplate?: Template | null;
  onClose: () => void;
}

const numOf = (s: string) => {
  const n = parseFloat((s ?? '').replace(',', '.'));
  return Number.isFinite(n) && n >= 0 ? n : 0;
};

export const AddSheet: React.FC<Props> = ({ visible, mode, editingTemplate, onClose }) => {
  const { unlocked, addManualMeal, addTemplate, editTemplate, removeTemplate } = useApp();
  const [name, setName] = useState('');
  const [vals, setVals] = useState<Record<string, string>>({});
  const [saveAsTemplate, setSaveAsTemplate] = useState(false);

  useEffect(() => {
    if (!visible) return;
    if (editingTemplate) {
      setName(editingTemplate.name);
      const v: Record<string, string> = {};
      for (const n of NUTRIENTS) v[n.key] = String((editingTemplate as any)[n.key] ?? 0);
      for (const [k, val] of Object.entries(editingTemplate.extra ?? {})) v[k] = String(val);
      setVals(v);
    } else {
      setName('');
      setVals({});
    }
    setSaveAsTemplate(false);
  }, [visible, editingTemplate]);

  const setVal = (k: string, v: string) => setVals((prev) => ({ ...prev, [k]: v }));

  const buildPayload = () => {
    const base = {
      calories: numOf(vals.calories),
      protein: numOf(vals.protein),
      fat: numOf(vals.fat),
      carbs: numOf(vals.carbs),
      fiber: numOf(vals.fiber),
    };
    const extra: Record<string, number> = {};
    if (unlocked) {
      for (const cat of PREMIUM_CATEGORIES) {
        for (const n of nutrientsByCategory(cat.key)) {
          const val = numOf(vals[n.key]);
          if (val > 0) extra[n.key] = val;
        }
      }
    }
    return { base, extra };
  };

  const onSave = async () => {
    const { base, extra } = buildPayload();
    if (mode === 'template' || (mode === 'meal' && saveAsTemplate)) {
      if (!name.trim()) {
        Alert.alert('名前を入力してください', 'テンプレートには名前が必要です。');
        return;
      }
    }
    if (mode === 'meal') {
      await addManualMeal({ name, ...base, extra, note: '手動で追加' });
      if (saveAsTemplate) {
        await addTemplate({ name: name.trim(), ...base, extra });
      }
    } else if (editingTemplate) {
      await editTemplate({ ...editingTemplate, name: name.trim(), ...base, extra });
    } else {
      await addTemplate({ name: name.trim(), ...base, extra });
    }
    onClose();
  };

  const onDelete = () => {
    if (!editingTemplate) return;
    Alert.alert('削除しますか？', `「${editingTemplate.name}」を削除します。`, [
      { text: 'キャンセル', style: 'cancel' },
      {
        text: '削除',
        style: 'destructive',
        onPress: async () => {
          await removeTemplate(editingTemplate.id);
          onClose();
        },
      },
    ]);
  };

  const title =
    mode === 'meal' ? '手動で追加' : editingTemplate ? 'テンプレートを編集' : 'テンプレートを作成';

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.root}
      >
        <View style={styles.sheet}>
          <ScrollView contentContainerStyle={{ padding: spacing.lg }} keyboardShouldPersistTaps="handled">
            <View style={styles.handle} />
            <Text style={styles.title}>{title}</Text>

            <Text style={styles.label}>名前</Text>
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={setName}
              placeholder={mode === 'template' ? '例: プロテイン1杯' : '例: 朝食'}
              placeholderTextColor={colors.subtext}
            />

            <Text style={styles.section}>基本</Text>
            <View style={styles.grid}>
              {NUTRIENTS.map((n) => (
                <NumberField
                  key={n.key}
                  label={`${n.label} (${n.unit})`}
                  color={n.color}
                  value={vals[n.key] ?? ''}
                  onChange={(v) => setVal(n.key, v)}
                />
              ))}
            </View>

            {unlocked ? (
              PREMIUM_CATEGORIES.map((cat) => (
                <View key={cat.key}>
                  <Text style={styles.section}>{cat.label}</Text>
                  <View style={styles.grid}>
                    {nutrientsByCategory(cat.key).map((n) => (
                      <NumberField
                        key={n.key}
                        label={`${n.label} (${n.unit})`}
                        color={n.color}
                        value={vals[n.key] ?? ''}
                        onChange={(v) => setVal(n.key, v)}
                      />
                    ))}
                  </View>
                </View>
              ))
            ) : (
              <Text style={styles.lockedHint}>🔒 ビタミン・ミネラル・メンタル系は有料で入力できます。</Text>
            )}

            {mode === 'meal' ? (
              <View style={styles.switchRow}>
                <Text style={styles.switchLabel}>テンプレートにも保存</Text>
                <Switch
                  value={saveAsTemplate}
                  onValueChange={setSaveAsTemplate}
                  trackColor={{ true: colors.primary }}
                />
              </View>
            ) : null}

            <Pressable style={styles.saveBtn} onPress={onSave}>
              <Text style={styles.saveText}>{mode === 'meal' ? '記録する' : '保存'}</Text>
            </Pressable>

            <View style={styles.btnRow}>
              <Pressable style={styles.cancelBtn} onPress={onClose}>
                <Text style={styles.cancelText}>キャンセル</Text>
              </Pressable>
              {mode === 'template' && editingTemplate ? (
                <Pressable style={styles.deleteBtn} onPress={onDelete}>
                  <Text style={styles.deleteText}>削除</Text>
                </Pressable>
              ) : null}
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const NumberField: React.FC<{
  label: string;
  color: string;
  value: string;
  onChange: (v: string) => void;
}> = ({ label, color, value, onChange }) => (
  <View style={styles.numBox}>
    <View style={styles.numLabelRow}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text style={styles.numLabel}>{label}</Text>
    </View>
    <TextInput
      style={styles.numInput}
      value={value}
      onChangeText={onChange}
      keyboardType="decimal-pad"
      placeholder="0"
      placeholderTextColor={colors.subtext}
    />
  </View>
);

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: {
    backgroundColor: colors.bg,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    maxHeight: '92%',
  },
  handle: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: colors.border, marginBottom: spacing.md },
  title: { fontSize: font.h2, fontWeight: '800', color: colors.text, marginBottom: spacing.lg },
  label: { fontSize: font.small, color: colors.subtext, fontWeight: '700', marginBottom: 6 },
  section: { fontSize: font.small, color: colors.subtext, fontWeight: '700', marginTop: spacing.lg, marginBottom: spacing.sm },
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
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  numBox: { width: '48%', marginBottom: spacing.md },
  numLabelRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 4 },
  dot: { width: 8, height: 8, borderRadius: 4, marginRight: 6 },
  numLabel: { fontSize: font.tiny, color: colors.subtext, fontWeight: '600' },
  numInput: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    fontSize: font.h3,
    fontWeight: '800',
    color: colors.text,
    borderWidth: 1,
    borderColor: colors.border,
  },
  lockedHint: { fontSize: font.small, color: colors.subtext, marginTop: spacing.lg },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: spacing.lg },
  switchLabel: { fontSize: font.body, fontWeight: '700', color: colors.text },
  saveBtn: { backgroundColor: colors.primary, borderRadius: radius.md, paddingVertical: spacing.lg, alignItems: 'center', marginTop: spacing.lg },
  saveText: { color: '#fff', fontSize: font.h3, fontWeight: '800' },
  btnRow: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.md },
  cancelBtn: { flex: 1, paddingVertical: spacing.lg, alignItems: 'center', borderRadius: radius.md, backgroundColor: colors.cardAlt },
  cancelText: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  deleteBtn: { flex: 1, paddingVertical: spacing.lg, alignItems: 'center', borderRadius: radius.md, backgroundColor: colors.danger + '15' },
  deleteText: { color: colors.danger, fontSize: font.body, fontWeight: '700' },
});
