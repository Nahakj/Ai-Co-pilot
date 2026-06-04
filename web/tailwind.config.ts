import type { Config } from "tailwindcss";

// Palette mirrors the native app's theme so the two stay visually consistent.
const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: "#0B1020",
        surface: "#151B30",
        surfaceAlt: "#1E2640",
        text: "#F5F7FF",
        muted: "#8A93B2",
        accent: "#6C8CFF",
        hot: "#FF5C7C",
        success: "#46D39A",
        border: "#272F4A",
      },
    },
  },
  plugins: [],
};

export default config;
