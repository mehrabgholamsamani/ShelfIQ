/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#17211b",
        pine: {
          50: "#eff8f3",
          100: "#dcefe3",
          500: "#27845b",
          600: "#1c6b49",
          700: "#18563e",
          900: "#15392c",
        },
        amber: { 500: "#e99a22" },
      },
      boxShadow: {
        card: "0 1px 2px rgba(16, 24, 20, .04), 0 10px 30px rgba(16, 24, 20, .05)",
      },
    },
  },
  plugins: [],
};
