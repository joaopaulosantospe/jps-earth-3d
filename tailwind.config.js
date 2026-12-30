/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        jps: {
          bg: '#F4F6F8',
          surface: '#FFFFFF',
          panel: '#FFFFFF',
          elevated: '#E9EDF2',
          border: '#D5DAE1',
          electric: '#2563EB',
          electricHover: '#1D4ED8',
          cyan: '#0369A1',
          sky: '#0284C7',
          text: '#14161A',
          muted: '#5B6470',
          success: '#059669',
          warning: '#D97706',
          danger: '#DC2626',
        },
      },
      fontFamily: {
        sans: ['Segoe UI', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['Cascadia Code', 'JetBrains Mono', 'Consolas', 'monospace'],
      },
      boxShadow: {
        glow: '0 1px 3px rgba(15, 23, 42, 0.14)',
        panel: '0 8px 24px rgba(15, 23, 42, 0.12)',
      },
    },
  },
  plugins: [],
};
