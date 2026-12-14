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
        ink:        '#111111',
        'ink-soft': '#5F5C55',
        paper:      '#FFFFFF',
        'paper-warm': '#F3F3F1',
        'section-subtle': '#F0F0ED',
        'surface-header': '#F5F5F3',
        cream:      '#FCFCFB',
        muted:      '#8A857C',
        'muted-soft': '#9A968E',
        line:       '#E1E1DC',
        accent:     '#B45F2A',

        // Legacy aliases kept so existing code that uses them gets
        // automatically retoned to the new palette.
        primary:   '#B45F2A',
        secondary: '#8A857C',
        dark:      '#111111',
        light:     '#FCFCFB',
        border:    '#E1E1DC',
      }
    },
  },
  plugins: [],
}
