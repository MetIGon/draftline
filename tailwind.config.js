/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Blueprint #1E3A5F — чертёжный синий (60%: хром, заголовки, кнопки)
        blueprint: {
          DEFAULT: '#1E3A5F',
          dark: '#172E4D',
          light: '#E8EEF5',
          50: '#F3F7FB',
          100: '#E8EEF5',
          200: '#CBD9E8',
          300: '#A2BAD4',
          400: '#6F92B6',
          500: '#406994',
          600: '#2B4E79',
          700: '#1E3A5F',
          800: '#172E4D',
          900: '#12243B',
          950: '#0B1829',
        },
        // Graphite #16202B — текст и нейтральные подложки (30%: Paper + Graphite)
        graphite: {
          DEFAULT: '#16202B',
          soft: '#243240',
          50: '#F6F8FA',
          100: '#EDF1F5',
          200: '#DDE4EA',
          300: '#C9D1D9',
          400: '#8797A8',
          500: '#5F7082',
          600: '#4B5B6B',
          700: '#344354',
          800: '#243240',
          900: '#16202B',
          950: '#0E1620',
        },
        paper: '#F5F7FA',
        // Draft Teal #2E9E8F — активные состояния, план (акцент ~10%)
        teal: {
          DEFAULT: '#2E9E8F',
          dark: '#22796E',
          light: '#E4F4F1',
          50: '#EAF7F5',
          100: '#E4F4F1',
          200: '#BFE6E0',
          300: '#8FD5CB',
          400: '#5BBDAD',
          500: '#2E9E8F',
          600: '#24867A',
          700: '#22796E',
          800: '#18584F',
          900: '#103B36',
          950: '#092523',
        },
        // Marker Amber #E8920C — главный CTA, просрочка, факт-отклонение (~10%)
        amber: {
          DEFAULT: '#E8920C',
          dark: '#9A5600',
          light: '#FDF1DE',
          50: '#FEF7EC',
          100: '#FDF1DE',
          200: '#F9DFB9',
          300: '#F3C685',
          400: '#EDAD4B',
          500: '#E8920C',
          600: '#CC7B06',
          700: '#9A5600',
          800: '#7A430A',
          900: '#5E340B',
          950: '#3B1E07',
        },
        line: '#C9D1D9',
        surface: '#16202B',
        night: '#0E1620',
      },
      fontFamily: {
        sans: ['Inter', 'Segoe UI', 'system-ui', 'sans-serif'],
        display: ['Montserrat', 'Inter', 'Segoe UI', 'sans-serif'],
      },
      fontSize: {
        // Caption 11/16 Medium
        xs: ['11px', { lineHeight: '16px', fontWeight: '500' }],
        // Body M 14/22
        sm: ['14px', { lineHeight: '22px' }],
      },
      boxShadow: {
        card: '0 1px 2px rgba(22, 32, 43, 0.05), 0 6px 16px rgba(30, 58, 95, 0.07)',
      },
    },
  },
  plugins: [],
};
