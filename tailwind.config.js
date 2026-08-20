/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Thème clair. Le bleu domine, l'orange n'accentue que du secondaire.
        // `accent` est la teinte de marque, réservée aux aplats décoratifs :
        // elle ne passe pas 4,5:1 sur blanc. Dès qu'une couleur porte du texte
        // ou du sens, c'est `accent.ink` qui est employée.
        ink: { DEFAULT: '#0A2A40', 2: '#3E5872', 3: '#54708C' },
        bg: { DEFAULT: '#FFFFFF', 2: '#F4F7FA' },
        brand: '#002C49',
        accent: { DEFAULT: '#FF6633', ink: '#C34024', 2: '#A8371A' },
        ok: '#0F7A57',
        ko: '#C92A50',
      },
      fontFamily: {
        title: ['"Avenir Next"', 'Avenir', 'Montserrat', 'Helvetica', 'Arial', 'sans-serif'],
        body: ['Montserrat', '"Helvetica Neue"', 'Helvetica', 'Arial', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(10,42,64,.06), 0 12px 28px -18px rgba(10,42,64,.4)',
        glow: '0 1px 2px rgba(10,42,64,.06), 0 24px 60px -24px rgba(10,42,64,.45)',
      },
      keyframes: {
        'fade-up': { '0%': { opacity: '0', transform: 'translateY(10px)' }, '100%': { opacity: '1', transform: 'none' } },
        'pulse-ring': { '0%': { boxShadow: '0 0 0 0 rgba(195,64,36,.35)' }, '100%': { boxShadow: '0 0 0 14px rgba(195,64,36,0)' } },
      },
      animation: {
        'fade-up': 'fade-up .45s cubic-bezier(.22,.9,.3,1) both',
        'pulse-ring': 'pulse-ring 1.9s ease-out infinite',
      },
    },
  },
  plugins: [],
}
