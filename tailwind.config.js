/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
      },
      colors: {
        obsidian: '#090c12',
        panel: '#111622',
        panelBorder: '#1f293d',
        cyanAccent: '#06b6d4',
        emeraldAccent: '#10b981',
        amberAccent: '#f59e0b',
        roseAccent: '#f43f5e',
      },
    },
  },
  plugins: [],
};
