// tailwind.config.js
module.exports = {
  content: [
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {},
  },
  safelist: [
    // Backgrounds
    { pattern: /bg-(blue|green|amber|purple|red|gray)-(50|100|200)/ },

    // Borders
    { pattern: /border-(blue|green|amber|purple|red|gray)-(200|300)/ },

    // Text
    { pattern: /text-(blue|green|amber|purple|red|gray)-(600|700|800|900)/ },
  ],
  plugins: [],
};
