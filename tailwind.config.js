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
          charcoal: 'var(--cmc-charcoal)',
          dark: 'var(--cmc-dark)',
          card: 'var(--cmc-card)',
          'card-hover': 'var(--cmc-card-hover)',
          border: 'var(--cmc-border)',
          text: 'var(--cmc-text)',
          'text-primary': 'var(--cmc-text-primary)',
          'text-secondary': 'var(--cmc-text-secondary)',
          muted: 'var(--cmc-muted)',
          'input-bg': 'var(--cmc-input-bg)',
          'input-border': 'var(--cmc-input-border)',
        }
      },
      fontFamily: {
        sans: ['Inter', 'Poppins', 'sans-serif'],
      }
    },
  },
  plugins: [],
}
