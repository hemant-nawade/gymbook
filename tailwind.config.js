/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: { sans: ['"Plus Jakarta Sans Variable"', 'system-ui', 'sans-serif'] },
      colors: {
        brand: { 50:'#FFF4EE',100:'#FFE4D5',200:'#FFC5A6',300:'#FF9E6E',400:'#FF7A3D',500:'#FF5B1F',600:'#EE4410',700:'#C5330C',800:'#9C2B12',900:'#7E2712' },
        ink: { 50:'#F6F7F9',100:'#ECEEF2',200:'#D9DDE5',300:'#B4BBC8',400:'#8790A2',500:'#626B7F',600:'#4A5266',700:'#363C4D',800:'#22262F',900:'#14161C' },
      },
      boxShadow: { card: '0 1px 2px rgba(20,22,28,.04), 0 4px 16px rgba(20,22,28,.05)' },
    },
  },
  plugins: [],
}
