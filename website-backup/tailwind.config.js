/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/app/**/*.{js,jsx}',
    './src/components/**/*.{js,jsx}',
    './src/lib/**/*.{js,jsx}',
  ],
  theme: {
    extend: {
      colors: {
        navy: {
          DEFAULT: '#003366',
          dark: '#003366',
        },
        peach: '#f8ede4',
        cream: '#f3e9e3',
        rose: '#e9cfc4',
        sand: '#f3cfa0',
        sage: '#d8d5b0',
        lavender: '#bdbde0',
        muted: '#606060',
        ink: '#1f2a44',
        danger: '#b3261e',
        ok: '#2e6b3f',
      },
      fontFamily: {
        head: ['Playfair Display', 'Georgia', 'serif'],
        serif: ['Playfair Display', 'Georgia', 'serif'],
        body: ['Poppins', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
      },
      borderRadius: {
        pill: '999px',
        section: '20px',
        card: '12px',
      },
      spacing: {
        'header': '70px',
      },
      maxWidth: {
        'site': '1440px',
        'narrow': '920px',
      },
      screens: {
        'md-down': { max: '1024px' },
        'sm-down': { max: '860px' },
        'xs-down': { max: '600px' },
      },
    },
  },
  plugins: [],
};

