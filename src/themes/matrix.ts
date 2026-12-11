import type { Theme } from './types';

export const matrixTheme: Theme = {
  name: 'matrix',
  displayName: 'Matrix',
  colors: {
    bg: {
      primary: 0x000000,
      secondary: 0x010801,
      panel: 0x000a00,
      overlay: 0x000300,
      dark: 0x000000,
      sidebar: 0x010a01,
      input: 0x000a00,
      slot: 0x021002,
    },
    text: {
      primary: '#00ff41',
      secondary: '#33cc55',
      muted: '#1f7a35',
      glow: '#00ff41',
      danger: '#ff3030',
      warning: '#d7ff3a',
    },
    accent: {
      primary: 0x00ff41,
      secondary: 0x7dffa0,
      danger: 0xff3030,
      success: 0x00ff41,
      warning: 0xd7ff3a,
    },
    game: {
      wordText: '#b6ffc8',
      wordMatched: '#ffffff',
      wordGlow: '#00ff41',
      inputText: '#00ff41',
      inputBg: 0x000a00,
      inputBorder: 0x00ff41,
      dangerZone: 0xff3030,
      dangerGlow: 0xff5040,
    },
    effects: {
      glow: 0x00ff41,
      shadow: 0x000000,
      scanline: 0x000000,
      vignette: 0x000000,
    },
    powers: {
      fire: 0xff7a1a,
      ice: 0x38e8ff,
      wind: 0xd070ff,
      slow: 0xffe14a,
    },
    character: {
      hood: 0x050505,
      face: 0x0c0c0c,
      skin: 0xd9c2b0,
      eyes: 0x00ff41,
      eyesGlow: 0x9dffb5,
      eyesDanger: 0xff3030,
    },
    ui: {
      panelBg: 0x000a00,
      panelBorder: 0x00ff41,
      buttonBg: 0x000a00,
      buttonHover: 0x022a0c,
      buttonBorder: 0x00ff41,
      divider: 0x00aa2c,
    },
    grid: {
      primary: 0x00ff41,
      secondary: 0x008f11,
    },
  },
  fonts: {
    primary: "'JetBrains Mono', 'Courier New', monospace",
    mono: "'JetBrains Mono', 'Courier New', monospace",
  },
};
