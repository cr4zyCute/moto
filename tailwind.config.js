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
        'surface-dim': '#131313',
        'surface-container-low': '#1c1b1b',
        'primary-container': '#dc2626',
        'secondary-container': '#a0010d',
        'surface-container-lowest': '#0e0e0e',
        'on-surface': '#e5e2e1',
        'on-surface-variant': '#e6bdb8',
        'outline-variant': '#5c403c',
        'surface': '#131313',
      },
      fontFamily: {
        anton: ['"Anton"', 'Impact', 'Haettenschweiler', '"Arial Narrow Bold"', 'sans-serif'],
        hanken: ['"Hanken Grotesk"', 'system-ui', '-apple-system', '"Segoe UI"', 'Roboto', 'sans-serif'],
        space: ['"Space Grotesk"', 'system-ui', '-apple-system', '"Segoe UI"', 'Roboto', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
