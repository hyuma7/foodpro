// アプリ全体の配色・余白などのデザイントークン
export const colors = {
  bg: '#F4F5F7',
  card: '#FFFFFF',
  cardAlt: '#F0F1F4',
  text: '#16181D',
  subtext: '#7A7F89',
  border: '#E5E7EB',
  primary: '#2BB673', // メインの緑（達成・健康）
  primaryDark: '#1E8E59',
  danger: '#FF3B30',
  track: '#E9EBEF', // プログレスバーの背景
  shadow: '#000000',
  white: '#FFFFFF',
  overshoot: '#FF9500', // 目標オーバー時の色
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
};

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  pill: 999,
};

export const font = {
  h1: 28,
  h2: 22,
  h3: 18,
  body: 15,
  small: 13,
  tiny: 11,
};

export const shadow = {
  card: {
    shadowColor: colors.shadow,
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
};
