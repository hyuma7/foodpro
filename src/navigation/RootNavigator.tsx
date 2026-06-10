import React, { useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator, BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import BarChartScreen from '../screens/BarChartScreen';
import CalendarScreen from '../screens/CalendarScreen';
import DetailEditScreen from '../screens/DetailEditScreen';
import SettingsScreen from '../screens/SettingsScreen';
import CameraScreen from '../screens/CameraScreen';
import { AddMenu } from '../components/AddMenu';
import { AddSheet } from '../components/AddSheet';
import { colors, font, radius, shadow, spacing } from '../theme';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

const TAB_META: Record<string, { icon: string; label: string }> = {
  Calendar: { icon: '📅', label: 'カレンダー' },
  BarChart: { icon: '📊', label: '棒グラフ' },
  Detail: { icon: '✏️', label: '詳細編集' },
  Settings: { icon: '⚙️', label: '設定' },
};

function TabBar({ state, navigation, onAddPress }: BottomTabBarProps & { onAddPress: () => void }) {
  const insets = useSafeAreaInsets();
  const routes = state.routes;
  // 中央にFABを置くため、左右2つずつに分割
  const left = routes.slice(0, 2);
  const right = routes.slice(2);

  const renderTab = (route: (typeof routes)[number]) => {
    const index = routes.findIndex((r) => r.key === route.key);
    const focused = state.index === index;
    const meta = TAB_META[route.name] ?? { icon: '•', label: route.name };
    const onPress = () => {
      const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
      if (!focused && !event.defaultPrevented) {
        navigation.navigate(route.name as never);
      }
    };
    return (
      <Pressable key={route.key} style={styles.tab} onPress={onPress}>
        <Text style={[styles.icon, { opacity: focused ? 1 : 0.45 }]}>{meta.icon}</Text>
        <Text style={[styles.tabLabel, focused && styles.tabLabelActive]}>{meta.label}</Text>
      </Pressable>
    );
  };

  return (
    <View style={[styles.bar, { height: 62 + insets.bottom, paddingBottom: insets.bottom }]}>
      {left.map(renderTab)}
      <View style={styles.fabSlot} />
      {right.map(renderTab)}

      {/* 中央の追加FAB（＋） */}
      <Pressable style={[styles.fab, { bottom: insets.bottom + 18 }]} onPress={onAddPress}>
        <Text style={styles.fabIcon}>＋</Text>
      </Pressable>
    </View>
  );
}

function Tabs() {
  const navigation = useNavigation<any>();
  const [menuOpen, setMenuOpen] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);

  return (
    <View style={{ flex: 1 }}>
      <Tab.Navigator
        initialRouteName="BarChart"
        screenOptions={{ headerShown: false }}
        tabBar={(props) => <TabBar {...props} onAddPress={() => setMenuOpen(true)} />}
      >
        <Tab.Screen name="Calendar" component={CalendarScreen} />
        <Tab.Screen name="BarChart" component={BarChartScreen} />
        <Tab.Screen name="Detail" component={DetailEditScreen} />
        <Tab.Screen name="Settings" component={SettingsScreen} />
      </Tab.Navigator>

      {/* ＋ の2択メニュー */}
      <AddMenu
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        onCamera={() => {
          setMenuOpen(false);
          navigation.navigate('Camera');
        }}
        onManual={() => {
          setMenuOpen(false);
          setManualOpen(true);
        }}
      />

      {/* 自分で追加（手動入力） */}
      <AddSheet visible={manualOpen} mode="meal" onClose={() => setManualOpen(false)} />
    </View>
  );
}

export default function RootNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Main" component={Tabs} />
      <Stack.Screen
        name="Camera"
        component={CameraScreen}
        options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }}
      />
    </Stack.Navigator>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    backgroundColor: colors.card,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    ...shadow.card,
    shadowOffset: { width: 0, height: -2 },
  },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: spacing.sm },
  fabSlot: { width: 76 },
  icon: { fontSize: 22 },
  tabLabel: { fontSize: font.tiny, color: colors.subtext, marginTop: 2, fontWeight: '600' },
  tabLabelActive: { color: colors.primary, fontWeight: '800' },
  fab: {
    position: 'absolute',
    left: '50%',
    marginLeft: -32, // 幅64の半分。絶対配置を水平中央に
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 4,
    borderColor: colors.card,
    ...shadow.card,
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 6,
  },
  fabIcon: { fontSize: 36, lineHeight: 40, color: '#fff', fontWeight: '500', marginTop: -2 },
});
