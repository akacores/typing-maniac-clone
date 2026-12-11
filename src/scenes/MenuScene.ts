import Phaser from 'phaser';

import { FONT_FAMILY,GAME_HEIGHT, GAME_WIDTH } from '../config/constants';
import { trackLeaderboardView,trackSettingsView, trackTutorialView } from '../services/AnalyticsService';
import { audioService } from '../services/AudioService';
import { authService, GlobalLeaderboardEntry } from '../services/AuthService';
import { BackgroundRenderer } from '../services/BackgroundRenderer';
import { LeaderboardEntry,storageService } from '../services/StorageService';
import { themeService } from '../services/ThemeService';

export class MenuScene extends Phaser.Scene {
  private tutorialOverlay?: Phaser.GameObjects.Container;
  private leaderboardOverlay?: Phaser.GameObjects.Container;
  private fadeOverlay?: Phaser.GameObjects.Rectangle;
  private leaderboardData: GlobalLeaderboardEntry[] = [];
  private localLeaderboardData: LeaderboardEntry[] = [];
  private menuItems: { setFocus: (on: boolean) => void; activate: () => void }[] = [];
  private menuIndex = 0;

  constructor() {
    super({ key: 'MenuScene' });
  }

  preload() {
    this.load.image('logo', 'codemaniac.png');
  }

