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
  badgeClass: string;
  glowClass: string;
  plainTitle: string;
  codename: string;
  howToPlay: string;
}

export const DISCIPLINE_META: Record<GameId, DisciplineTheme> = {
  reaction_time: {
    accentHex: '#28DCFF',
    badgeClass: 'text-[#28DCFF] border-[#28DCFF]/35 bg-[#28DCFF]/10',
    glowClass: 'hover:border-[#28DCFF]/60',
    plainTitle: 'Reaction Time',
    codename: 'REFLEX',
    howToPlay: '5-light F1 pulse gantry. Click or press Space the instant it flashes.',
  },
  aim_trainer: {
    accentHex: '#28DCFF',
    badgeClass: 'text-[#28DCFF] border-[#28DCFF]/35 bg-[#28DCFF]/10',
    glowClass: 'hover:border-[#28DCFF]/60',
    plainTitle: 'Aim Trainer',
    codename: 'PRECISION',
    howToPlay: 'Acquire 30 targets sequentially with minimal cursor travel.',
  },
  sequence_memory: {
    accentHex: '#A78BFA',
    badgeClass: 'text-violet-300 border-violet-400/35 bg-violet-500/10',
    glowClass: 'hover:border-violet-400/60',
    plainTitle: 'Sequence Memory',
    codename: 'MEMORY',
    howToPlay: 'Echo escalating harmonic light-and-tone pad patterns (1–9).',
  },
  visual_memory: {
    accentHex: '#A78BFA',
    badgeClass: 'text-violet-300 border-violet-400/35 bg-violet-500/10',
    glowClass: 'hover:border-violet-400/60',
    plainTitle: 'Visual Memory',
    codename: 'SPATIAL',
    howToPlay: 'Memorize flashed 3D matrix tiles before they flip shut.',
  },
  chimp_test: {
    accentHex: '#A78BFA',
    badgeClass: 'text-violet-300 border-violet-400/35 bg-violet-500/10',
    glowClass: 'hover:border-violet-400/60',
    plainTitle: 'Chimp Test',
    codename: 'EIDETIC',
    howToPlay: 'Tap numbered squares in ascending order after masking at 1.',
  },
  number_memory: {
    accentHex: '#A78BFA',
    badgeClass: 'text-violet-300 border-violet-400/35 bg-violet-500/10',
    glowClass: 'hover:border-violet-400/60',
    plainTitle: 'Number Memory',
    codename: 'DIGITS',
    howToPlay: 'Hold increasingly long digit strings across timed exposure.',
  },
  verbal_memory: {
    accentHex: '#FBBF24',
    badgeClass: 'text-amber-300 border-amber-400/35 bg-amber-500/10',
    glowClass: 'hover:border-amber-400/60',
    plainTitle: 'Verbal Memory',
    codename: 'LEXICON',
    howToPlay: 'Swipe or press S (Seen) vs N (New) across a growing word stream.',
  },
  typing_speed: {
    accentHex: '#FBBF24',
    badgeClass: 'text-amber-300 border-amber-400/35 bg-amber-500/10',
    glowClass: 'hover:border-amber-400/60',
    plainTitle: 'Typing Speed',
    codename: 'WPM FLOW',
    howToPlay: 'Direct inline typing with gliding caret and live WPM readout.',
  },
  percept_count: {
    accentHex: '#10F48B',
    badgeClass: 'text-emerald-300 border-emerald-400/35 bg-emerald-500/10',
    glowClass: 'hover:border-emerald-400/60',
    plainTitle: 'Dot Count',
    codename: 'COUNT',
    howToPlay: 'Estimate flashed cluster numerosity governed by Weber’s Law.',
  },
  percept_track: {
    accentHex: '#10F48B',
    badgeClass: 'text-emerald-300 border-emerald-400/35 bg-emerald-500/10',
    glowClass: 'hover:border-emerald-400/60',
    plainTitle: 'Ball Track',
    codename: 'TRACK',
    howToPlay: 'Extrapolate occluded comet trajectory to impact coordinate.',
  },
  percept_angle: {
    accentHex: '#10F48B',
    badgeClass: 'text-emerald-300 border-emerald-400/35 bg-emerald-500/10',
    glowClass: 'hover:border-emerald-400/60',
    plainTitle: 'Angle Match',
    codename: 'ANGLE',
    howToPlay: 'Rotate gyroscope vector past decoy rays to match exact target.',
  },
  percept_tempo: {
    accentHex: '#10F48B',
    badgeClass: 'text-emerald-300 border-emerald-400/35 bg-emerald-500/10',
    glowClass: 'hover:border-emerald-400/60',
    plainTitle: 'Beat Tempo',
    codename: 'TEMPO',
    howToPlay: 'Internalize 4 sonic beats and sustain steady rhythm silently.',
  },
  percept_split: {
    accentHex: '#10F48B',
    badgeClass: 'text-emerald-300 border-emerald-400/35 bg-emerald-500/10',
    glowClass: 'hover:border-emerald-400/60',
    plainTitle: 'Line Split',
    codename: 'SPLIT',
    howToPlay: 'Place laser divider on an unmarked span at exact proportion.',
  },
};

export const PILLAR_STYLES: Record<Pillar, { label: string; color: string }> = {
  reflex: { label: 'Reflex', color: 'text-[#28DCFF] bg-[#28DCFF]/10 border-[#28DCFF]/30' },
  precision: { label: 'Precision', color: 'text-emerald-300 bg-emerald-500/10 border-emerald-400/30' },
  memory: { label: 'Memory', color: 'text-violet-300 bg-violet-500/10 border-violet-400/30' },
  perception: { label: 'Perception', color: 'text-teal-300 bg-teal-500/10 border-teal-400/30' },
  flow: { label: 'Flow', color: 'text-amber-300 bg-amber-500/10 border-amber-400/30' },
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
