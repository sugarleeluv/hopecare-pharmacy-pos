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
        navy: {
          DEFAULT: "#0B2545",
          dark: "#07182C",
          light: "#133B6B",
        },
        royal: {
          DEFAULT: "#0077B6",
          dark: "#005F92",
          light: "#0096C7",
        },
        cyan: {
          DEFAULT: "#00B4D8",
          hover: "#0096C7",
          light: "#90E0EF",
          soft: "#CAF0F8",
        },
        softblue: "#F4F9FC",
        cleanwhite: "#FFFFFF",
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "-apple-system", "sans-serif"],
      },
    },
  },
  plugins: [],
};

export default config;
