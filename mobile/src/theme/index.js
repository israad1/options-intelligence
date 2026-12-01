export const COLORS = {
  primary: '#0071E3', // Apple Blue
  background: '#F5F5F7', // Apple Light Gray Background
  surface: '#FFFFFF', // Pure White for Cards
  text: '#1D1D1F', // Dark Gray/Black Apple Text
  textMuted: '#86868B', // Muted Apple Text
  border: 'rgba(0, 0, 0, 0.08)', // Subtle borders
  bullish: '#34C759', // Apple Green
  bearish: '#FF3B30', // Apple Red
  neutral: '#8E8E93',
  warning: '#FF9500', 
};

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 40,
};

export const TYPOGRAPHY = {
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: COLORS.text,
    letterSpacing: -0.5,
  },
  h2: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.text,
    letterSpacing: -0.5,
  },
  body: {
    fontSize: 15,
    fontWeight: '500',
    color: COLORS.text,
  },
  bodySmall: {
    fontSize: 13,
    fontWeight: '500',
    color: COLORS.textMuted,
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    color: COLORS.textMuted,
  },
};

export const BORDER_RADIUS = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
};

export const SHADOWS = {
  sm: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 1,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
};
