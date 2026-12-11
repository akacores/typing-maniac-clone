import { themeService } from '../services/ThemeService';
import type { PowerType } from '../types';

export const GAME_WIDTH = 1920;
export const GAME_HEIGHT = 1080;
export const SIDEBAR_WIDTH = 270;
export const GAME_AREA_WIDTH = GAME_WIDTH - SIDEBAR_WIDTH;
export const DANGER_ZONE_Y = GAME_HEIGHT - 150;

export const FONT_SIZE = 42;
export const WORD_FONT_SIZE = 34;
export const FONT_SMALL = 33;
export const FONT_LARGE = 54;
export const FONT_FAMILY = themeService.fonts.primary;
export const FONT_MONO = themeService.fonts.mono;

export const MAX_POWER_STACK = 6;

export const POWER_KEYS: Record<string, PowerType> = {
  VIRUS: 'fire',
  CRISTAL: 'ice',
  HACK: 'wind',
  LAG: 'slow',
};

export const POWER_SYMBOLS: Record<PowerType, string> = {
  none: '',
  fire: '🦠',
  ice: '💎',
  wind: '💻',
  slow: '⏳',
};

export const POWER_COLORS: Record<PowerType, number> = {
  none: themeService.getNumber('bg.panel'),
  fire: themeService.getNumber('powers.fire'),
  ice: themeService.getNumber('powers.ice'),
  wind: themeService.getNumber('powers.wind'),
  slow: themeService.getNumber('powers.slow'),
};

export function powerDarkColor(power: PowerType): number {
  const c = POWER_COLORS[power];
  const r = Math.floor(((c >> 16) & 0xff) * 0.16);
  const g = Math.floor(((c >> 8) & 0xff) * 0.16);
  const b = Math.floor((c & 0xff) * 0.16);
  return (r << 16) | (g << 8) | b;
}

export function powerTextColor(power: PowerType): string {
  const c = POWER_COLORS[power];
  const lift = (v: number) => Math.min(255, Math.floor(v + (255 - v) * 0.35));
  const r = lift((c >> 16) & 0xff);
  const g = lift((c >> 8) & 0xff);
  const b = lift(c & 0xff);
  return '#' + ((r << 16) | (g << 8) | b).toString(16).padStart(6, '0');
}

export const POWER_NAMES: Record<PowerType, string> = {
  none: '',
  fire: 'VIRUS',
  ice: 'CRISTAL',
  wind: 'HACK',
  slow: 'LAG',
};

export const COLORS = {
  MATRIX_GREEN: themeService.getNumber('accent.primary'),
  MATRIX_DARK: themeService.getNumber('bg.secondary'),
  MATRIX_BRIGHT: themeService.getNumber('accent.success'),
  DANGER: themeService.getNumber('accent.danger'),
  PROGRESS_BG: themeService.getNumber('bg.panel'),
  PROGRESS_FILL: themeService.getNumber('accent.primary'),
  LIMIT_FILL: themeService.getNumber('accent.danger'),
} as const;
