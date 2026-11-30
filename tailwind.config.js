const { hues } = require('./palette.json');

module.exports = {
  content: [
    "./index.html",
    "./src/**/*.{vue,js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        'sans': ['Barlow', 'sans-serif'],
        'serif': ['Crimson Pro', 'serif']
      },
      colors: Object.fromEntries(Object.values(hues).map(({ slug, steps }) => [slug, steps])),
    },
  },
  plugins: [],
}