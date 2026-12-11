import { alchemistTheme } from './alchemist';
import { defaultTheme } from './default';
import { matrixTheme } from './matrix';
import type { Theme, ThemeName } from './types';

const themes: Record<ThemeName, Theme> = {
  default: defaultTheme,
  alchemist: alchemistTheme,
  matrix: matrixTheme,
};

export function getTheme(name: ThemeName): Theme {
  return themes[name];
}

export { alchemistTheme } from './alchemist';
export { defaultTheme } from './default';
export { matrixTheme } from './matrix';
export type { Theme, ThemeColors, ThemeFonts,ThemeName } from './types';
