// Centralized colors + spacing so the look stays consistent.

export const theme = {
  colors: {
    bg: "#0B1020",
    surface: "#151B30",
    surfaceAlt: "#1E2640",
    text: "#F5F7FF",
    textMuted: "#8A93B2",
    accent: "#6C8CFF",
    accentHot: "#FF5C7C", // recording state
    success: "#46D39A",
    border: "#272F4A",
  },
  space: {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
    xl: 40,
  },
  radius: {
    sm: 8,
    md: 16,
    pill: 999,
  },
  font: {
    sm: 14,
    md: 16,
    lg: 20,
    xl: 28,
    display: 34,
  },
  shadow: {
    card: {
      shadowColor: "#000000",
      shadowOpacity: 0.25,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 4 },
      elevation: 4,
    },
    glow: {
      shadowColor: "#6C8CFF",
      shadowOpacity: 0.5,
      shadowRadius: 24,
      shadowOffset: { width: 0, height: 8 },
      elevation: 12,
    },
  },
} as const;

export const priorityColor: Record<string, string> = {
  high: theme.colors.accentHot,
  medium: theme.colors.accent,
  low: theme.colors.textMuted,
};