  create() {
    this.menuItems = [];
    this.menuIndex = 0;
    this.drawBackground();
    this.preloadLeaderboard();

    const centerX = GAME_WIDTH / 2;

    const title = this.add.image(centerX, 170, 'logo');
    title.setDisplaySize(1240, 292);
    const logoScaleX = title.scaleX;
    const logoScaleY = title.scaleY;

    const versionBg = this.add.graphics();
    versionBg.fillStyle(themeService.getNumber('bg.sidebar'), 0.9);
    versionBg.fillRoundedRect(10, 10, 70, 28, 8);
    versionBg.lineStyle(1, themeService.getNumber('ui.panelBorder'), 0.5);
    versionBg.strokeRoundedRect(10, 10, 70, 28, 8);

    const version = this.add.text(45, 24, `v${import.meta.env.VITE_APP_VERSION}`, {
      fontFamily: FONT_FAMILY,
      fontSize: '16px',
      color: themeService.getText('text.primary'),
      fontStyle: 'bold',
    });
    version.setOrigin(0.5, 0.5);

    const user = authService.getUser();
    if (user) {
      const userText = this.add.text(centerX, 352, `user: ${user.name}`, {
        fontFamily: FONT_FAMILY,
        fontSize: '22px',
        color: themeService.getText('text.secondary'),
      });
      userText.setOrigin(0.5, 0.5);
    }

    this.createPlayButton(centerX, 460);

    const secondaryButtonW = 240;
    const secondaryButtonH = 50;
    const buttonSpacing = 15;
    const startY = 560;

    this.createSecondaryButton(centerX, startY, secondaryButtonW, secondaryButtonH, '📖 GUÍA', () => {
      audioService.playButtonClick();
      this.showTutorial();
    });

    this.createSecondaryButton(centerX, startY + secondaryButtonH + buttonSpacing, secondaryButtonW, secondaryButtonH, '🏆 SCORES', () => {
      audioService.playButtonClick();
      this.showLeaderboard();
    });

    this.createSecondaryButton(centerX, startY + (secondaryButtonH + buttonSpacing) * 2, secondaryButtonW, secondaryButtonH, '⚙️ AJUSTES', () => {
      audioService.playButtonClick();
      trackSettingsView();
      this.scene.pause();
      this.scene.launch('SettingsScene');
    });

    if (user) {
      const nickY = startY + (secondaryButtonH + buttonSpacing) * 3 + 15;
      this.createSecondaryButton(centerX, nickY, 200, 40, '✏️ cambiar nick', async () => {
        audioService.playButtonClick();
        await authService.signOut();
        this.scene.start('AuthScene');
      }, { danger: true, fontSize: 18 });
    }

    this.focusItem(0);

    const kb = this.input.keyboard!;
    const overlayOpen = () => !!(this.tutorialOverlay || this.leaderboardOverlay);
    const move = (delta: number) => {
      if (overlayOpen()) return;
      const n = this.menuItems.length;
      this.focusItem((this.menuIndex + delta + n) % n);
    };
    const activate = () => {
      if (overlayOpen()) return;
      this.menuItems[this.menuIndex]?.activate();
    };

    kb.on('keydown-UP', () => move(-1));
    kb.on('keydown-DOWN', () => move(1));
    kb.on('keydown-ENTER', activate);
    kb.on('keydown-SPACE', activate);

    kb.on('keydown-T', () => {
      if (this.tutorialOverlay) {
        this.hideTutorial();
      } else if (!this.leaderboardOverlay) {
        this.showTutorial();
      }
    });

    kb.on('keydown-ESC', () => {
      if (this.tutorialOverlay) {
        this.hideTutorial();
      }
      if (this.leaderboardOverlay) {
        this.hideLeaderboard();
      }
    });

    this.tweens.add({
      targets: title,
      scaleX: { from: logoScaleX, to: logoScaleX * 1.02 },
      scaleY: { from: logoScaleY, to: logoScaleY * 1.02 },
      duration: 2000,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    this.createFadeOverlay();
  }

  focusItem(index: number) {
    this.menuIndex = index;
    this.menuItems.forEach((item, i) => item.setFocus(i === index));
  }

  createPlayButton(centerX: number, centerY: number) {
    const w = 320;
    const h = 90;
    const index = this.menuItems.length;

    const shadow = this.add.graphics();
    shadow.fillStyle(0x000000, 0.3);
    shadow.fillRoundedRect(centerX - w / 2 + 4, centerY - h / 2 + 4, w, h, 16);

    const button = this.add.graphics();
    const draw = (focus: boolean) => {
      button.clear();
      button.fillStyle(focus ? 0x2bd42b : 0x01be01, 1);
      button.fillRoundedRect(centerX - w / 2, centerY - h / 2, w, h, 16);
      button.lineStyle(3, focus ? 0x9dffa0 : 0x3ddc3d, 1);
      button.strokeRoundedRect(centerX - w / 2, centerY - h / 2, w, h, 16);
    };
    draw(false);

    const hit = this.add.rectangle(centerX, centerY, w, h, 0x000000, 0);
    hit.setInteractive({ useHandCursor: true });

    const text = this.add.text(centerX, centerY, '▶  PLAY', {
      fontFamily: FONT_FAMILY,
      fontSize: '42px',
      color: '#ffffff',
      fontStyle: 'bold',
    });
    text.setOrigin(0.5, 0.5);
    text.setShadow(2, 2, '#003b0f', 4, true, true);

    const activate = () => {
      audioService.playButtonClick();
      this.tweens.add({
        targets: [button, text, hit],
        scaleX: 0.95,
        scaleY: 0.95,
        yoyo: true,
        duration: 100,
        onComplete: () => this.transitionTo('CountdownScene'),
      });
    };

    this.menuItems.push({
      setFocus: (on) => {
        draw(on);
        text.setScale(on ? 1.05 : 1);
      },
      activate,
    });

    hit.on('pointerover', () => this.focusItem(index));
    hit.on('pointerdown', activate);
  }

  async preloadLeaderboard() {
    this.leaderboardData = await authService.getLeaderboard(20);
  }

  createSecondaryButton(
    x: number, y: number, w: number, h: number, label: string, onClick: () => void,
    opts: { danger?: boolean; fontSize?: number } = {},
  ) {
    const index = this.menuItems.length;
    const accent = themeService.getNumber(opts.danger ? 'accent.danger' : 'ui.panelBorder');
    const button = this.add.graphics();
    const draw = (focus: boolean) => {
      button.clear();
      if (opts.danger) {
        button.fillStyle(focus ? accent : themeService.getNumber('bg.slot'), focus ? 0.2 : 1);
      } else {
        button.fillStyle(focus ? themeService.getNumber('ui.buttonHover') : themeService.getNumber('bg.sidebar'), 1);
      }
      button.fillRoundedRect(x - w / 2, y - h / 2, w, h, 12);
      button.lineStyle(2, accent, focus ? 0.9 : 0.4);
      button.strokeRoundedRect(x - w / 2, y - h / 2, w, h, 12);
    };
    draw(false);

    const text = this.add.text(x, y, label, {
      fontFamily: FONT_FAMILY,
      fontSize: `${opts.fontSize ?? 18}px`,
      color: themeService.getText('game.wordText'),
      fontStyle: 'bold',
    });
    text.setOrigin(0.5, 0.5);

    const hitArea = this.add.rectangle(x, y, w, h, 0x000000, 0);
    hitArea.setInteractive({ useHandCursor: true });

    this.menuItems.push({
      setFocus: (on) => {
        draw(on);
        text.setScale(on ? 1.05 : 1);
        if (opts.danger) text.setColor(on ? '#ff6b6b' : themeService.getText('game.wordText'));
      },
      activate: onClick,
    });

    hitArea.on('pointerover', () => this.focusItem(index));
    hitArea.on('pointerdown', onClick);
  }

  createFadeOverlay() {
    this.fadeOverlay = this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, themeService.getNumber('effects.shadow'), 1);
    this.fadeOverlay.setDepth(1000);

    this.tweens.add({
      targets: this.fadeOverlay,
      alpha: 0,
      duration: 500,
      ease: 'Power2',
    });
  }

  transitionTo(sceneKey: string) {
    if (!this.fadeOverlay) return;

    this.tweens.add({
      targets: this.fadeOverlay,
      alpha: 1,
      duration: 400,
      ease: 'Power2',
      onComplete: () => {
        this.scene.start(sceneKey);
      },
    });
  }

  showTutorial() {
    if (this.tutorialOverlay) return;

    trackTutorialView();

    this.tutorialOverlay = this.add.container(0, 0);
    this.tutorialOverlay.setDepth(500);

    const bg = this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0.85);
    this.tutorialOverlay.add(bg);

    const panelW = 750;
    const panelH = 650;
    const panelX = GAME_WIDTH / 2 - panelW / 2;
    const panelY = GAME_HEIGHT / 2 - panelH / 2;

    const panel = this.add.graphics();
    panel.fillStyle(themeService.getNumber('bg.sidebar'), 1);
    panel.fillRoundedRect(panelX, panelY, panelW, panelH, 20);
    for (let i = 0; i < 3; i++) {
      panel.lineStyle(2 - i * 0.5, themeService.getNumber('ui.panelBorder'), 0.4 - i * 0.1);
      panel.strokeRoundedRect(panelX + i, panelY + i, panelW - i * 2, panelH - i * 2, 20 - i);
    }
    this.tutorialOverlay.add(panel);

    const title = this.add.text(GAME_WIDTH / 2, panelY + 35, '📖 CÓMO JUGAR', {
      fontFamily: FONT_FAMILY,
      fontSize: '36px',
      color: themeService.getText('text.primary'),
      fontStyle: 'bold',
    });
    title.setOrigin(0.5, 0.5);
    this.tutorialOverlay.add(title);

    const section1Y = panelY + 85;
    const section1Header = this.add.text(panelX + 25, section1Y, '⌨️ BÁSICO', {
      fontFamily: FONT_FAMILY,
      fontSize: '18px',
      color: '#00ff41',
      fontStyle: 'bold',
    });
    this.tutorialOverlay.add(section1Header);

    const section1Bg = this.add.graphics();
    section1Bg.fillStyle(0x00ff41, 0.08);
    section1Bg.fillRoundedRect(panelX + 20, section1Y + 25, panelW - 40, 105, 10);
    this.tutorialOverlay.add(section1Bg);

    const basics = [
      'Escribe las palabras que caen antes de que toquen la zona roja',
      'Pulsa ENTER para enviar • ¡Si fallas, la palabra acelera!',
      'Poderes: escribe su nombre y pulsa ENTER para activarlo',
    ];

    let y = section1Y + 45;
    for (const item of basics) {
      const bullet = this.add.text(panelX + 35, y, '•', {
        fontFamily: FONT_FAMILY,
        fontSize: '16px',
        color: '#00ff41',
      });
      bullet.setOrigin(0, 0.5);
      this.tutorialOverlay.add(bullet);

      const text = this.add.text(panelX + 50, y, item, {
        fontFamily: FONT_FAMILY,
        fontSize: '16px',
        color: themeService.getText('game.wordText'),
      });
      text.setOrigin(0, 0.5);
      this.tutorialOverlay.add(text);
      y += 28;
    }

    const section2Y = panelY + 235;
    const section2Header = this.add.text(panelX + 25, section2Y, '⚡ PODERES', {
      fontFamily: FONT_FAMILY,
      fontSize: '18px',
      color: '#00ff41',
      fontStyle: 'bold',
    });
    this.tutorialOverlay.add(section2Header);

    const powers = [
      { icon: '🦠', name: 'VIRUS', key: '1', desc: 'Destruye todas las palabras', color: '#ff6b35' },
      { icon: '💎', name: 'CRISTAL', key: '2', desc: 'Congela las palabras 5 segundos', color: '#64b5f6' },
      { icon: '💻', name: 'HACK', key: '3', desc: 'Reinicia la barra LÍMITE a 0%', color: '#ba68c8' },
      { icon: '⏳', name: 'LAG', key: '4', desc: 'Palabras al 30% de velocidad, 5 s', color: '#ffb74d' },
    ];

    y = section2Y + 44;
    for (const power of powers) {
      const powerBg = this.add.graphics();
      powerBg.fillStyle(themeService.getNumber('ui.panelBorder'), 0.1);
      powerBg.fillRoundedRect(panelX + 25, y - 15, panelW - 50, 35, 8);
      this.tutorialOverlay.add(powerBg);

      const iconText = this.add.text(panelX + 40, y, power.icon, {
        fontFamily: FONT_FAMILY,
        fontSize: '24px',
      });
      iconText.setOrigin(0, 0.5);
      this.tutorialOverlay.add(iconText);

      const nameText = this.add.text(panelX + 80, y, power.name, {
        fontFamily: FONT_FAMILY,
        fontSize: '18px',
        color: power.color,
        fontStyle: 'bold',
      });
      nameText.setOrigin(0, 0.5);
      this.tutorialOverlay.add(nameText);

      const keyBg = this.add.graphics();
      keyBg.fillStyle(0x333333, 1);
      keyBg.fillRoundedRect(panelX + 160, y - 12, 30, 24, 4);
      this.tutorialOverlay.add(keyBg);

      const keyText = this.add.text(panelX + 175, y, power.key, {
        fontFamily: FONT_FAMILY,
        fontSize: '14px',
        color: '#ffffff',
        fontStyle: 'bold',
      });
      keyText.setOrigin(0.5, 0.5);
      this.tutorialOverlay.add(keyText);

      const descText = this.add.text(panelX + 205, y, power.desc, {
        fontFamily: FONT_FAMILY,
        fontSize: '16px',
        color: themeService.getText('text.secondary'),
      });
      descText.setOrigin(0, 0.5);
      this.tutorialOverlay.add(descText);

      y += 42;
    }

    const section3Y = panelY + 455;
    const section3Header = this.add.text(panelX + 25, section3Y, '🎯 OBJETIVOS', {
      fontFamily: FONT_FAMILY,
      fontSize: '18px',
      color: '#00ff41',
      fontStyle: 'bold',
    });
    this.tutorialOverlay.add(section3Header);

    const section3Bg = this.add.graphics();
    section3Bg.fillStyle(0x00ff41, 0.08);
    section3Bg.fillRoundedRect(panelX + 20, section3Y + 25, (panelW - 50) / 2, 75, 10);
    this.tutorialOverlay.add(section3Bg);

    const progressIcon = this.add.text(panelX + 40, section3Y + 55, '📊', {
      fontFamily: FONT_FAMILY,
      fontSize: '28px',
    });
    progressIcon.setOrigin(0, 0.5);
    this.tutorialOverlay.add(progressIcon);

    const progressTitle = this.add.text(panelX + 80, section3Y + 45, 'PROGRESO', {
      fontFamily: FONT_FAMILY,
      fontSize: '16px',
      color: '#00ff41',
      fontStyle: 'bold',
    });
    progressTitle.setOrigin(0, 0.5);
    this.tutorialOverlay.add(progressTitle);

    const progressDesc = this.add.text(panelX + 80, section3Y + 70, '¡Llena al 100% para subir de nivel!', {
      fontFamily: FONT_FAMILY,
      fontSize: '14px',
      color: themeService.getText('text.secondary'),
    });
    progressDesc.setOrigin(0, 0.5);
    this.tutorialOverlay.add(progressDesc);

    const section3Bg2 = this.add.graphics();
    section3Bg2.fillStyle(0xff4444, 0.08);
    section3Bg2.fillRoundedRect(panelX + 25 + (panelW - 50) / 2 + 10, section3Y + 25, (panelW - 50) / 2, 75, 10);
    this.tutorialOverlay.add(section3Bg2);

    const limitIcon = this.add.text(panelX + 45 + (panelW - 50) / 2 + 10, section3Y + 55, '⚠️', {
      fontFamily: FONT_FAMILY,
      fontSize: '28px',
    });
    limitIcon.setOrigin(0, 0.5);
    this.tutorialOverlay.add(limitIcon);

    const limitTitle = this.add.text(panelX + 85 + (panelW - 50) / 2 + 10, section3Y + 45, 'LÍMITE', {
      fontFamily: FONT_FAMILY,
      fontSize: '16px',
      color: '#ff4444',
      fontStyle: 'bold',
    });
    limitTitle.setOrigin(0, 0.5);
    this.tutorialOverlay.add(limitTitle);

    const limitDesc = this.add.text(panelX + 85 + (panelW - 50) / 2 + 10, section3Y + 70, '100% = ¡FIN DEL JUEGO!', {
      fontFamily: FONT_FAMILY,
      fontSize: '14px',
      color: themeService.getText('text.secondary'),
    });
    limitDesc.setOrigin(0, 0.5);
    this.tutorialOverlay.add(limitDesc);

    const comboBg = this.add.graphics();
    comboBg.fillStyle(0x00ff41, 0.08);
    comboBg.fillRoundedRect(panelX + 20, panelY + 555, panelW - 40, 40, 10);
    this.tutorialOverlay.add(comboBg);

    const comboIcon = this.add.text(GAME_WIDTH / 2 - 295, panelY + 575, '✨', {
      fontFamily: FONT_FAMILY,
      fontSize: '24px',
    });
    comboIcon.setOrigin(0, 0.5);
    this.tutorialOverlay.add(comboIcon);

    const comboText = this.add.text(GAME_WIDTH / 2 - 260, panelY + 575, 'COMBOS: 9+ palabras = BIEN (1.2x) → 36+ = FANTÁSTICO (3x)', {
      fontFamily: FONT_FAMILY,
      fontSize: '16px',
      color: '#00ff41',
      fontStyle: 'bold',
    });
    comboText.setOrigin(0, 0.5);
    this.tutorialOverlay.add(comboText);

    const closeText = this.add.text(GAME_WIDTH / 2, panelY + panelH - 30, 'Pulsa ESC o haz clic para cerrar', {
      fontFamily: FONT_FAMILY,
      fontSize: '16px',
      color: themeService.getText('text.secondary'),
    });
    closeText.setOrigin(0.5, 0.5);
    this.tutorialOverlay.add(closeText);

    bg.setInteractive({ useHandCursor: true });
    bg.on('pointerdown', () => this.hideTutorial());

    this.tutorialOverlay.setAlpha(0);
    this.tweens.add({
      targets: this.tutorialOverlay,
      alpha: 1,
      duration: 300,
      ease: 'Power2',
    });
  }

