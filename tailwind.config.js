/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#f0f4ff',
          100: '#e0e9ff',
          200: '#c7d7fe',
          300: '#a5bbfd',
          400: '#8196fa',
          500: '#6370f5',
          600: '#4f4de9',
          700: '#423dce',
          800: '#3633a6',
          900: '#302f83',
          950: '#1e1c4e',
        },
        surface: {
          0: '#ffffff',
          50: '#f9f9fb',
          100: '#f2f2f6',
          200: '#e8e8ee',
          300: '#d1d1db',
          400: '#9898aa',
          500: '#6b6b7e',
          600: '#4c4c5e',
          700: '#35353f',
          800: '#1e1e24',
          900: '#111116',
          950: '#08080a',
        },
        status: {
          open: '#6370f5',
          reviewing: '#a78bfa',
          quoted: '#f59e0b',
          approved: '#10b981',
          in_progress: '#3b82f6',
          resolved: '#22c55e',
          closed: '#6b7280',
        },
        priority: {
          critical: '#ef4444',
          high: '#f97316',
          medium: '#eab308',
          low: '#6b7280',
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'monospace'],
      },
      animation: {
        'fade-in': 'fadeIn 0.4s ease-out',
        'slide-up': 'slideUp 0.4s ease-out',
        'slide-in-left': 'slideInLeft 0.3s ease-out',
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'float': 'float 6s ease-in-out infinite',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(20px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        slideInLeft: {
          '0%': { opacity: '0', transform: 'translateX(-20px)' },
          '100%': { opacity: '1', transform: 'translateX(0)' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-20px)' },
        },
      },
    },
  },
  plugins: [],
}
