import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      fontFamily: {
        display: ["var(--font-display)", "system-ui", "sans-serif"],
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
      },
      colors: {
        paper: "#F3F5F2",
        ink: {
          DEFAULT: "#121714",
          muted: "#536058",
          subtle: "#77847B",
        },
        line: {
          DEFAULT: "#DCE2DC",
          strong: "#C5CEC6",
        },
        pine: {
          50: "#F0F7F4",
          100: "#DCEEE6",
          200: "#B7DCCD",
          600: "#0E7052",
          700: "#0B6248",
          800: "#0A5C43",
          900: "#074331",
          950: "#052E22",
        },
        citron: {
          200: "#EEFBA0",
          300: "#E6F87B",
          400: "#DDF65E",
          500: "#CBE83D",
        },
        chili: {
          50: "#FEF2EE",
          200: "#F8CFC2",
          600: "#D94826",
          700: "#B8381A",
        },
        brand: {
          50: "#F0F7F4",
          100: "#DCEEE6",
          500: "#0E7052",
          600: "#0A5C43",
          700: "#074331",
        },
      },
    },
  },
  plugins: [],
};

export default config;
