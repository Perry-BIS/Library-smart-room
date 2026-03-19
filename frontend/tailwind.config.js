/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'umkc-blue': '#0051A5',
        'umkc-gold': '#FFB81C',
      },
    },
  },
  plugins: [],
}
