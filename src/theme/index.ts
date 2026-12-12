/**
 * Design tokens — nguồn duy nhất cho màu, chữ, khoảng cách, bo góc, chuyển động.
 * Không hard-code các giá trị này trong màn hình/component.
 */
export const colors = {
  // nền
  bg: '#07070B',
  surface: '#12121A',
  surfaceRaised: '#1B1B26',
  surfaceGlass: 'rgba(22,22,32,0.55)',
  border: 'rgba(255,255,255,0.08)',
  borderStrong: 'rgba(255,255,255,0.16)',

  // chữ
  text: '#F5F5FA',
  textSecondary: 'rgba(245,245,250,0.68)',
  textTertiary: 'rgba(245,245,250,0.42)',
  textOnAccent: '#FFFFFF',

  // thương hiệu (riêng của Vibe)
  accent: '#7C5CFF', // tím điện
  accentAlt: '#22D3EE', // xanh cyan
  like: '#FF3B6B',
  success: '#34D399',
  warning: '#FBBF24',
  danger: '#F43F5E',

  // lớp phủ trên video
  scrim: 'rgba(0,0,0,0.35)',
  scrimStrong: 'rgba(0,0,0,0.6)',

  // trạng thái nhấn (sáng lên, không phóng to)
  pressGlow: 'rgba(255,255,255,0.16)',
  glow: 'rgba(255,255,255,0.9)',
  transparent: 'transparent',
} as const;

export const gradients = {
  brand: ['#7C5CFF', '#22D3EE'] as const,
  videoBottom: ['transparent', 'rgba(0,0,0,0.75)'] as const,
  videoTop: ['rgba(0,0,0,0.45)', 'transparent'] as const,
};

export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 18,
  xl: 24,
  pill: 999,
} as const;

export const typography = {
  display: { fontSize: 28, lineHeight: 34, fontWeight: '800' },
  title: { fontSize: 20, lineHeight: 26, fontWeight: '700' },
  headline: { fontSize: 17, lineHeight: 22, fontWeight: '600' },
  body: { fontSize: 15, lineHeight: 21, fontWeight: '400' },
  bodyStrong: { fontSize: 15, lineHeight: 21, fontWeight: '600' },
  caption: { fontSize: 13, lineHeight: 18, fontWeight: '400' },
  micro: { fontSize: 11, lineHeight: 14, fontWeight: '600' },
} as const;

export type TypographyVariant = keyof typeof typography;

export const sizes = {
  hitSlop: 44,
  iconSm: 18,
  icon: 24,
  iconLg: 32,
  avatarSm: 32,
  avatar: 44,
  avatarLg: 96,
  tabBarHeight: 64,
  actionRailIcon: 34,
} as const;

export const motion = {
  fast: 150,
  normal: 250,
  slow: 400,
  spring: { damping: 14, stiffness: 180 },
  /** chuyển cảnh panel/sheet: không nảy (không dùng spring) */
  sheet: 280,
} as const;

export const blur = {
  intensity: 60,
  tint: 'dark' as const,
};

export const shadow = {
  text: {
    textShadowColor: 'rgba(0,0,0,0.45)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  card: {
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
  },
} as const;

export const theme = { colors, gradients, spacing, radius, typography, sizes, motion, blur, shadow };
export type Theme = typeof theme;
