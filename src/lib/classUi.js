import {
  CircleAlert,
  CircleCheck,
  Skull,
  Sparkles,
  Star,
  TriangleAlert,
} from 'lucide-react';
import { CLASS_LABELS } from './analysis.js';

/**
 * Presentation metadata for each move classification: icon and signal color.
 * The classification rules themselves live in analysis.js.
 */
export const CLASS_UI = {
  brilliant: {
    label: CLASS_LABELS.brilliant,
    Icon: Sparkles,
    hex: '#2ab5ad',
  },
  best: {
    label: CLASS_LABELS.best,
    Icon: Star,
    hex: '#8fce5c',
  },
  good: {
    label: CLASS_LABELS.good,
    Icon: CircleCheck,
    hex: '#6cc38a',
  },
  inaccuracy: {
    label: CLASS_LABELS.inaccuracy,
    Icon: CircleAlert,
    hex: '#f7c631',
  },
  mistake: {
    label: CLASS_LABELS.mistake,
    Icon: TriangleAlert,
    hex: '#ffa459',
  },
  blunder: {
    label: CLASS_LABELS.blunder,
    Icon: Skull,
    hex: '#fa412d',
  },
};
