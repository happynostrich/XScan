/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './src/**/*.{js,jsx,ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        twitter: {
          dark: '#000000',
          'dark-gray': '#16181C',
          'darker-gray': '#0F1419',
          border: '#2F3336',
          text: '#E7E9EA',
          'text-secondary': '#71767A',
          blue: '#1D9BF0',
        },
      },
    },
  },
  plugins: [],
};

