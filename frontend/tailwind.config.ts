import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        "brand-green": "#1B6B3A",
        "accent-green": "#2E8B57",
        "light-green": "#E8F5EE",
        "gray-50": "#F9FAFB",
        "gray-100": "#F3F4F6",
        "gray-500": "#6B7280",
        "gray-900": "#111827",
        "red-500": "#EF4444",
        "amber-500": "#F59E0B"
      },
      fontFamily: {
        sans: ["Inter", "Arial", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "SFMono-Regular", "monospace"]
      },
      boxShadow: {
        "item-card": "0 1px 3px rgba(0,0,0,0.1)"
      }
    }
  },
  plugins: []
};

export default config;
