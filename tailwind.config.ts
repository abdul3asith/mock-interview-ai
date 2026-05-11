import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        canvas: {
          DEFAULT: "#FAFAFA",
          warm: "#F5F5F7"
        },
        surface: "#FFFFFF",
        ink: {
          DEFAULT: "#0A0A0A",
          muted: "#6B7280"
        },
        accent: {
          indigo: "#6366F1",
          violet: "#8B5CF6",
          pink: "#EC4899"
        },
        success: "#10B981",
        warning: "#F59E0B",
        danger: "#EF4444"
      },
      fontFamily: {
        sans: ["var(--font-inter)", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["var(--font-geist-mono)", "ui-monospace", "SFMono-Regular", "monospace"]
      },
      boxShadow: {
        glass: "0 24px 80px rgba(15, 23, 42, 0.10)",
        glow: "0 20px 80px rgba(139, 92, 246, 0.24)",
        card: "0 16px 50px rgba(10, 10, 10, 0.08)"
      },
      backgroundImage: {
        "accent-gradient": "linear-gradient(135deg, #6366F1 0%, #8B5CF6 48%, #EC4899 100%)"
      },
      keyframes: {
        shimmer: {
          "0%": { backgroundPosition: "200% 0" },
          "100%": { backgroundPosition: "-200% 0" }
        }
      },
      animation: {
        shimmer: "shimmer 1.6s linear infinite"
      }
    }
  },
  plugins: []
};

export default config;
