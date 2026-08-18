/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Charte Leyton — le bleu domine, l'orange n'accentue que du secondaire.
        ink: { DEFAULT: '#eaf1f7', 2: '#a7bacb', 3: '#6c8296' },
        bg: { DEFAULT: '#001624', 2: '#002235' },
        brand: '#002C49',
        accent: { DEFAULT: '#FF6633', 2: '#C34024' },
        ok: '#35d39a',
        ko: '#ff5f7e',
      },
      fontFamily: {
        title: ['"Avenir Next"', 'Avenir', 'Montserrat', 'Helvetica', 'Arial', 'sans-serif'],
        body: ['Montserrat', '"Helvetica Neue"', 'Helvetica', 'Arial', 'sans-serif'],
      },
      boxShadow: {
        glow: '0 0 0 1px rgba(255,255,255,.08), 0 18px 50px -12px rgba(0,0,0,.7)',
      },
      keyframes: {
        'fade-up': { '0%': { opacity: '0', transform: 'translateY(10px)' }, '100%': { opacity: '1', transform: 'none' } },
        'pulse-ring': { '0%': { boxShadow: '0 0 0 0 rgba(255,102,51,.45)' }, '100%': { boxShadow: '0 0 0 14px rgba(255,102,51,0)' } },
      },
      animation: {
        'fade-up': 'fade-up .45s cubic-bezier(.22,.9,.3,1) both',
        'pulse-ring': 'pulse-ring 1.9s ease-out infinite',
      },
    },
  },
  plugins: [],
}