  hideTutorial() {
    if (!this.tutorialOverlay) return;

    this.tweens.add({
      targets: this.tutorialOverlay,
      alpha: 0,
      duration: 200,
      ease: 'Power2',
      onComplete: () => {
        this.tutorialOverlay?.destroy();
        this.tutorialOverlay = undefined;
      },
    });
  }

  async showLeaderboard() {
    if (this.leaderboardOverlay) return;

    const isGlobal = authService.isConfigured();
    trackLeaderboardView(isGlobal);
    
    if (isGlobal) {
      this.leaderboardData = await authService.getLeaderboard(20);
    } else {
      this.localLeaderboardData = storageService.getLeaderboard();
    }

    const userRank = isGlobal ? await authService.getUserRank() : null;
    const user = authService.getUser();

    this.leaderboardOverlay = this.add.container(0, 0);
    this.leaderboardOverlay.setDepth(500);

    const bg = this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0.85);
    this.leaderboardOverlay.add(bg);

    const displayCount = isGlobal 
      ? Math.min(this.leaderboardData.length, 10)
      : Math.min(this.localLeaderboardData.length, 5);

    const showUserRank = userRank && userRank.rank > displayCount;
    const extraHeight = showUserRank ? 60 : 0;
    const panelW = 700;
    const panelH = 580 + extraHeight;
    const panelX = GAME_WIDTH / 2 - panelW / 2;
    const panelY = GAME_HEIGHT / 2 - panelH / 2;

