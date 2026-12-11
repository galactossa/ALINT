/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        royal: "#1D4ED8",
        "royal-dark": "#0A2472",
        "sky-soft": "#E8F0FE",
        "sky-border": "#C8D9FF",
      },
      boxShadow: {
        card: "0 12px 32px rgba(29, 84, 232, 0.08)",
      },
    },
  },
  plugins: [],
};
