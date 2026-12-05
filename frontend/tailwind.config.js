/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#17243A',
          50: '#F0F4FA',
          100: '#D9E3F1',
          200: '#B3C8E3',
          700: '#1B2C47',
          800: '#17243A',
          900: '#0E1726',
        },
        secondary: {
          DEFAULT: '#F47745',
          light: '#FF8D5C',
          dark: '#DB5F2E',
        },
        surface: {
          DEFAULT: '#F7F5F0',
          card: '#FFFFFF',
          muted: '#EFECE6',
        },
        dark: {
          bg: '#101827',
          surface: '#17243A',
          card: '#1E2B40',
          elevated: '#26364D',
          border: '#34445A',
          text: '#F4F5F7',
          muted: '#B7C1D0',
          accent: '#FF875C',
        },
        accent: {
          DEFAULT: '#F4C96B',
          light: '#FDE68A',
          dark: '#E0B04C',
        },
        charcoal: {
          DEFAULT: '#263247',
          light: '#4B5563',
          dark: '#111827',
        },
        emerald: {
          DEFAULT: '#329B78',
          light: '#48B892',
          dark: '#25785C',
        }
      },
      fontFamily: {
        sans: ['Plus Jakarta Sans', 'Inter', 'system-ui', 'sans-serif'],
        serif: ['Newsreader', 'Playfair Display', 'serif'],
      },
      boxShadow: {
        'soft': '0 4px 20px -2px rgba(23, 36, 58, 0.06), 0 2px 6px -1px rgba(23, 36, 58, 0.04)',
        'elevated': '0 12px 32px -4px rgba(23, 36, 58, 0.12), 0 4px 12px -2px rgba(23, 36, 58, 0.06)',
        'coral': '0 8px 24px -4px rgba(244, 119, 69, 0.25)',
        'dark-soft': '0 4px 20px -2px rgba(0, 0, 0, 0.35)',
        'dark-elevated': '0 12px 32px -4px rgba(0, 0, 0, 0.5)',
      }
    },
  },
  plugins: [],
}