    const panel = this.add.graphics();
    panel.fillStyle(themeService.getNumber('bg.sidebar'), 1);
    panel.fillRoundedRect(panelX, panelY, panelW, panelH, 20);
    for (let i = 0; i < 3; i++) {
      panel.lineStyle(2 - i * 0.5, 0x00ff41, 0.4 - i * 0.1);
      panel.strokeRoundedRect(panelX + i, panelY + i, panelW - i * 2, panelH - i * 2, 20 - i);
    }
    this.leaderboardOverlay.add(panel);

    const titleText = isGlobal ? '🏆 RANKING GLOBAL 🏆' : '🏆 RANKING LOCAL 🏆';
    const title = this.add.text(GAME_WIDTH / 2, panelY + 35, titleText, {
      fontFamily: FONT_FAMILY,
      fontSize: '32px',
      color: '#00ff41',
      fontStyle: 'bold',
    });
    title.setOrigin(0.5, 0.5);
    this.leaderboardOverlay.add(title);

    const headerY = panelY + 85;
    const headerBg = this.add.graphics();
    headerBg.fillStyle(0x00ff41, 0.1);
    headerBg.fillRoundedRect(panelX + 15, headerY - 15, panelW - 30, 35, 8);
    this.leaderboardOverlay.add(headerBg);

