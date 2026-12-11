import Phaser from 'phaser';

import {
  FONT_FAMILY,
  GAME_AREA_WIDTH,
  GAME_HEIGHT,
  GAME_WIDTH,
  MAX_POWER_STACK,
  POWER_COLORS,
  POWER_NAMES,
  POWER_SYMBOLS,
  SIDEBAR_WIDTH,
} from '../config/constants';
import { authService } from '../services/AuthService';
import { storageService } from '../services/StorageService';
import { themeService } from '../services/ThemeService';
import type { GameData,PowerType } from '../types';
import { ProgressBar } from '../ui/ProgressBar';
import type { GameScene } from './GameScene';

export class UIScene extends Phaser.Scene {
  private levelText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private limitBar!: ProgressBar;
  private progressBar!: ProgressBar;
  private powerBoxGraphics: Phaser.GameObjects.Graphics[] = [];
  private powerLabels: Phaser.GameObjects.Text[] = [];
  private powerContainers: Phaser.GameObjects.Container[] = [];
  private powerGlowGraphics: Phaser.GameObjects.Graphics[] = [];
  private powerTweens: Phaser.Tweens.Tween[] = [];
  private previousPowerStack: PowerType[] = [];
  private displayedLevel = 1;
  private gameOverOverlay?: Phaser.GameObjects.Container;
  private pauseOverlay?: Phaser.GameObjects.Container;
  private pauseLogo?: Phaser.GameObjects.Image;
  private pauseGlitch?: Phaser.Time.TimerEvent;
  private gameOverLogo?: Phaser.GameObjects.Image;
  private pauseOptions: { bg: Phaser.GameObjects.Graphics; text: Phaser.GameObjects.Text }[] = [];
  private levelCompleteOverlay?: Phaser.GameObjects.Container;
  private levelCompleteTween?: Phaser.Tweens.Tween;
  private levelCompleteTimer?: Phaser.Time.TimerEvent;
  private levelCompleteTimers: Phaser.Time.TimerEvent[] = [];
  private levelCompleteTweens: Phaser.Tweens.Tween[] = [];
  private gameScene?: GameScene;

  private progressBarH = 195;
  private progressBarW = 40;
  private powerBoxW = 200;
  private powerBoxH = 30;

  private displayedScore = 0;

  constructor() {
    super({ key: 'UIScene' });
  }

  create() {
    if (this.limitBar) {
      this.limitBar.destroy();
    }
    if (this.progressBar) {
      this.progressBar.destroy();
    }

    this.powerBoxGraphics = [];
    this.powerGlowGraphics = [];
    this.powerLabels = [];
    this.powerContainers = [];
    this.powerTweens = [];
    this.previousPowerStack = [];
    this.displayedScore = 0;
    this.displayedLevel = 1;

    this.drawSidebar();
    this.createPowerBoxes();
    this.createProgressBars();

    this.gameScene = this.scene.get('GameScene') as GameScene;
    this.gameScene.events.on('gameDataUpdate', this.updateUI, this);
    this.gameScene.events.on('gameReset', this.resetUI, this);
  }

  shutdown() {
    if (this.gameScene) {
      this.gameScene.events.off('gameDataUpdate', this.updateUI, this);
      this.gameScene.events.off('gameReset', this.resetUI, this);
    }
    
    for (const tween of this.powerTweens) {
      tween.stop();
    }
    this.powerTweens = [];
    this.powerBoxGraphics = [];
    this.powerGlowGraphics = [];
    this.powerLabels = [];
    this.powerContainers = [];
    this.previousPowerStack = [];
  }

  resetUI() {
    this.hideOverlays();
    this.displayedScore = 0;
    this.displayedLevel = 1;
    this.scoreText.setText('0');
    this.levelText.setText('1');
    this.limitBar.reset();
    this.progressBar.reset();
    this.previousPowerStack = [];
    for (let i = 0; i < MAX_POWER_STACK; i++) {
      const graphics = this.powerBoxGraphics[i];
      const label = this.powerLabels[i];
      graphics.clear();
      graphics.fillStyle(themeService.getNumber('bg.slot'), 1);
      const sidebarCenterX = GAME_AREA_WIDTH + SIDEBAR_WIDTH / 2;
      const sidebarX = sidebarCenterX - this.powerBoxW / 2;
      const startY = 378;
      const gap = 8;
      const y = startY + i * (this.powerBoxH + gap);
      graphics.fillRoundedRect(sidebarX, y, this.powerBoxW, this.powerBoxH, 6);
      graphics.lineStyle(1, themeService.getNumber('ui.panelBorder'), 0.2);
      graphics.strokeRoundedRect(sidebarX, y, this.powerBoxW, this.powerBoxH, 6);
      label.setText('');
    }
  }

