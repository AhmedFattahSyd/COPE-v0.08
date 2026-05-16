/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        mac: {
          bg: "#f5f5f7",
          panel: "#ffffff",
          border: "#d8d8de",
          text: "#1d1d1f",
          muted: "#6e6e73",
          blue: "#0a84ff"
        }
      },
      boxShadow: {
        mac: "0 18px 50px rgba(15, 23, 42, 0.08)"
      }
    }
  },
  plugins: []
};
