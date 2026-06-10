/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class', // support class-based dark mode toggle
  theme: {
    extend: {
      colors: {
        bg: {
          dark: "#0b0c10",      // deep background gray
          panel: "#161922",     // card/panel surface gray
          subtle: "#1f2330",    // active items / sub-panels
        },
        border: {
          glow: "#38bdf8",      // cyan glowing border
          subtle: "#2d334a",    // default divider/border
        },
        accent: {
          cyan: "#0ea5e9",      // interactive blue
          red: "#ef4444",       // critical alert red
          green: "#10b981",     // active normal green
          amber: "#f59e0b",     // loitering amber warning
          purple: "#a855f7",    // suspicious behavior purple
        }
      },
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
      },
      boxShadow: {
        'glow-cyan': '0 0 15px rgba(14, 165, 233, 0.25)',
        'glow-red': '0 0 15px rgba(239, 68, 68, 0.35)',
      }
    },
  },
  plugins: [],
}
