import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        earth: {
          50: "#fdf8f0",
          100: "#f8eedb",
          200: "#f0d9b0",
          300: "#e5bf7e",
          400: "#d9a04c",
          500: "#cc8429",
          600: "#b5691e",
          700: "#8f4e1a",
          800: "#6e3c1c",
          900: "#58321b",
        },
        forest: {
          50: "#f1f8f1",
          100: "#dceddc",
          200: "#bbdbbb",
          300: "#8ec28e",
          400: "#5da35d",
          500: "#3d8a3d",
          600: "#2d6e2d",
          700: "#255725",
          800: "#1f451f",
          900: "#1a381a",
        },
        clay: {
          50: "#fdf5f0",
          100: "#fae6d9",
          200: "#f5c9ae",
          300: "#eda47a",
          400: "#e37b45",
          500: "#d85c22",
          600: "#c04518",
          700: "#9e3516",
          800: "#7e2c17",
          900: "#672717",
        },
        savanna: {
          50: "#fefce8",
          100: "#fef9c3",
          200: "#fef08a",
          300: "#fde047",
          400: "#facc15",
          500: "#eab308",
          600: "#ca8a04",
          700: "#a16207",
          800: "#854d0e",
          900: "#713f12",
        },
      },
      fontFamily: {
        display: ["'Playfair Display'", "Georgia", "serif"],
        body: ["'DM Sans'", "system-ui", "sans-serif"],
        mono: ["'JetBrains Mono'", "monospace"],
      },
      backgroundImage: {
        "grain": "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)' opacity='0.04'/%3E%3C/svg%3E\")",
      },
      animation: {
        "fade-up": "fadeUp 0.5s ease-out forwards",
        "shimmer": "shimmer 2s infinite",
        "pulse-dot": "pulseDot 2s infinite",
      },
      keyframes: {
        fadeUp: {
          "0%": { opacity: "0", transform: "translateY(12px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        shimmer: {
          "0%": { backgroundPosition: "-200% 0" },
          "100%": { backgroundPosition: "200% 0" },
        },
        pulseDot: {
          "0%, 100%": { opacity: "1", transform: "scale(1)" },
          "50%": { opacity: "0.5", transform: "scale(0.85)" },
        },
      },
    },
  },
  plugins: [],
};
export default config;
