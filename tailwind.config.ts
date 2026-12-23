import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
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
          900: "#0B2545",
          800: "#0A4D7C",
          dark: "#07182C",
          light: "#0A4D7C",
        },
        royal: {
          DEFAULT: "#0077B6",
          600: "#0077B6",
          700: "#005F94",
          dark: "#005F94",
          light: "#0077B6",
        },
        cyan: {
          DEFAULT: "#00B4D8",
          500: "#00B4D8",
          400: "#22C6E5",
          hover: "#22C6E5",
          light: "#E0F2FE",
          soft: "#E8F2F8",
        },
        canvas: "#FFFFFF",
        surface: {
          tint: "#F4F9FC",
          muted: "#E8F2F8",
        },
        border: {
          subtle: "#E2E8F0",
          strong: "#CBD5E1",
        },
        ink: {
          primary: "#0B2545",
          body: "#1E293B",
          secondary: "#475569",
          muted: "#64748B",
        },
        clinical: {
          successText: "#047857",
          successBg: "#ECFDF5",
          successAccent: "#06D6A0",
          warningText: "#92400E",
          warningBg: "#FEF3C7",
          warningAccent: "#FFB703",
          dangerText: "#B91C1C",
          dangerBg: "#FEE2E2",
          dangerAccent: "#E63946",
          infoText: "#005F94",
          infoBg: "#E0F2FE",
        },
        softblue: "#F4F9FC",
        cleanwhite: "#FFFFFF",
      },
      fontFamily: {
        sans: [
          "var(--font-plus-jakarta)",
          "var(--font-inter)",
          "system-ui",
          "-apple-system",
          "sans-serif",
        ],
        mono: [
          "ui-monospace",
          "SFMono-Regular",
          "Menlo",
          "Monaco",
          "Consolas",
          "monospace",
        ],
      },
      transitionTimingFunction: {
        clinical: "cubic-bezier(0.22, 1, 0.36, 1)",
      },
      transitionDuration: {
        instant: "120ms",
        fast: "150ms",
        exit: "160ms",
        modal: "220ms",
      },
      zIndex: {
        "admin-header": "30",
        "sticky-header": "40",
        "floating-assistant": "50",
        drawer: "60",
        "modal-backdrop": "70",
        "modal-nested": "80",
        "toast-alert": "90",
      },
    },
  },
  plugins: [],
};

export default config;
