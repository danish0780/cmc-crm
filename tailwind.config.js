/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        cmc: {
          red: '#E30613',
          'red-hover': '#C00510',
          'red-light': 'rgba(227, 6, 19, 0.15)',
          charcoal: '#17191D',
          dark: '#0F1115',
          card: '#1E222A',
          'card-hover': '#252A34',
          border: '#2E3440',
          text: '#F3F4F6',
          muted: '#9CA3AF',
        }
      },
      fontFamily: {
        sans: ['Inter', 'Poppins', 'sans-serif'],
      }
    },
  },
  plugins: [],
}
