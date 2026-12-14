import {
  Activity,
  BookOpen,
  Brain,
  Compass,
  Crosshair,
  Eye,
  Grid3X3,
  Hash,
  Keyboard,
  Navigation,
  Radio,
  Scissors,
  Sparkles,
  Zap,
} from 'lucide-react';
import type { GameId, Pillar } from '../types/api';

export const PILLAR_STYLES: Record<Pillar, { label: string; color: string }> = {
  reflex: { label: 'Reflex', color: 'text-cyan-300 bg-cyan-500/15 border-cyan-400/30' },
  precision: { label: 'Precision', color: 'text-emerald-300 bg-emerald-500/15 border-emerald-400/30' },
  memory: { label: 'Memory', color: 'text-violet-300 bg-violet-500/15 border-violet-400/30' },
  perception: { label: 'Perception', color: 'text-sky-300 bg-sky-500/15 border-sky-400/30' },
  flow: { label: 'Flow', color: 'text-amber-300 bg-amber-500/15 border-amber-400/30' },
};

export function getGameIcon(id: GameId) {
  switch (id) {
    case 'reaction_time':
      return Zap;
    case 'aim_trainer':
      return Crosshair;
    case 'sequence_memory':
      return Grid3X3;
    case 'visual_memory':
      return Eye;
    case 'chimp_test':
      return Brain;
    case 'number_memory':
      return Hash;
    case 'verbal_memory':
      return BookOpen;
    case 'typing_speed':
      return Keyboard;
    case 'percept_count':
      return Sparkles;
    case 'percept_track':
      return Navigation;
    case 'percept_angle':
      return Compass;
    case 'percept_tempo':
      return Radio;
    case 'percept_split':
      return Scissors;
    default:
      return Activity;
  }
}
