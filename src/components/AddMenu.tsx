import React from 'react';
import { Modal, View, Text, Pressable, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, spacing, font, radius } from '../theme';

interface Props {
  visible: boolean;
  onClose: () => void;
  onCamera: () => void;
  onManual: () => void;
}

export const AddMenu: React.FC<Props> = ({ visible, onClose, onCamera, onManual }) => {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={[styles.sheet, { paddingBottom: insets.bottom + spacing.lg }]}
          onPress={(e) => e.stopPropagation()}
        >
          <View style={styles.handle} />
          <Text style={styles.title}>追加方法を選ぶ</Text>

          <Pressable style={[styles.option, styles.optionPrimary]} onPress={onCamera}>
            <Text style={styles.optionIcon}>📷</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.optionTitlePrimary}>カメラで撮る</Text>
              <Text style={styles.optionSubPrimary}>料理を撮影してGeminiで自動解析</Text>
            </View>
          </Pressable>

          <Pressable style={styles.option} onPress={onManual}>
            <Text style={styles.optionIcon}>✏️</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.optionTitle}>自分で追加</Text>
              <Text style={styles.optionSub}>写真なしで手入力（無料回数を使いません）</Text>
            </View>
          </Pressable>

          <Pressable style={styles.cancel} onPress={onClose}>
            <Text style={styles.cancelText}>キャンセル</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.bg,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    padding: spacing.lg,
  },
  handle: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: colors.border, marginBottom: spacing.md },
  title: { fontSize: font.h3, fontWeight: '800', color: colors.text, marginBottom: spacing.lg, textAlign: 'center' },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  optionPrimary: { backgroundColor: '#EAF8F1', borderColor: colors.primary },
  optionIcon: { fontSize: 26 },
  optionTitle: { fontSize: font.h3, fontWeight: '800', color: colors.text },
  optionSub: { fontSize: font.small, color: colors.subtext, marginTop: 2 },
  optionTitlePrimary: { fontSize: font.h3, fontWeight: '800', color: colors.primaryDark },
  optionSubPrimary: { fontSize: font.small, color: colors.primaryDark, marginTop: 2 },
  cancel: { paddingVertical: spacing.md, alignItems: 'center', marginTop: spacing.xs },
  cancelText: { fontSize: font.body, color: colors.subtext, fontWeight: '700' },
});
