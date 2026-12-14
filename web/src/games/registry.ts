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
    accentHex: '#06E5FF',
    badgeClass: 'text-cyan-300 bg-cyan-500/15 border-cyan-400/30',
    glowClass: 'hover:border-cyan-400/50 hover:shadow-[0_0_32px_rgba(6,229,255,0.14)]',
    plainTitle: 'Reaction Time',
    codename: 'Hyper-Reflex',
    howToPlay: '5-light F1 pulse gantry. Click or press Space the instant the arena flashes green.',
  },
  aim_trainer: {
    accentHex: '#06E5FF',
    badgeClass: 'text-cyan-300 bg-cyan-500/15 border-cyan-400/30',
    glowClass: 'hover:border-cyan-400/50 hover:shadow-[0_0_32px_rgba(6,229,255,0.14)]',
    plainTitle: 'Aim Trainer',
    codename: 'Kinetic Range',
    howToPlay: 'Pop 30 dynamic targets with shrinking rings as cleanly and fast as possible.',
  },
  sequence_memory: {
    accentHex: '#9D6BFF',
    badgeClass: 'text-violet-300 bg-violet-500/15 border-violet-400/30',
    glowClass: 'hover:border-violet-400/50 hover:shadow-[0_0_32px_rgba(157,107,255,0.14)]',
    plainTitle: 'Sequence Memory',
    codename: 'Harmonic Pads',
    howToPlay: 'Watch and hear the lit synth pads, then echo the sequence (clicks or keys 1–9).',
  },
  visual_memory: {
    accentHex: '#9D6BFF',
    badgeClass: 'text-violet-300 bg-violet-500/15 border-violet-400/30',
    glowClass: 'hover:border-violet-400/50 hover:shadow-[0_0_32px_rgba(157,107,255,0.14)]',
    plainTitle: 'Visual Memory',
    codename: 'Matrix Flip',
    howToPlay: 'Snapshot the glowing 3D tiles before they flip shut, then uncover all matches.',
  },
  chimp_test: {
    accentHex: '#9D6BFF',
    badgeClass: 'text-violet-300 bg-violet-500/15 border-violet-400/30',
    glowClass: 'hover:border-violet-400/50 hover:shadow-[0_0_32px_rgba(157,107,255,0.14)]',
    plainTitle: 'Chimp Test',
    codename: 'Primate Recall',
    howToPlay: 'Tap numbered nodes 1, 2, 3... in order. Every tile masks the instant you hit 1.',
  },
  number_memory: {
    accentHex: '#9D6BFF',
    badgeClass: 'text-violet-300 bg-violet-500/15 border-violet-400/30',
    glowClass: 'hover:border-violet-400/50 hover:shadow-[0_0_32px_rgba(157,107,255,0.14)]',
    plainTitle: 'Number Memory',
    codename: 'Vault Decoder',
    howToPlay: 'Hold escalating digit sequences as the laser timer burns down, then key them in.',
  },
  verbal_memory: {
    accentHex: '#FFB020',
    badgeClass: 'text-amber-300 bg-amber-500/15 border-amber-400/30',
    glowClass: 'hover:border-amber-400/50 hover:shadow-[0_0_32px_rgba(255,176,32,0.14)]',
    plainTitle: 'Verbal Memory',
    codename: 'Swipe Deck',
    howToPlay: 'Flick cards left for SEEN or right for NEW (or press S / N) before 3 mistakes.',
  },
  typing_speed: {
    accentHex: '#FFB020',
    badgeClass: 'text-amber-300 bg-amber-500/15 border-amber-400/30',
    glowClass: 'hover:border-amber-400/50 hover:shadow-[0_0_32px_rgba(255,176,32,0.14)]',
    plainTitle: 'Typing Speed',
    codename: 'Flow Studio',
    howToPlay: 'Zero-input-box inline typing with gliding caret and mechanical acoustic feedback.',
  },
  percept_count: {
    accentHex: '#00E59B',
    badgeClass: 'text-emerald-300 bg-emerald-500/15 border-emerald-400/30',
    glowClass: 'hover:border-emerald-400/50 hover:shadow-[0_0_32px_rgba(0,229,155,0.14)]',
    plainTitle: 'Dot Count',
    codename: 'Swarm Numerosity',
    howToPlay: 'A shimmering particle swarm flashes briefly. Dial your intuitive count estimate.',
  },
  percept_track: {
    accentHex: '#00E59B',
    badgeClass: 'text-emerald-300 bg-emerald-500/15 border-emerald-400/30',
    glowClass: 'hover:border-emerald-400/50 hover:shadow-[0_0_32px_rgba(0,229,155,0.14)]',
    plainTitle: 'Ball Track',
    codename: 'Ghost Trajectory',
    howToPlay: 'Watch a glowing comet enter the blackout zone and mark where it strikes the wall.',
  },
  percept_angle: {
    accentHex: '#00E59B',
    badgeClass: 'text-emerald-300 bg-emerald-500/15 border-emerald-400/30',
    glowClass: 'hover:border-emerald-400/50 hover:shadow-[0_0_32px_rgba(0,229,155,0.14)]',
    plainTitle: 'Angle Match',
    codename: 'Gyro Reticle',
    howToPlay: 'Rotate the gyroscope beam to reconstruct the target angle past optical decoys.',
  },
  percept_tempo: {
    accentHex: '#00E59B',
    badgeClass: 'text-emerald-300 bg-emerald-500/15 border-emerald-400/30',
    glowClass: 'hover:border-emerald-400/50 hover:shadow-[0_0_32px_rgba(0,229,155,0.14)]',
    plainTitle: 'Beat Tempo',
    codename: 'Pulse Radar',
    howToPlay: 'Lock into 4 sonic pulses, then sustain the exact beat silently across 5 taps.',
  },
  percept_split: {
    accentHex: '#00E59B',
    badgeClass: 'text-emerald-300 bg-emerald-500/15 border-emerald-400/30',
    glowClass: 'hover:border-emerald-400/50 hover:shadow-[0_0_32px_rgba(0,229,155,0.14)]',
    plainTitle: 'Line Split',
    codename: 'Laser Caliper',
    howToPlay: 'Slide the laser blade onto an unmarked metal bar at the exact target ratio.',
  },
};

export const PILLAR_STYLES: Record<Pillar, { label: string; color: string }> = {
  reflex: { label: 'Reflex', color: 'text-cyan-300 bg-cyan-500/15 border-cyan-400/30' },
  precision: { label: 'Precision', color: 'text-emerald-300 bg-emerald-500/15 border-emerald-400/30' },
  memory: { label: 'Memory', color: 'text-violet-300 bg-violet-500/15 border-violet-400/30' },
  perception: { label: 'Perception', color: 'text-teal-300 bg-teal-500/15 border-teal-400/30' },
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

export function displayTitle(game: GameCatalogItem | GameId): string {
  const id = typeof game === 'string' ? game : game.id;
  return DISCIPLINE_META[id]?.plainTitle ?? id;
}
