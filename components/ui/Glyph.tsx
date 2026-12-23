import {
  Angry, Apple, Award, Bell, BookOpen, Calendar, Camera, CircleCheck, Crown, Droplet, Dumbbell, Flame, Frown,
  Gem, Hand, Laugh, Lightbulb, Meh, Moon, Nut, Paperclip, Pill, Pin, RefreshCw, Salad, Scale, Smile, Sprout, Star,
  Sun, Sunrise, Target, TrendingDown, TrendingUp, TriangleAlert, Trophy, Utensils, Video, Wind, Zap,
  type LucideIcon,
} from "lucide-react";

// Une icône au trait à la place d'un émoji. La clé est l'émoji lui-même parce que
// les tâches, formations et phases déjà en base en contiennent : rien à migrer.
// Un émoji inconnu (choisi librement par le coach) reste affiché tel quel.
const ICONS: Record<string, LucideIcon> = {
  "⚠": TriangleAlert, "🏆": Trophy, "👑": Crown, "🌱": Sprout, "💪": Dumbbell, "🔥": Flame, "⚡": Zap, "🐐": Award,
  "📈": TrendingUp, "📉": TrendingDown, "⚖": Scale, "🔄": RefreshCw, "🧘": Wind, "💎": Gem, "📌": Pin,
  "💊": Pill, "💧": Droplet, "📸": Camera, "🍽": Utensils, "✅": CircleCheck, "🥗": Salad, "🌅": Sunrise,
  "☀": Sun, "🌙": Moon, "🍎": Apple, "🥜": Nut, "📚": BookOpen, "📅": Calendar, "📎": Paperclip, "💡": Lightbulb,
  "🎯": Target, "🎥": Video, "👋": Hand, "⭐": Star, "★": Star, "🔔": Bell,
  "😞": Angry, "😕": Frown, "😐": Meh, "🙂": Smile, "😄": Laugh,
};

export function hasGlyph(value: string | null | undefined): boolean {
  return !!value && value.replace(/\uFE0F/g, "").trim() in ICONS;
}

export default function Glyph({
  value,
  size = "1.15em",
  className = "",
  label,
}: {
  value: string | null | undefined;
  size?: number | string;
  className?: string;
  /** À donner seulement quand l'icône porte une information qu'aucun texte voisin ne dit. */
  label?: string;
}) {
  const key = (value ?? "").replace(/\uFE0F/g, "").trim();
  const Icon = ICONS[key];
  if (!Icon) return <span className={className}>{value}</span>;
  return (
    <Icon
      size={size}
      strokeWidth={2}
      className={`inline-block shrink-0 align-[-0.18em] ${className}`}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    />
  );
}