    const rankHeader = this.add.text(panelX + 45, headerY, 'PUESTO', {
      fontFamily: FONT_FAMILY,
      fontSize: '14px',
      color: '#00ff41',
      fontStyle: 'bold',
    });
    rankHeader.setOrigin(0.5, 0.5);
    this.leaderboardOverlay.add(rankHeader);

    const playerHeader = this.add.text(panelX + 140, headerY, 'JUGADOR', {
      fontFamily: FONT_FAMILY,
      fontSize: '14px',
      color: '#00ff41',
      fontStyle: 'bold',
    });
    playerHeader.setOrigin(0, 0.5);
    this.leaderboardOverlay.add(playerHeader);

    const scoreHeader = this.add.text(panelX + panelW - 140, headerY, 'PUNTOS', {
      fontFamily: FONT_FAMILY,
      fontSize: '14px',
      color: '#00ff41',
      fontStyle: 'bold',
    });
    scoreHeader.setOrigin(0.5, 0.5);
    this.leaderboardOverlay.add(scoreHeader);

    const levelHeader = this.add.text(panelX + panelW - 50, headerY, 'NIV', {
      fontFamily: FONT_FAMILY,
      fontSize: '14px',
      color: '#00ff41',
      fontStyle: 'bold',
    });
    levelHeader.setOrigin(0.5, 0.5);
    this.leaderboardOverlay.add(levelHeader);

