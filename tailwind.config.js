/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  // Studenti redesign: dark mode is disabled on the surfaces. Keeping
  // the class strategy here means any leftover `dark:*` utilities still
  // compile but never activate (we strip the .dark class on <html>).
  darkMode: 'class',
  theme: {
    extend: {
      keyframes: {
        aurora: {
          from: { backgroundPosition: "50% 50%, 50% 50%" },
          to:   { backgroundPosition: "350% 50%, 350% 50%" },
        },
      },
      animation: {
        aurora: "aurora 60s linear infinite",
      },
      fontFamily: {
        // UI / body
        'inter': ['Inter', 'Noto Sans', 'sans-serif'],
        'sans':  ['Inter', 'Noto Sans', 'system-ui', 'sans-serif'],
        // Editorial display
        'fraunces': ['Fraunces', 'Times New Roman', 'Georgia', 'serif'],
        'display':  ['Fraunces', 'Times New Roman', 'Georgia', 'serif'],
        'serif':    ['Fraunces', 'Times New Roman', 'Georgia', 'serif'],
      },
      letterSpacing: {
        'eyebrow': '0.14em',
      },
      colors: {
        // Studenti editorial palette — single source of truth.
        ink:        '#0B0B0A',
        'ink-soft': '#1C1C1A',
        paper:      '#F5F2EA',
        'paper-warm': '#EDE8DB',
        cream:      '#FAF7EF',
        muted:      '#6C6A60',
        'muted-soft': '#9B998F',
        line:       '#D9D4C4',
        accent:     '#B1561F',

        // Legacy aliases kept so existing code that uses them gets
        // automatically retoned to the new palette.
        primary:   '#B1561F',
        secondary: '#6C6A60',
        dark:      '#0B0B0A',
        light:     '#FAF7EF',
        border:    '#D9D4C4',
      }
    },
  },
  plugins: [],
}
