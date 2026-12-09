import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#06100c",
        forest: "#0b1d16",
        moss: "#13302480",
        pine: "#173a2c",
        sage: "rgb(var(--accent) / <alpha-value>)",
        mint: "#cfeedb",
        cream: "#f6f3e8",
        gold: "#e6c883",
        danger: "#ff6b6b",
        warn: "#ffb454",
      },
      fontFamily: {
        display: ["var(--font-display)", "system-ui", "sans-serif"],
        body: ["var(--font-body)", "system-ui", "sans-serif"],
      },
      boxShadow: {
        glow: "0 0 40px -8px rgb(var(--accent) / 0.45)",
      },
      keyframes: {
        floaty: { "0%,100%": { transform: "translateY(0)" }, "50%": { transform: "translateY(-10px)" } },
        pulseRing: { "0%": { boxShadow: "0 0 0 0 rgb(var(--accent) / 0.5)" }, "100%": { boxShadow: "0 0 0 14px rgb(var(--accent) / 0)" } },
      },
      animation: {
        floaty: "floaty 6s ease-in-out infinite",
        pulseRing: "pulseRing 1.6s ease-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