    const divider = this.add.graphics();
    divider.lineStyle(1, 0x00ff41, 0.3);
    divider.lineBetween(panelX + 20, headerY + 20, panelX + panelW - 20, headerY + 20);
    this.leaderboardOverlay.add(divider);

    const hasData = isGlobal ? this.leaderboardData.length > 0 : this.localLeaderboardData.length > 0;

    if (!hasData) {
      const noScores = this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2, '¡Aún no hay puntuaciones! ¡Sé el primero!', {
        fontFamily: FONT_FAMILY,
        fontSize: '24px',
        color: themeService.getText('text.secondary'),
      });
      noScores.setOrigin(0.5, 0.5);
      this.leaderboardOverlay.add(noScores);
    } else {
      const medals = ['🥇', '🥈', '🥉'];
      const displayCount = isGlobal 
        ? Math.min(this.leaderboardData.length, 10)
        : Math.min(this.localLeaderboardData.length, 5);
      const rowStartY = panelY + 130;
      const rowHeight = 42;

      for (let i = 0; i < displayCount; i++) {
        const currentY = rowStartY + i * rowHeight;

        if (i % 2 === 1) {
          const rowBg = this.add.graphics();
          rowBg.fillStyle(themeService.getNumber('ui.panelBorder'), 0.05);
          rowBg.fillRoundedRect(panelX + 15, currentY - 18, panelW - 30, 36, 6);
          this.leaderboardOverlay.add(rowBg);
        }

        const rankText = i < 3 ? medals[i] : `${i + 1}`;
        const rankLabel = this.add.text(panelX + 45, currentY, rankText, {
          fontFamily: FONT_FAMILY,
          fontSize: i < 3 ? '24px' : '18px',
          color: i === 0 ? '#00ff41' : i === 1 ? '#c0c0c0' : i === 2 ? '#cd7f32' : themeService.getText('text.secondary'),
          fontStyle: i < 3 ? 'bold' : 'normal',
        });
        rankLabel.setOrigin(0.5, 0.5);
        this.leaderboardOverlay.add(rankLabel);

        if (isGlobal) {
          const entry = this.leaderboardData[i];
          const avatarX = panelX + 90;
          const avatarSize = 32;
          const avatarBg = this.add.circle(avatarX, currentY, avatarSize / 2 + 2, themeService.getNumber('ui.panelBorder'), 0.5);
          this.leaderboardOverlay.add(avatarBg);

          if (entry.avatar_url && this.textures.exists(`avatar_${entry.user_id}`)) {
            const avatar = this.add.image(avatarX, currentY, `avatar_${entry.user_id}`);
            avatar.setDisplaySize(avatarSize, avatarSize);
            
            const maskGraphics = this.make.graphics({});
            maskGraphics.fillStyle(0xffffff);
            maskGraphics.fillCircle(avatarX, currentY, avatarSize / 2);
            const mask = maskGraphics.createGeometryMask();
            avatar.setMask(mask);
            
            this.leaderboardOverlay.add(avatar);
          } else {
            const initial = entry.username.charAt(0).toUpperCase();
            const initialText = this.add.text(avatarX, currentY, initial, {
              fontFamily: FONT_FAMILY,
              fontSize: '16px',
              color: themeService.getText('text.primary'),
              fontStyle: 'bold',
            });
            initialText.setOrigin(0.5, 0.5);
            this.leaderboardOverlay.add(initialText);
          }

          const username = entry.username.length > 14 ? entry.username.substring(0, 14) + '…' : entry.username;
          const nameLabel = this.add.text(panelX + 115, currentY, username, {
            fontFamily: FONT_FAMILY,
            fontSize: '20px',
            color: i < 3 ? themeService.getText('text.primary') : themeService.getText('game.wordText'),
            fontStyle: i < 3 ? 'bold' : 'normal',
          });
          nameLabel.setOrigin(0, 0.5);
          this.leaderboardOverlay.add(nameLabel);

          const scoreLabel = this.add.text(panelX + panelW - 140, currentY, this.formatNumber(entry.score), {
            fontFamily: FONT_FAMILY,
            fontSize: '20px',
            color: i === 0 ? '#00ff41' : themeService.getText('text.primary'),
            fontStyle: 'bold',
          });
          scoreLabel.setOrigin(0.5, 0.5);
          this.leaderboardOverlay.add(scoreLabel);

          const levelLabel = this.add.text(panelX + panelW - 50, currentY, `${entry.level}`, {
            fontFamily: FONT_FAMILY,
            fontSize: '18px',
            color: themeService.getText('text.secondary'),
          });
          levelLabel.setOrigin(0.5, 0.5);
          this.leaderboardOverlay.add(levelLabel);
        } else {
          const entry = this.localLeaderboardData[i];
          
          const avatarX = panelX + 90;
          const avatarBg = this.add.circle(avatarX, currentY, 18, themeService.getNumber('ui.panelBorder'), 0.5);
          this.leaderboardOverlay.add(avatarBg);
          
          const initialText = this.add.text(avatarX, currentY, '👤', {
            fontSize: '16px',
          });
          initialText.setOrigin(0.5, 0.5);
          this.leaderboardOverlay.add(initialText);

          const nameLabel = this.add.text(panelX + 115, currentY, 'You', {
            fontFamily: FONT_FAMILY,
            fontSize: '20px',
            color: i < 3 ? themeService.getText('text.primary') : themeService.getText('game.wordText'),
            fontStyle: i < 3 ? 'bold' : 'normal',
          });
          nameLabel.setOrigin(0, 0.5);
          this.leaderboardOverlay.add(nameLabel);

          const scoreLabel = this.add.text(panelX + panelW - 140, currentY, this.formatNumber(entry.score), {
            fontFamily: FONT_FAMILY,
            fontSize: '20px',
            color: i === 0 ? '#00ff41' : themeService.getText('text.primary'),
            fontStyle: 'bold',
          });
          scoreLabel.setOrigin(0.5, 0.5);
          this.leaderboardOverlay.add(scoreLabel);

          const levelLabel = this.add.text(panelX + panelW - 50, currentY, `${entry.level}`, {
            fontFamily: FONT_FAMILY,
            fontSize: '18px',
            color: themeService.getText('text.secondary'),
          });
          levelLabel.setOrigin(0.5, 0.5);
          this.leaderboardOverlay.add(levelLabel);
        }
      }
    }

    if (showUserRank) {
      const yourBestY = panelY + 130 + displayCount * 42 + 20;
      
      const yourBestBg = this.add.graphics();
      yourBestBg.fillStyle(themeService.getNumber('ui.panelBorder'), 0.15);
      yourBestBg.fillRoundedRect(panelX + 15, yourBestY - 18, panelW - 30, 36, 8);
      this.leaderboardOverlay.add(yourBestBg);

      const rankLabel = this.add.text(panelX + 45, yourBestY, `#${userRank.rank}`, {
        fontFamily: FONT_FAMILY,
        fontSize: '18px',
        color: '#00ff41',
        fontStyle: 'bold',
      });
      rankLabel.setOrigin(0.5, 0.5);
      this.leaderboardOverlay.add(rankLabel);

      const avatarX = panelX + 90;
      const avatarBg = this.add.circle(avatarX, yourBestY, 16, themeService.getNumber('ui.panelBorder'), 0.5);
      this.leaderboardOverlay.add(avatarBg);

      if (user?.avatar && this.textures.exists(`avatar_${user.id}`)) {
        const avatar = this.add.image(avatarX, yourBestY, `avatar_${user.id}`);
        avatar.setDisplaySize(32, 32);
        const maskGraphics = this.make.graphics({});
        maskGraphics.fillStyle(0xffffff);
        maskGraphics.fillCircle(avatarX, yourBestY, 16);
        const mask = maskGraphics.createGeometryMask();
        avatar.setMask(mask);
        this.leaderboardOverlay.add(avatar);
      } else {
        const initial = user?.name?.charAt(0).toUpperCase() || '?';
        const initialText = this.add.text(avatarX, yourBestY, initial, {
          fontFamily: FONT_FAMILY,
          fontSize: '14px',
          color: themeService.getText('text.primary'),
          fontStyle: 'bold',
        });
        initialText.setOrigin(0.5, 0.5);
        this.leaderboardOverlay.add(initialText);
      }

      const nameLabel = this.add.text(panelX + 115, yourBestY, 'You', {
        fontFamily: FONT_FAMILY,
        fontSize: '18px',
        color: themeService.getText('text.primary'),
        fontStyle: 'bold',
      });
      nameLabel.setOrigin(0, 0.5);
      this.leaderboardOverlay.add(nameLabel);

      const scoreLabel = this.add.text(panelX + panelW - 140, yourBestY, this.formatNumber(userRank.score), {
        fontFamily: FONT_FAMILY,
        fontSize: '18px',
        color: themeService.getText('text.primary'),
        fontStyle: 'bold',
      });
      scoreLabel.setOrigin(0.5, 0.5);
      this.leaderboardOverlay.add(scoreLabel);

      const levelLabel = this.add.text(panelX + panelW - 50, yourBestY, `${userRank.level}`, {
        fontFamily: FONT_FAMILY,
        fontSize: '16px',
        color: themeService.getText('text.secondary'),
      });
      levelLabel.setOrigin(0.5, 0.5);
      this.leaderboardOverlay.add(levelLabel);
    }

    const closeText = this.add.text(GAME_WIDTH / 2, panelY + panelH - 35, 'Pulsa ESC o haz clic para cerrar', {
      fontFamily: FONT_FAMILY,
      fontSize: '16px',
      color: themeService.getText('text.secondary'),
    });
    closeText.setOrigin(0.5, 0.5);
    this.leaderboardOverlay.add(closeText);

    bg.setInteractive({ useHandCursor: true });
    bg.on('pointerdown', () => this.hideLeaderboard());

    this.leaderboardOverlay.setAlpha(0);
    this.tweens.add({
      targets: this.leaderboardOverlay,
      alpha: 1,
      duration: 300,
      ease: 'Power2',
    });
  }

  hideLeaderboard() {
    if (!this.leaderboardOverlay) return;

    this.tweens.add({
      targets: this.leaderboardOverlay,
      alpha: 0,
      duration: 200,
      ease: 'Power2',
      onComplete: () => {
        this.leaderboardOverlay?.destroy();
        this.leaderboardOverlay = undefined;
      },
    });
  }

  drawBackground() {
    BackgroundRenderer.draw(this);
    this.createFloatingWords();
  }

  createFloatingWords() {
    for (let i = 0; i < 6; i++) {
      const x = Math.random() * GAME_WIDTH;
      const y = GAME_HEIGHT + 50;
      const word = this.add.text(x, y, this.getRandomWord(), {
        fontFamily: FONT_FAMILY,
        fontSize: '24px',
        color: themeService.getText('text.primary'),
      });
      word.setAlpha(0.12);
      word.setOrigin(0.5, 0.5);

      this.tweens.add({
        targets: word,
        y: -50,
        duration: 10000 + Math.random() * 5000,
        delay: i * 2000,
        repeat: -1,
        onRepeat: () => {
          word.setX(Math.random() * GAME_WIDTH);
          word.setText(this.getRandomWord());
        },
      });
    }
  }

  getRandomWord(): string {
    const words = ['TYPE', 'FAST', 'WORDS', 'MANIAC', 'SPEED', 'QUICK', 'LETTERS', 'KEYS', 'RUSH', 'PUNTOS'];
    return words[Math.floor(Math.random() * words.length)];
  }

  formatNumber(n: number): string {
    return n.toLocaleString();
  }
}
