import React, { useState } from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet } from 'react-native';
import { useApp } from '../context/AppContext';
import { Card } from './Card';
import { AddSheet } from './AddSheet';
import { Template } from '../types';
import { colors, spacing, font, radius } from '../theme';

export const QuickAddCard: React.FC = () => {
  const { templates, addMealFromTemplate } = useApp();
  const [sheet, setSheet] = useState<{ mode: 'meal' | 'template'; tpl?: Template | null } | null>(
    null
  );
  const [flashId, setFlashId] = useState<number | null>(null);

  const quickAdd = async (t: Template) => {
    await addMealFromTemplate(t);
    setFlashId(t.id);
    setTimeout(() => setFlashId((cur) => (cur === t.id ? null : cur)), 900);
  };

  return (
    <Card>
      <Text style={styles.title}>クイック追加</Text>

      {templates.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsRow}
        >
          {templates.map((t) => (
            <Pressable
              key={t.id}
              onPress={() => quickAdd(t)}
              onLongPress={() => setSheet({ mode: 'template', tpl: t })}
              style={styles.chip}
            >
              <Text style={styles.chipName} numberOfLines={1}>
                {t.name}
              </Text>
              <Text style={styles.chipKcal}>{Math.round(t.calories)} kcal</Text>
              {flashId === t.id ? (
                <View style={styles.flash}>
                  <Text style={styles.flashText}>✓ 追加</Text>
                </View>
              ) : null}
            </Pressable>
          ))}
        </ScrollView>
      ) : (
        <Text style={styles.empty}>
          よく食べるもの（例: プロテイン1杯=タンパク質25g）をテンプレ化すると、ワンタップで記録できます。
        </Text>
      )}

      <View style={styles.btnRow}>
        <Pressable style={styles.btn} onPress={() => setSheet({ mode: 'meal' })}>
          <Text style={styles.btnText}>✏️ 手動で追加</Text>
        </Pressable>
        <Pressable style={[styles.btn, styles.btnAlt]} onPress={() => setSheet({ mode: 'template' })}>
          <Text style={styles.btnTextAlt}>⭐ テンプレート作成</Text>
        </Pressable>
      </View>
      {templates.length > 0 ? (
        <Text style={styles.hint}>テンプレートは長押しで編集・削除できます。</Text>
      ) : null}

      <AddSheet
        visible={!!sheet}
        mode={sheet?.mode ?? 'meal'}
        editingTemplate={sheet?.tpl ?? null}
        onClose={() => setSheet(null)}
      />
    </Card>
  );
};

const styles = StyleSheet.create({
  title: { fontSize: font.h3, fontWeight: '700', color: colors.text, marginBottom: spacing.md },
  chipsRow: { gap: spacing.sm, paddingVertical: 2, paddingRight: spacing.sm },
  chip: {
    backgroundColor: colors.cardAlt,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    minWidth: 96,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  chipName: { fontSize: font.body, fontWeight: '700', color: colors.text },
  chipKcal: { fontSize: font.tiny, color: colors.subtext, marginTop: 2 },
  flash: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flashText: { color: '#fff', fontWeight: '800', fontSize: font.body },
  empty: { fontSize: font.small, color: colors.subtext, lineHeight: 19 },
  btnRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
  btn: {
    flex: 1,
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    alignItems: 'center',
  },
  btnText: { color: '#fff', fontSize: font.small, fontWeight: '800' },
  btnAlt: { backgroundColor: colors.cardAlt },
  btnTextAlt: { color: colors.text, fontSize: font.small, fontWeight: '800' },
  hint: { fontSize: font.tiny, color: colors.subtext, marginTop: spacing.sm },
});