  drawSidebar() {
    const sidebarFullBg = this.add.graphics();
    sidebarFullBg.fillStyle(themeService.getNumber('bg.dark'), 1);
    sidebarFullBg.fillRect(GAME_AREA_WIDTH, 0, SIDEBAR_WIDTH, GAME_HEIGHT);

    const centerX = GAME_AREA_WIDTH + SIDEBAR_WIDTH / 2;
    const boxWidth = SIDEBAR_WIDTH - 50;
    const boxX = centerX - boxWidth / 2;

    const sidebarBg = this.add.graphics();
    sidebarBg.fillStyle(themeService.getNumber('bg.sidebar'), 1);
    sidebarBg.fillRoundedRect(GAME_AREA_WIDTH + 10, 20, SIDEBAR_WIDTH - 20, GAME_HEIGHT - 40, 20);
    
    for (let i = 0; i < 3; i++) {
      sidebarBg.lineStyle(2 - i * 0.5, themeService.getNumber('ui.panelBorder'), 0.3 - i * 0.1);
      sidebarBg.strokeRoundedRect(GAME_AREA_WIDTH + 10 + i, 20 + i, SIDEBAR_WIDTH - 20 - i * 2, GAME_HEIGHT - 40 - i * 2, 20 - i);
    }

    const sidebarGlow = this.add.graphics();
    sidebarGlow.fillStyle(themeService.getNumber('ui.panelBorder'), 0.03);
    sidebarGlow.fillRoundedRect(GAME_AREA_WIDTH + 15, 25, SIDEBAR_WIDTH - 30, GAME_HEIGHT - 50, 18);
    this.tweens.add({
      targets: sidebarGlow,
      alpha: { from: 1, to: 0.5 },
      duration: 2000,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    const levelBox = this.add.graphics();
    levelBox.fillStyle(themeService.getNumber('bg.slot'), 1);
    levelBox.fillRoundedRect(boxX, 50, boxWidth, 100, 12);
    levelBox.lineStyle(2, themeService.getNumber('ui.panelBorder'), 0.6);
    levelBox.strokeRoundedRect(boxX, 50, boxWidth, 100, 12);
    levelBox.fillStyle(themeService.getNumber('ui.panelBorder'), 0.08);
    levelBox.fillRoundedRect(boxX + 4, 54, boxWidth - 8, 45, 8);

    const levelLabel = this.add.text(centerX, 75, 'NIVEL', {
      fontFamily: FONT_FAMILY,
      fontSize: '24px',
      color: themeService.getText('text.secondary'),
    });
    levelLabel.setOrigin(0.5, 0.5);

    this.levelText = this.add.text(centerX, 120, '1', {
      fontFamily: FONT_FAMILY,
      fontSize: '48px',
      color: themeService.getText('text.primary'),
      fontStyle: 'bold',
    });
    this.levelText.setOrigin(0.5, 0.5);
    this.levelText.setShadow(0, 0, themeService.getText('text.glow'), 8, true, true);

    const scoreBox = this.add.graphics();
    scoreBox.fillStyle(themeService.getNumber('bg.slot'), 1);
    scoreBox.fillRoundedRect(boxX, 180, boxWidth, 130, 12);
    scoreBox.lineStyle(2, themeService.getNumber('accent.warning'), 0.6);
    scoreBox.strokeRoundedRect(boxX, 180, boxWidth, 130, 12);
    scoreBox.fillStyle(themeService.getNumber('accent.warning'), 0.08);
    scoreBox.fillRoundedRect(boxX + 4, 184, boxWidth - 8, 55, 8);

    const scoreLabel = this.add.text(centerX, 205, 'PUNTOS', {
      fontFamily: FONT_FAMILY,
      fontSize: '24px',
      color: '#33cc55',
    });
    scoreLabel.setOrigin(0.5, 0.5);

    this.scoreText = this.add.text(centerX, 260, '0', {
      fontFamily: FONT_FAMILY,
      fontSize: '42px',
      color: themeService.getText('text.warning'),
      fontStyle: 'bold',
    });
    this.scoreText.setOrigin(0.5, 0.5);
    this.scoreText.setShadow(0, 0, '#00ff41', 10, true, true);

    const specialLabel = this.add.text(centerX, 340, 'ESPECIAL', {
      fontFamily: FONT_FAMILY,
      fontSize: '24px',
      color: themeService.getText('text.secondary'),
    });
    specialLabel.setOrigin(0.5, 0.5);
  }

  createPowerBoxes() {
    const sidebarCenterX = GAME_AREA_WIDTH + SIDEBAR_WIDTH / 2;
    const sidebarX = sidebarCenterX - this.powerBoxW / 2;
    const startY = 378;
    const gap = 8;
    const boxW = this.powerBoxW;
    const boxH = this.powerBoxH;

    const containerBg = this.add.graphics();
    containerBg.fillStyle(themeService.getNumber('bg.sidebar'), 1);
    containerBg.fillRoundedRect(sidebarX - 8, startY - 8, boxW + 16, (boxH + gap) * MAX_POWER_STACK + 8, 12);
    containerBg.lineStyle(1, themeService.getNumber('ui.panelBorder'), 0.3);
    containerBg.strokeRoundedRect(sidebarX - 8, startY - 8, boxW + 16, (boxH + gap) * MAX_POWER_STACK + 8, 12);

    for (let i = 0; i < MAX_POWER_STACK; i++) {
      const y = startY + i * (this.powerBoxH + gap);

      const glowGraphic = this.add.graphics();
      glowGraphic.setAlpha(0);
      this.powerGlowGraphics.push(glowGraphic);

      const slotBg = this.add.graphics();
      slotBg.fillStyle(themeService.getNumber('bg.slot'), 1);
      slotBg.fillRoundedRect(sidebarX, y, this.powerBoxW, this.powerBoxH, 6);
      slotBg.lineStyle(1, themeService.getNumber('ui.panelBorder'), 0.2);
      slotBg.strokeRoundedRect(sidebarX, y, this.powerBoxW, this.powerBoxH, 6);

      this.powerBoxGraphics.push(slotBg);

      const container = this.add.container(sidebarX + this.powerBoxW / 2, y + this.powerBoxH / 2);
      this.powerContainers.push(container);

      const label = this.add.text(0, 0, '', {
        fontFamily: FONT_FAMILY,
        fontSize: '20px',
        color: themeService.getText('game.wordText'),
        fontStyle: 'bold',
      });
      label.setOrigin(0.5, 0.5);
      container.add(label);
      this.powerLabels.push(label);
    }
  }

  private barY = 705;

  createProgressBars() {
    const sidebarCenterX = GAME_AREA_WIDTH + SIDEBAR_WIDTH / 2;
    const limitBarX = sidebarCenterX - 55;
    const progressBarX = sidebarCenterX + 55;
    const barW = this.progressBarW;
    const barH = this.progressBarH;
    const barY = this.barY;

    this.limitBar = new ProgressBar(this, {
      x: limitBarX,
      y: barY + barH / 2,
      width: barW,
      height: barH,
      fillColor: themeService.getNumber('accent.danger'),
      glowColor: themeService.getNumber('game.dangerGlow'),
      bgColor: themeService.getNumber('bg.slot'),
      label: 'LÍMITE',
      showValue: true,
      orientation: 'vertical',
      style: 'elaborate',
      animated: true,
    });
    this.add.existing(this.limitBar);

    this.progressBar = new ProgressBar(this, {
      x: progressBarX,
      y: barY + barH / 2,
      width: barW,
      height: barH,
      fillColor: themeService.getNumber('accent.success'),
      glowColor: themeService.getNumber('effects.glow'),
      bgColor: themeService.getNumber('bg.slot'),
      label: 'PROG',
      showValue: true,
      orientation: 'vertical',
      style: 'elaborate',
      animated: true,
    });
    this.add.existing(this.progressBar);
  }

  updateUI(data: GameData) {
    if (data.level !== this.displayedLevel) {
      this.displayedLevel = data.level;
      this.levelText.setText(data.level.toString());
      this.tweens.add({
        targets: this.levelText,
        scaleX: 1.4,
        scaleY: 1.4,
        duration: 150,
        ease: 'Power2',
        yoyo: true,
      });
    }

    if (data.score !== this.displayedScore) {
      const fromScore = this.displayedScore;
      const toScore = data.score;

      this.tweens.addCounter({
        from: fromScore,
        to: toScore,
        duration: 300,
        ease: 'Power2',
        onUpdate: (tween) => {
          const value = Math.floor(tween.getValue() ?? toScore);
          this.scoreText.setText(value.toString());
        },
      });

      this.displayedScore = toScore;
    }

    this.limitBar.setValue(data.limitPct, true);
    this.progressBar.setValue(data.progressPct, true);

    const usedPowerIndex = this.findUsedPowerIndex(this.previousPowerStack, data.powerStack);
    if (usedPowerIndex !== -1 && usedPowerIndex < this.powerContainers.length) {
      const container = this.powerContainers[usedPowerIndex];
      const tween = this.tweens.add({
        targets: container,
        scaleX: 1.5,
        scaleY: 1.5,
        alpha: 0,
        duration: 300,
        ease: 'Power2',
        onComplete: () => {
          if (!this.levelCompleteOverlay) {
            container.setScale(1, 1);
            container.setAlpha(1);
            this.updatePowerBoxes(data);
          }
        },
      });
      this.powerTweens.push(tween);
    } else {
      this.updatePowerBoxes(data);
    }
    this.previousPowerStack = [...data.powerStack];

    if (data.gameState === 'gameOver') {
      this.showGameOver();
    } else if (data.gameState === 'levelComplete') {
      this.showLevelComplete();
    } else if (data.gameState === 'paused') {
      this.showPause(data.pauseIndex ?? 0);
    } else {
      this.hideOverlays();
    }
  }

  findUsedPowerIndex(previous: PowerType[], current: PowerType[]): number {
    if (previous.length === current.length) return -1;
    for (let i = 0; i < previous.length; i++) {
      if (i >= current.length || previous[i] !== current[i]) {
        return i;
      }
    }
    return -1;
  }

 updatePowerBoxes(data: GameData) {
    const sidebarCenterX = GAME_AREA_WIDTH + SIDEBAR_WIDTH / 2;
    const sidebarX = sidebarCenterX - this.powerBoxW / 2;
    const startY = 378;
    const gap = 8;
    const boxW = this.powerBoxW;
    const boxH = this.powerBoxH;

    for (let i = 0; i < MAX_POWER_STACK; i++) {
      const graphics = this.powerBoxGraphics[i];
      const glowGraphic = this.powerGlowGraphics[i];
      const label = this.powerLabels[i];
      const y = startY + i * (boxH + gap);

      if (!graphics || !graphics.active) {
        console.warn('[UIScene] powerBoxGraphics or powerGlowGraphics inactive at index', i);
        return;
      }

      graphics.clear();
      glowGraphic.clear();

      const power = data.powerStack[i];
      if (power) {
        const color = POWER_COLORS[power];

        graphics.fillStyle(themeService.getNumber('bg.sidebar'), 0.8);
        graphics.fillRoundedRect(sidebarX + 2, y + 2, boxW, boxH, 6);

        graphics.fillStyle(color, 1);
        graphics.fillRoundedRect(sidebarX, y, boxW, boxH, 6);

        graphics.lineStyle(2, color, 0.8);
        graphics.strokeRoundedRect(sidebarX, y, boxW, boxH, 6);

        for (let j = 0; j < 3; j++) {
          glowGraphic.lineStyle(4 - j, color, 0.3 - j * 0.1);
          glowGraphic.strokeRoundedRect(sidebarX - 3 - j * 2, y - 3 - j * 2, boxW + 6 + j * 4, boxH + 6 + j * 4, 8 + j);
        }
        glowGraphic.setAlpha(0.6);

        const glowTween = this.tweens.add({
          targets: glowGraphic,
          alpha: { from: 0.6, to: 0.2 },
          duration: 800,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
        this.powerTweens.push(glowTween);

        label.setText(`${POWER_SYMBOLS[power]} ${POWER_NAMES[power]}`);
        label.setColor('#000000');
        label.setShadow(0, 0, '#000000', 0, false, false);
      } else {
        graphics.fillStyle(themeService.getNumber('bg.slot'), 1);
        graphics.fillRoundedRect(sidebarX, y, boxW, boxH, 6);
        graphics.lineStyle(1, themeService.getNumber('ui.panelBorder'), 0.2);
        graphics.strokeRoundedRect(sidebarX, y, boxW, boxH, 6);
        glowGraphic.setAlpha(0);
        label.setText('');
        label.setShadow(0, 0, '#000000', 0, false, false);
      }
    }
  }

  /**
   * Monitor CRT de los 2000: carcasa beige, pantalla de cristal verde con
   * líneas de escaneo y peana. La pantalla ocupa 800x620 centrada en (0,0).
   */
  drawMonitor(container: Phaser.GameObjects.Container, title: string) {
    const SW = 800;
    const SH = 620;
    const g = this.add.graphics();

    // Peana: cuello y base
    g.fillStyle(0x000000, 0.35);
    g.fillEllipse(0, 478, 460, 34);
    g.fillStyle(0x9a9686, 1);
    g.beginPath();
    g.moveTo(-130, 400);
    g.lineTo(130, 400);
    g.lineTo(165, 460);
    g.lineTo(-165, 460);
    g.closePath();
    g.fillPath();
    g.fillStyle(0xb8b4a4, 1);
    g.fillRoundedRect(-200, 452, 400, 30, 14);
    g.fillStyle(0xd6d2c2, 1);
    g.fillRoundedRect(-196, 454, 392, 8, 4);

    // Carcasa
    g.fillStyle(0x6e6b5e, 1);
    g.fillRoundedRect(-444, -354, 888, 758, 40);
    g.fillStyle(0xb8b4a4, 1);
    g.fillRoundedRect(-440, -350, 880, 750, 38);
    g.fillStyle(0xd6d2c2, 1);
    g.fillRoundedRect(-436, -346, 872, 22, 18);
    g.fillStyle(0x9c9888, 1);
    g.fillRoundedRect(-436, 340, 872, 56, 18);

    // Marco hundido alrededor del cristal
    g.fillStyle(0x7d7a6c, 1);
    g.fillRoundedRect(-418, -328, 836, 656, 34);
    g.fillStyle(0x161614, 1);
    g.fillRoundedRect(-410, -320, 820, 640, 30);

    // Cristal
    g.fillStyle(0x000a00, 1);
    g.fillRoundedRect(-SW / 2, -SH / 2, SW, SH, 26);
    for (let i = 0; i < 14; i++) {
      g.lineStyle(4, 0x00ff41, 0.05 * (1 - i / 14));
      g.strokeRoundedRect(-SW / 2 + i * 3, -SH / 2 + i * 3, SW - i * 6, SH - i * 6, Math.max(8, 26 - i * 2));
    }
    g.lineStyle(1, 0x000000, 0.22);
    for (let y = -SH / 2 + 3; y < SH / 2; y += 4) {
      g.lineBetween(-SW / 2 + 6, y, SW / 2 - 6, y);
    }
    g.fillStyle(0xffffff, 0.018);
    g.fillEllipse(-SW / 4, -SH / 2 + 90, 220, 60);

    // Barra de título de la "ventana"
    g.fillStyle(0x007a20, 1);
    g.fillRect(-SW / 2 + 14, -SH / 2 + 12, SW - 28, 26);
    g.fillStyle(0x00ff41, 1);
    for (let i = 0; i < 3; i++) {
      g.fillRect(SW / 2 - 30 - i * 22, -SH / 2 + 18, 14, 14);
    }
    g.lineStyle(1, 0x00ff41, 0.35);
    g.strokeRect(-SW / 2 + 14, -SH / 2 + 12, SW - 28, SH - 24);

    // Mentón: botón de encendido, LED y rejilla
    g.fillStyle(0x6e6b5e, 1);
    g.fillRoundedRect(332, 352, 34, 22, 5);
    g.fillStyle(0xd6d2c2, 1);
    g.fillRoundedRect(334, 354, 30, 16, 4);
    g.fillStyle(0x00ff41, 0.35);
    g.fillCircle(396, 363, 11);
    g.fillStyle(0x00ff41, 1);
    g.fillCircle(396, 363, 5);
    g.lineStyle(2, 0x77735f, 1);
    for (let i = 0; i < 6; i++) {
      g.lineBetween(-60 + i * 14, 356, -60 + i * 14, 372);
    }
    container.add(g);

    const brand = this.add.text(-410, 362, 'CODEMANIAC', {
      fontFamily: FONT_FAMILY,
      fontSize: '18px',
      color: '#4f4c40',
      fontStyle: 'bold',
    });
    brand.setOrigin(0, 0.5);
    container.add(brand);

    const titleText = this.add.text(-SW / 2 + 24, -SH / 2 + 25, `C:\\CODEMANIAC\\${title}`, {
      fontFamily: FONT_FAMILY,
      fontSize: '14px',
      color: '#000a00',
      fontStyle: 'bold',
    });
    titleText.setOrigin(0, 0.5);
    container.add(titleText);
  }

  showPause(selected: number) {
    if (!this.pauseOverlay) {
      const overlay = this.add.container(0, 0);
      overlay.setDepth(900);
      this.pauseOverlay = overlay;

      const dim = this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0.8);
      overlay.add(dim);
      this.pauseLogo = this.addBackLogo(overlay, { scale: 1.3, alpha: 0.6, y: 140, glitch: true });

      const monitor = this.add.container(GAME_WIDTH / 2, GAME_HEIGHT / 2);
      overlay.add(monitor);
      this.drawMonitor(monitor, 'PAUSA.exe');

      const title = this.add.text(0, -150, 'PAUSA', {
        fontFamily: FONT_FAMILY,
        fontSize: '72px',
        color: '#00ff41',
        fontStyle: 'bold',
      });
      title.setOrigin(0.5, 0.5);
      title.setShadow(0, 0, '#00ff41', 14, true, true);
      monitor.add(title);

      const labels = ['CONTINUAR', 'MENÚ PRINCIPAL'];
      this.pauseOptions = labels.map((label, i) => {
        const y = -10 + i * 84;
        const bg = this.add.graphics();
        bg.setPosition(0, y);
        monitor.add(bg);

        const text = this.add.text(0, y, label, {
          fontFamily: FONT_FAMILY,
          fontSize: '32px',
          color: '#00ff41',
          fontStyle: 'bold',
        });
        text.setOrigin(0.5, 0.5);
        monitor.add(text);

        const hit = this.add.rectangle(0, y, 440, 64, 0x000000, 0);
        hit.setInteractive({ useHandCursor: true });
        hit.on('pointerdown', () => (this.gameScene as GameScene).confirmPauseOption(i));
        monitor.add(hit);
        return { bg, text };
      });

      const hint = this.add.text(0, 215, '↑ ↓ elegir   ENTER confirmar   ESC continuar', {
        fontFamily: FONT_FAMILY,
        fontSize: '18px',
        color: '#33cc55',
      });
      hint.setOrigin(0.5, 0.5);
      monitor.add(hint);
    }

    this.pauseOptions.forEach(({ bg, text }, i) => {
      const on = i === selected;
      bg.clear();
      bg.fillStyle(on ? 0x06330f : 0x000a00, 1);
      bg.fillRoundedRect(-220, -32, 440, 64, 12);
      bg.lineStyle(2, 0x00ff41, on ? 1 : 0.3);
      bg.strokeRoundedRect(-220, -32, 440, 64, 12);
      text.setColor(on ? '#ffffff' : '#00ff41');
      text.setText(on ? `▶ ${['CONTINUAR', 'MENÚ PRINCIPAL'][i]} ◀` : ['CONTINUAR', 'MENÚ PRINCIPAL'][i]);
    });
  }

  // Logo CODEMANIAC detrás del monitor (el borde superior del monitor, y=186, tapa un poco las letras), con fundido y latido.
  addBackLogo(
    container: Phaser.GameObjects.Container,
    opts: { scale?: number; alpha?: number; y?: number; glitch?: boolean } = {}
  ): Phaser.GameObjects.Image | undefined {
    if (!this.textures.exists('logo')) return undefined;
    const { scale = 1, alpha = 1, y = 150, glitch = false } = opts;
    const x = GAME_WIDTH / 2;

    // Copias para el glitch (separación de color y franja desplazada), ocultas en reposo.
    const ghosts: Phaser.GameObjects.Image[] = [];
    if (glitch) {
      for (const tint of [0x00ff41, 0xffffff]) {
        const gh = this.add.image(x, y, 'logo').setDisplaySize(1000 * scale, 235 * scale);
        gh.setTint(tint).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
        container.add(gh);
        ghosts.push(gh);
      }
    }

    const logo = this.add.image(x, y, 'logo');
    logo.setDisplaySize(1000 * scale, 235 * scale);
    const sx = logo.scaleX;
    const sy = logo.scaleY;
    logo.setAlpha(0);
    container.add(logo);

    if (glitch) {
      const band = this.add.image(x, y, 'logo').setDisplaySize(1000 * scale, 235 * scale).setAlpha(0);
      container.add(band);
      ghosts.push(band);
    }

    this.tweens.add({ targets: logo, alpha, duration: 400 });
    this.tweens.add({
      targets: logo,
      scaleX: { from: sx, to: sx * 1.02 },
      scaleY: { from: sy, to: sy * 1.02 },
      duration: 2000,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    if (glitch) this.scheduleGlitch(logo, ghosts, x, alpha);
    return logo;
  }

  // Ráfagas de glitch cada 1,2-2,8 s: saltos, parpadeo, copias de color desplazadas y una franja movida.
  private scheduleGlitch(logo: Phaser.GameObjects.Image, ghosts: Phaser.GameObjects.Image[], x: number, alpha: number) {
    const [green, white, band] = ghosts;
    const R = Phaser.Math.Between;
    this.pauseGlitch = this.time.delayedCall(R(1200, 2800), () => {
      const steps = R(4, 6);
      let i = 0;
      const step = () => {
        if (!logo.active) return;
        if (i++ >= steps) {
          logo.setX(x).setAlpha(alpha);
          for (const g of ghosts) g.setAlpha(0).setX(x);
          band.setCrop();
          this.scheduleGlitch(logo, ghosts, x, alpha);
          return;
        }
        for (const g of ghosts) g.setScale(logo.scaleX, logo.scaleY);
        logo.setX(x + R(-12, 12)).setAlpha(Math.random() < 0.5 ? alpha * 0.5 : alpha);
        green.setX(x + R(-16, -8)).setAlpha(0.35);
        white.setX(x + R(8, 16)).setAlpha(0.25);
        const h = band.height;
        const bh = h * Phaser.Math.FloatBetween(0.1, 0.25);
        band.setCrop(0, R(0, Math.floor(h - bh)), band.width, bh);
        band.setX(x + R(20, 40) * (Math.random() < 0.5 ? -1 : 1)).setAlpha(0.4);
        this.pauseGlitch = this.time.delayedCall(60, step);
      };
      step();
    });
  }

  hidePause() {
    if (!this.pauseOverlay) return;
    if (this.pauseLogo) this.tweens.killTweensOf(this.pauseLogo);
    this.pauseLogo = undefined;
    this.pauseGlitch?.remove();
    this.pauseGlitch = undefined;
    this.pauseOverlay.destroy();
    this.pauseOverlay = undefined;
    this.pauseOptions = [];
  }

  async showGameOver() {
    if (this.gameOverOverlay) return;

    const gameScene = this.scene.get('GameScene') as GameScene;
    const finalScore = gameScene.score;
    const finalLevel = gameScene.level;
    const isNewHighScore = storageService.setHighScore(finalScore);
    const highScore = storageService.getHighScore();

    let globalRank: number | null = null;
    let totalPlayers = 0;
    
    const user = authService.getUser();
    if (user) {
      if (finalScore > 0) {
        const result = await authService.submitScore(finalScore, finalLevel);
        if (result) {
          globalRank = result.rank;
          totalPlayers = result.total;
        }
      }
    } else {
      storageService.addToLeaderboard(finalScore, finalLevel);
    }

    this.gameOverOverlay = this.add.container(0, 0);

    const bg = this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0.85);
    this.gameOverOverlay.add(bg);

    this.gameOverLogo = this.addBackLogo(this.gameOverOverlay);

    const scrollX = GAME_WIDTH / 2;
    const scrollY = GAME_HEIGHT / 2;

    const scrollContainer = this.add.container(scrollX, scrollY);
    
    this.drawMonitor(scrollContainer, 'FIN_DEL_JUEGO.exe');

    const skull = this.add.text(0, -180, '💀', {
      fontSize: '50px',
    });
    skull.setOrigin(0.5, 0.5);
    skull.setAlpha(0);
    skull.setScale(0);
    scrollContainer.add(skull);

    const gameOverText = this.add.text(0, -115, 'FIN DEL JUEGO', {
      fontFamily: FONT_FAMILY,
      fontSize: '38px',
      color: '#ff3030',
      fontStyle: 'bold',
    });
    gameOverText.setOrigin(0.5, 0.5);
    gameOverText.setAlpha(0);
    gameOverText.setScale(0.5);
    scrollContainer.add(gameOverText);

    const divider1 = this.add.graphics();
    divider1.lineStyle(1, 0x00aa2c, 0.5);
    divider1.lineBetween(-160, -70, 160, -70);
    scrollContainer.add(divider1);

    const divider2 = this.add.graphics();
    divider2.lineStyle(1, 0x00aa2c, 0.5);
    divider2.lineBetween(-160, 60, 160, 60);
    scrollContainer.add(divider2);

    const divider3 = this.add.graphics();
    divider3.lineStyle(2, 0x00aa2c, 0.5);
    divider3.lineBetween(-160, 120, 160, 120);
    scrollContainer.add(divider3);

    const scoreLabel = this.add.text(-60, -40, 'PUNTOS', {
      fontFamily: FONT_FAMILY,
      fontSize: '22px',
      color: '#33cc55',
    });
    scoreLabel.setOrigin(0.5, 0.5);
    scoreLabel.setAlpha(0);
    scrollContainer.add(scoreLabel);

    const scoreValue = this.add.text(60, -40, this.formatNumber(finalScore), {
      fontFamily: FONT_FAMILY,
      fontSize: '28px',
      color: '#00ff41',
      fontStyle: 'bold',
    });
    scoreValue.setOrigin(0.5, 0.5);
    scoreValue.setAlpha(0);
    scrollContainer.add(scoreValue);

    const levelLabel = this.add.text(-60, 15, 'NIVEL', {
      fontFamily: FONT_FAMILY,
      fontSize: '22px',
      color: '#33cc55',
    });
    levelLabel.setOrigin(0.5, 0.5);
    levelLabel.setAlpha(0);
    scrollContainer.add(levelLabel);

    const levelValue = this.add.text(60, 15, `${finalLevel}`, {
      fontFamily: FONT_FAMILY,
      fontSize: '28px',
      color: '#7dffa0',
      fontStyle: 'bold',
    });
    levelValue.setOrigin(0.5, 0.5);
    levelValue.setAlpha(0);
    scrollContainer.add(levelValue);

    const highScoreLabel = this.add.text(0, 80, 'RÉCORD', {
      fontFamily: FONT_FAMILY,
      fontSize: '22px',
      color: '#33cc55',
    });
    highScoreLabel.setOrigin(0.5, 0.5);
    highScoreLabel.setAlpha(0);
    scrollContainer.add(highScoreLabel);

    const highScoreValue = this.add.text(0, 115, this.formatNumber(highScore), {
      fontFamily: FONT_FAMILY,
      fontSize: '36px',
      color: isNewHighScore ? '#00ff41' : '#7dffa0',
      fontStyle: 'bold',
    });
    highScoreValue.setOrigin(0.5, 0.5);
    highScoreValue.setAlpha(0);
    scrollContainer.add(highScoreValue);

    let newRecordText: Phaser.GameObjects.Text | null = null;
    if (isNewHighScore) {
      newRecordText = this.add.text(0, 155, '★ NUEVO RÉCORD ★', {
        fontFamily: FONT_FAMILY,
        fontSize: '20px',
        color: '#00ff41',
        fontStyle: 'bold',
      });
      newRecordText.setOrigin(0.5, 0.5);
      newRecordText.setAlpha(0);
      scrollContainer.add(newRecordText);
    } else if (globalRank !== null && globalRank <= 10) {
      newRecordText = this.add.text(0, 155, `★ PUESTO GLOBAL #${globalRank} / ${totalPlayers} ★`, {
        fontFamily: FONT_FAMILY,
        fontSize: '18px',
        color: '#7dffa0',
        fontStyle: 'bold',
      });
      newRecordText.setOrigin(0.5, 0.5);
      newRecordText.setAlpha(0);
      scrollContainer.add(newRecordText);
    }

    const restartText = this.add.text(0, 170, 'ESPACIO - Reiniciar', {
      fontFamily: FONT_FAMILY,
      fontSize: '18px',
      color: '#33cc55',
    });
    restartText.setOrigin(0.5, 0.5);
    restartText.setAlpha(0);
    scrollContainer.add(restartText);

    const menuText = this.add.text(0, 200, 'ESC - Menú principal', {
      fontFamily: FONT_FAMILY,
      fontSize: '18px',
      color: '#33cc55',
    });
    menuText.setOrigin(0.5, 0.5);
    menuText.setAlpha(0);
    scrollContainer.add(menuText);

    this.gameOverOverlay.add(scrollContainer);

    scrollContainer.setScale(0.8, 0.8);
    scrollContainer.setAlpha(0);
    
    this.tweens.add({
      targets: scrollContainer,
      alpha: 1,
      scaleX: 1,
      scaleY: 1,
      duration: 400,
      delay: 150,
      ease: 'Back.easeOut',
      onComplete: () => {
        this.tweens.add({
          targets: skull,
          alpha: 1,
          scaleX: 1,
          scaleY: 1,
          duration: 300,
          ease: 'Back.easeOut',
        });

        this.time.delayedCall(200, () => {
          this.tweens.add({
            targets: gameOverText,
            alpha: 1,
            scaleX: 1,
            scaleY: 1,
            duration: 300,
            ease: 'Back.easeOut',
            onComplete: () => {
              this.tweens.add({
                targets: gameOverText,
                scaleX: 1.05,
                scaleY: 1.05,
                duration: 800,
                yoyo: true,
                repeat: -1,
                ease: 'Sine.easeInOut',
              });
            },
          });
        });

        this.time.delayedCall(500, () => {
          this.tweens.add({
            targets: [scoreLabel, scoreValue, levelLabel, levelValue],
            alpha: 1,
            duration: 200,
          });
          this.tweens.addCounter({
            from: 0,
            to: finalScore,
            duration: 1000,
            ease: 'Power2',
            onUpdate: (tween) => {
              const v = Math.floor(tween.getValue() ?? finalScore);
              scoreValue.setText(this.formatNumber(v));
            },
          });
        });

        this.time.delayedCall(1200, () => {
          this.tweens.add({
            targets: [highScoreLabel, highScoreValue],
            alpha: 1,
            duration: 200,
            onComplete: () => {
              if (isNewHighScore && newRecordText) {
                this.time.delayedCall(300, () => {
                  this.tweens.add({
                    targets: newRecordText,
                    alpha: 1,
                    scaleX: 1.2,
                    scaleY: 1.2,
                    duration: 200,
                    yoyo: true,
                    repeat: 2,
                    onComplete: () => {
                      this.tweens.add({
                        targets: newRecordText,
                        alpha: 1,
                        scaleX: 1,
                        scaleY: 1,
                      });
                    },
                  });
                });
              }
            },
          });
        });

        this.time.delayedCall(1800, () => {
          this.tweens.add({
            targets: [restartText, menuText],
            alpha: 1,
            duration: 200,
            onComplete: () => {
              this.tweens.add({
                targets: [restartText, menuText],
                alpha: { from: 1, to: 0.4 },
                duration: 500,
                yoyo: true,
                repeat: -1,
              });
            },
          });
        });
      },
    });
  }

  showLevelComplete() {
    if (this.levelCompleteOverlay) {
      this.levelCompleteOverlay.destroy();
      this.levelCompleteOverlay = undefined;
    }

    for (const timer of this.levelCompleteTimers) {
      timer.destroy();
    }
    this.levelCompleteTimers = [];

    this.levelCompleteOverlay = this.add.container(0, 0);

    const bg = this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0.75);
    this.levelCompleteOverlay.add(bg);

    const scrollX = GAME_WIDTH / 2;
    const scrollY = GAME_HEIGHT / 2;

    const scrollContainer = this.add.container(scrollX, scrollY);
    
    this.drawMonitor(scrollContainer, 'NIVEL_COMPLETADO.exe');

    const gameScene = this.scene.get('GameScene') as GameScene;
    const currentScore = gameScene.score;
    const accuracy = gameScene.calculateAccuracy();
    const accBonus = gameScene.calculateAccuracyBonus();
    const errorFree = gameScene.isErrorFree();
    const bonusTotal = gameScene.calculateLevelTotal();
    const finalScore = currentScore + bonusTotal;

    const titleText = this.add.text(0, -200, '¡NIVEL COMPLETADO!', {
      fontFamily: FONT_FAMILY,
      fontSize: '36px',
      color: '#00ff41',
      fontStyle: 'bold',
    });
    titleText.setOrigin(0.5, 0.5);
    titleText.setShadow(2, 2, '#00aa2c', 2, true, true);
    scrollContainer.add(titleText);

    const divider = this.add.graphics();
    divider.lineStyle(2, 0x00aa2c, 0.5);
    divider.lineBetween(-180, -155, 180, -155);
    scrollContainer.add(divider);

    const stats: { label: string; value: number; suffix: string; y: number }[] = [
      { label: 'Precisión', value: accuracy, suffix: '%', y: -80 },
      { label: errorFree ? 'Sin errores' : 'Errores', value: -1, suffix: errorFree ? '✅' : '❌', y: -20 },
      { label: 'Bonus', value: accBonus, suffix: '', y: 40 },
    ];

    const valueTexts: Phaser.GameObjects.Text[] = [];

    for (const stat of stats) {
      const label = this.add.text(-120, stat.y, stat.label, {
        fontFamily: FONT_FAMILY,
        fontSize: '30px',
        color: '#33cc55',
      });
      label.setOrigin(0, 0.5);
      label.setAlpha(0);
      scrollContainer.add(label);

      const isSpecial = stat.value < 0;
      const value = this.add.text(140, stat.y, isSpecial ? stat.suffix : '0' + stat.suffix, {
        fontFamily: FONT_FAMILY,
        fontSize: '30px',
        color: '#00ff41',
        fontStyle: 'bold',
      });
      value.setOrigin(1, 0.5);
      value.setAlpha(0);
      scrollContainer.add(value);

      valueTexts.push(value);

      const delay = 600 + stats.indexOf(stat) * 400;
      const timer = this.time.delayedCall(delay, () => {
        const fadeTween = this.tweens.add({
          targets: [label, value],
          alpha: 1,
          duration: 200,
        });
        this.levelCompleteTweens.push(fadeTween);
        if (!isSpecial && stat.value > 0) {
          const counterTween = this.tweens.addCounter({
            from: 0,
            to: stat.value,
            duration: 500,
            ease: 'Power2',
            onUpdate: (tween) => {
              const v = Math.floor(tween.getValue() ?? stat.value);
              value.setText(stat.suffix === '%' ? `${v}%` : this.formatNumber(v));
            },
          });
          this.levelCompleteTweens.push(counterTween);
        }
      });
      this.levelCompleteTimers.push(timer);
    }

    const divider2 = this.add.graphics();
    divider2.lineStyle(2, 0x00aa2c, 0.5);
    divider2.lineBetween(-180, 120, 180, 120);
    scrollContainer.add(divider2);

    const totalLabel = this.add.text(0, 160, 'PUNTUACIÓN TOTAL', {
      fontFamily: FONT_FAMILY,
      fontSize: '26px',
      color: '#33cc55',
      fontStyle: 'bold',
    });
    totalLabel.setOrigin(0.5, 0.5);
    scrollContainer.add(totalLabel);

    const totalValue = this.add.text(0, 195, this.formatNumber(currentScore), {
      fontFamily: FONT_FAMILY,
      fontSize: '42px',
      color: '#00ff41',
      fontStyle: 'bold',
    });
    totalValue.setOrigin(0.5, 0.5);
    totalValue.setShadow(1, 1, '#00aa2c', 3, true, true);
    scrollContainer.add(totalValue);

    this.levelCompleteTimer = this.time.delayedCall(2400, () => {
      this.levelCompleteTween = this.tweens.addCounter({
        from: currentScore,
        to: finalScore,
        duration: 1000,
        ease: 'Power2',
        onUpdate: (tween) => {
          totalValue.setText(this.formatNumber(Math.floor(tween.getValue() ?? finalScore)));
        },
      });
      this.levelCompleteTweens.push(this.levelCompleteTween);
    });

    const continueText = this.add.text(0, 250, 'ENTER - Continuar', {
      fontFamily: FONT_FAMILY,
      fontSize: '20px',
      color: '#00ff41',
    });
    continueText.setOrigin(0.5, 0.5);
    continueText.setShadow(0, 0, '#00aa2c', 4, true, true);
    scrollContainer.add(continueText);

    const blinkTween = this.tweens.add({
      targets: continueText,
      alpha: { from: 1, to: 0.4 },
      duration: 600,
      yoyo: true,
      repeat: -1,
    });
    this.levelCompleteTweens.push(blinkTween);

    scrollContainer.setScale(0.8, 0.8);
    scrollContainer.setAlpha(0);
    
    this.tweens.add({
      targets: scrollContainer,
      alpha: 1,
      scaleX: 1,
      scaleY: 1,
      duration: 400,
      delay: 150,
      ease: 'Back.easeOut',
    });

    this.levelCompleteOverlay.add(scrollContainer);

    const divider3 = this.add.graphics();
    divider3.lineStyle(1, 0x00aa2c, 0.5);
    divider3.lineBetween(-160, -70, 160, -70);
    scrollContainer.add(divider3);
  }

  formatNumber(n: number): string {
    let s = n.toString();
    while (s.length < 4) s = '0' + s;
    return s;
  }

  hideOverlays() {
    this.hidePause();
    if (this.gameOverOverlay) {
      this.tweens.add({
        targets: this.gameOverOverlay,
        alpha: 0,
        duration: 300,
        ease: 'Quad.easeIn',
        onComplete: () => {
          if (this.gameOverOverlay) {
            this.tweens.killTweensOf(this.gameOverOverlay);
            if (this.gameOverLogo) this.tweens.killTweensOf(this.gameOverLogo);
            this.gameOverLogo = undefined;
            this.gameOverOverlay.destroy();
            this.gameOverOverlay = undefined;
          }
        },
      });
    }
    if (this.levelCompleteOverlay) {
      for (const timer of this.levelCompleteTimers) {
        timer.destroy();
      }
      this.levelCompleteTimers = [];
      if (this.levelCompleteTimer) {
        this.levelCompleteTimer.destroy();
        this.levelCompleteTimer = undefined;
      }
      for (const tween of this.levelCompleteTweens) {
        tween.stop();
      }
      this.levelCompleteTweens = [];
      this.levelCompleteTween = undefined;
      
      this.tweens.add({
        targets: this.levelCompleteOverlay,
        alpha: 0,
        duration: 300,
        ease: 'Quad.easeIn',
        onComplete: () => {
          if (this.levelCompleteOverlay) {
            this.levelCompleteOverlay.destroy();
            this.levelCompleteOverlay = undefined;
          }
        },
      });
    }
  }
}
