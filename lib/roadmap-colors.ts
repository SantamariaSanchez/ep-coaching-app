// Le nom d'une phase se comprend sans l'expliquer : une débutante lit « Semaine
// légère » sur son téléphone, pas « Deload » (25/12/2026).
export const PHASE_COLORS = {
  masse: {
    bg: "rgba(251, 146, 60, 0.15)",
    border: "rgba(251, 146, 60, 0.4)",
    solid: "#fb923c",
    label: "Prise de muscle",
    icon: "📈",
  },
  deficit: {
    bg: "rgba(214, 79, 127, 0.15)",
    border: "rgba(214, 79, 127, 0.4)",
    solid: "#D64F7F",
    label: "Perte de gras",
    icon: "🔥",
  },
  maintenance: {
    bg: "rgba(148, 163, 184, 0.12)",
    border: "rgba(148, 163, 184, 0.3)",
    solid: "#94a3b8",
    label: "Maintenance",
    icon: "⚖️",
  },
  refeed: {
    bg: "rgba(34, 197, 94, 0.12)",
    border: "rgba(34, 197, 94, 0.3)",
    solid: "#22c55e",
    label: "Recharge",
    icon: "⚡",
  },
  deload: {
    bg: "rgba(139, 92, 246, 0.12)",
    border: "rgba(139, 92, 246, 0.3)",
    solid: "#8b5cf6",
    label: "Semaine légère",
    icon: "🔄",
  },
  devolume: {
    bg: "rgba(99, 102, 241, 0.12)",
    border: "rgba(99, 102, 241, 0.3)",
    solid: "#6366f1",
    label: "Moins de séries",
    icon: "📉",
  },
  diet_break: {
    bg: "rgba(20, 184, 166, 0.12)",
    border: "rgba(20, 184, 166, 0.3)",
    solid: "#14b8a6",
    label: "Pause de diète",
    icon: "🧘",
  },
  competition: {
    bg: "rgba(234, 179, 8, 0.15)",
    border: "rgba(234, 179, 8, 0.5)",
    solid: "#eab308",
    label: "Compétition",
    icon: "🏆",
  },
  peak_week: {
    bg: "rgba(234, 179, 8, 0.25)",
    border: "rgba(234, 179, 8, 0.7)",
    solid: "#f59e0b",
    label: "Semaine avant compétition",
    icon: "💎",
  },
  custom: {
    bg: "rgba(253, 196, 196, 0.1)",
    border: "rgba(253, 196, 196, 0.25)",
    solid: "#FDC4C4",
    label: "Personnalisé",
    icon: "📌",
  },
} as const;

export type PhaseType = keyof typeof PHASE_COLORS;
