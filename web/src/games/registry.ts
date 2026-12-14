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
import type { GameCatalogItem, GameId, Pillar } from '../types/api';

export interface DisciplineTheme {
  accentHex: string;
  cardGradient: string;
  borderGlow: string;
  badgeClass: string;
  plainTitle: string;
  codename: string;
  howToPlay: string;
}

export const DISCIPLINE_META: Record<GameId, DisciplineTheme> = {
  reaction_time: {
    accentHex: '#00E5FF',
    cardGradient: 'from-cyan-500/20 via-sky-500/10 to-transparent',
    borderGlow: 'hover:border-cyan-400/70 hover:shadow-[0_14px_40px_rgba(0,229,255,0.2)]',
    badgeClass: 'text-cyan-200 border-cyan-400/40 bg-cyan-500/20',
    plainTitle: 'Reaction Time',
    codename: '3 MODES',
    howToPlay: 'Visual flash, audio snap, or Go / No-Go filter',
  },
  aim_trainer: {
    accentHex: '#FF3B9A',
    cardGradient: 'from-pink-500/20 via-rose-500/10 to-transparent',
    borderGlow: 'hover:border-pink-400/70 hover:shadow-[0_14px_40px_rgba(255,59,154,0.2)]',
    badgeClass: 'text-pink-200 border-pink-400/40 bg-pink-500/20',
    plainTitle: 'Aim Trainer',
    codename: '3 MODES',
    howToPlay: 'Classic 30, Micro Precision, or Moving Targets',
  },
  sequence_memory: {
    accentHex: '#8A5CFF',
    cardGradient: 'from-violet-500/20 via-indigo-500/10 to-transparent',
    borderGlow: 'hover:border-violet-400/70 hover:shadow-[0_14px_40px_rgba(138,92,255,0.2)]',
    badgeClass: 'text-violet-200 border-violet-400/40 bg-violet-500/20',
    plainTitle: 'Sequence Memory',
    codename: 'SYNTH',
    howToPlay: 'Harmonic neon pad sequence recall (1–9)',
  },
  visual_memory: {
    accentHex: '#A855F7',
    cardGradient: 'from-purple-500/20 via-fuchsia-500/10 to-transparent',
    borderGlow: 'hover:border-purple-400/70 hover:shadow-[0_14px_40px_rgba(168,85,247,0.2)]',
    badgeClass: 'text-purple-200 border-purple-400/40 bg-purple-500/20',
    plainTitle: 'Visual Memory',
    codename: '3D FLIP',
    howToPlay: 'Smooth 3D rippling grid tiles & expanding boards',
  },
  chimp_test: {
    accentHex: '#FF8A00',
    cardGradient: 'from-orange-500/20 via-amber-500/10 to-transparent',
    borderGlow: 'hover:border-orange-400/70 hover:shadow-[0_14px_40px_rgba(255,138,0,0.2)]',
    badgeClass: 'text-orange-200 border-orange-400/40 bg-orange-500/20',
    plainTitle: 'Chimp Test',
    codename: 'EIDETIC',
    howToPlay: 'Ascending spatial memory after instant mask',
  },
  number_memory: {
    accentHex: '#3B82F6',
    cardGradient: 'from-blue-500/20 via-indigo-500/10 to-transparent',
    borderGlow: 'hover:border-blue-400/70 hover:shadow-[0_14px_40px_rgba(59,130,246,0.2)]',
    badgeClass: 'text-blue-200 border-blue-400/40 bg-blue-500/20',
    plainTitle: 'Number Memory',
    codename: 'VAULT',
    howToPlay: 'Recall escalating digit strings with digital pad',
  },
  verbal_memory: {
    accentHex: '#FFD600',
    cardGradient: 'from-yellow-400/20 via-amber-500/10 to-transparent',
    borderGlow: 'hover:border-yellow-400/70 hover:shadow-[0_14px_40px_rgba(255,214,0,0.2)]',
    badgeClass: 'text-yellow-200 border-yellow-400/40 bg-yellow-500/20',
    plainTitle: 'Verbal Memory',
    codename: 'SWIPE',
    howToPlay: 'Silky card-stack swipe: SEEN vs NEW words',
  },
  typing_speed: {
    accentHex: '#18FFB2',
    cardGradient: 'from-emerald-400/20 via-teal-500/10 to-transparent',
    borderGlow: 'hover:border-emerald-400/70 hover:shadow-[0_14px_40px_rgba(24,255,178,0.2)]',
    badgeClass: 'text-emerald-200 border-emerald-400/40 bg-emerald-500/20',
    plainTitle: 'Typing Speed',
    codename: 'GHOST RACE',
    howToPlay: 'Race a live Ghost Pacemaker in Quotes, Words & Code',
  },
  percept_count: {
    accentHex: '#18FFB2',
    cardGradient: 'from-emerald-400/20 via-cyan-500/10 to-transparent',
    borderGlow: 'hover:border-emerald-400/70 hover:shadow-[0_14px_40px_rgba(24,255,178,0.2)]',
    badgeClass: 'text-emerald-200 border-emerald-400/40 bg-emerald-500/20',
    plainTitle: 'Dot Swarm',
    codename: 'COUNT',
    howToPlay: 'Quick cluster estimate with live countdown & tally',
  },
  percept_track: {
    accentHex: '#00E5FF',
    cardGradient: 'from-cyan-400/20 via-blue-500/10 to-transparent',
    borderGlow: 'hover:border-cyan-400/70 hover:shadow-[0_14px_40px_rgba(0,229,255,0.2)]',
    badgeClass: 'text-cyan-200 border-cyan-400/40 bg-cyan-500/20',
    plainTitle: 'Ball Track',
    codename: 'TRACK',
    howToPlay: 'Predict comet impact behind blackout curtain',
  },
  percept_angle: {
    accentHex: '#FF3B9A',
    cardGradient: 'from-pink-500/20 via-violet-500/10 to-transparent',
    borderGlow: 'hover:border-pink-400/70 hover:shadow-[0_14px_40px_rgba(255,59,154,0.2)]',
    badgeClass: 'text-pink-200 border-pink-400/40 bg-pink-500/20',
    plainTitle: 'Angle Match',
    codename: 'ANGLE',
    howToPlay: 'Rotate 360° gyroscope to reconstruct target ray',
  },
  percept_tempo: {
    accentHex: '#FFD600',
    cardGradient: 'from-amber-400/20 via-orange-500/10 to-transparent',
    borderGlow: 'hover:border-amber-400/70 hover:shadow-[0_14px_40px_rgba(255,214,0,0.2)]',
    badgeClass: 'text-amber-200 border-amber-400/40 bg-amber-500/20',
    plainTitle: 'Beat Tempo',
    codename: 'TEMPO',
    howToPlay: 'Lock into sonic beats and hold silent rhythm',
  },
  percept_split: {
    accentHex: '#8A5CFF',
    cardGradient: 'from-violet-500/20 via-pink-500/10 to-transparent',
    borderGlow: 'hover:border-violet-400/70 hover:shadow-[0_14px_40px_rgba(138,92,255,0.2)]',
    badgeClass: 'text-violet-200 border-violet-400/40 bg-violet-500/20',
    plainTitle: 'Line Split',
    codename: 'SPLIT',
    howToPlay: 'Slice titanium caliper at exact target ratio',
  },
};

export const PILLAR_STYLES: Record<Pillar, { label: string; color: string }> = {
  reflex: { label: 'Reflex', color: 'text-cyan-200 bg-cyan-500/20 border-cyan-400/40' },
  precision: { label: 'Precision', color: 'text-pink-200 bg-pink-500/20 border-pink-400/40' },
  memory: { label: 'Memory', color: 'text-violet-200 bg-violet-500/20 border-violet-400/40' },
  perception: { label: 'Perception', color: 'text-emerald-200 bg-emerald-500/20 border-emerald-400/40' },
  flow: { label: 'Flow', color: 'text-amber-200 bg-amber-500/20 border-amber-400/40' },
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

export function displayTitle(game: GameCatalogItem | GameId): string {
  const id = typeof game === 'string' ? game : game.id;
  return DISCIPLINE_META[id]?.plainTitle ?? id;
}
