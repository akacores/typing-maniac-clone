import Phaser from 'phaser';

import { FONT_FAMILY, GAME_HEIGHT, GAME_WIDTH } from '../config/constants';
import { audioService } from '../services/AudioService';
import { authService } from '../services/AuthService';
import { BackgroundRenderer } from '../services/BackgroundRenderer';
import { themeService } from '../services/ThemeService';

/**
 * Pantalla de apodo: el ranking no usa cuentas, solo un nombre que se
 * elige una vez y se guarda en el navegador.
 */
export class AuthScene extends Phaser.Scene {
  private submitting = false;
  private nickInput?: Phaser.GameObjects.DOMElement;

  constructor() {
    super({ key: 'AuthScene' });
  }

  preload() {
    this.load.image('logo', 'codemaniac.png');
  }

  create() {
    this.submitting = false;
    BackgroundRenderer.draw(this);

    authService.initialize().then((user) => {
      // Sin servidor de ranking, o con apodo ya elegido: directo al menú.
      if (!authService.isConfigured() || user) {
        this.scene.start('MenuScene');
        return;
      }
      this.drawNicknameUI();
    });
  }

  private drawNicknameUI() {
    const centerX = GAME_WIDTH / 2;
    const centerY = GAME_HEIGHT / 2;
    const accent = themeService.getNumber('ui.panelBorder');

    const logo = this.add.image(centerX, centerY - 210, 'logo');
    logo.setDisplaySize(620, 146);

    const panelW = 520;
    const panelH = 300;
    const panelX = centerX - panelW / 2;
    const panelY = centerY - 100;

    const panel = this.add.graphics();
    panel.fillStyle(themeService.getNumber('bg.sidebar'), 0.95);
    panel.fillRoundedRect(panelX, panelY, panelW, panelH, 20);
    for (let i = 0; i < 3; i++) {
      panel.lineStyle(2 - i * 0.5, accent, 0.6 - i * 0.15);
      panel.strokeRoundedRect(panelX + i, panelY + i, panelW - i * 2, panelH - i * 2, 20 - i);
    }

    this.add.text(centerX, panelY + 40, 'ELIGE TU APODO', {
      fontFamily: FONT_FAMILY,
      fontSize: '28px',
      color: themeService.getText('text.primary'),
      fontStyle: 'bold',
    }).setOrigin(0.5, 0.5);

    this.add.text(centerX, panelY + 80, 'Así aparecerás en el ranking', {
      fontFamily: FONT_FAMILY,
      fontSize: '16px',
      color: themeService.getText('text.secondary'),
    }).setOrigin(0.5, 0.5);

    this.nickInput = this.add.dom(centerX, panelY + 135, 'input', [
      'width: 360px',
      'height: 46px',
      'box-sizing: border-box',
      'padding: 0 14px',
      'font: 700 22px "JetBrains Mono", monospace',
      'text-align: center',
      'color: #00ff41',
      'background: #000a00',
      'border: 2px solid #00ff41',
      'border-radius: 10px',
      'outline: none',
      'caret-color: #00ff41',
    ].join(';'));
    const el = this.nickInput.node as HTMLInputElement;
    el.type = 'text';
    el.maxLength = 16;
    el.placeholder = 'tu_apodo';
    el.value = authService.getSavedNickname();
    el.autocomplete = 'off';
    el.spellcheck = false;
    el.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') this.submit();
    });
    this.time.delayedCall(100, () => el.focus());

    this.createButton(centerX, panelY + 205, 360, 50, '▶  ENTRAR', true, () => this.submit());
    this.createButton(centerX, panelY + 262, 360, 34, 'Jugar sin ranking', false, () => {
      this.scene.start('MenuScene');
    });
  }

  private createButton(x: number, y: number, w: number, h: number, label: string, primary: boolean, onClick: () => void) {
    const accent = themeService.getNumber('ui.panelBorder');
    const bg = this.add.graphics();
    const draw = (hover: boolean) => {
      bg.clear();
      if (primary) {
        bg.fillStyle(hover ? 0x0a4a1a : 0x06330f, 1);
        bg.fillRoundedRect(x - w / 2, y - h / 2, w, h, 12);
        bg.lineStyle(2, accent, hover ? 1 : 0.8);
        bg.strokeRoundedRect(x - w / 2, y - h / 2, w, h, 12);
      }
    };
    draw(false);

    const text = this.add.text(x, y, label, {
      fontFamily: FONT_FAMILY,
      fontSize: primary ? '22px' : '15px',
      color: primary ? themeService.getText('text.primary') : themeService.getText('text.secondary'),
      fontStyle: primary ? 'bold' : 'normal',
    }).setOrigin(0.5, 0.5);

    const hit = this.add.rectangle(x, y, w, h, 0x000000, 0);
    hit.setInteractive({ useHandCursor: true });
    hit.on('pointerover', () => {
      draw(true);
      text.setScale(1.03);
    });
    hit.on('pointerout', () => {
      draw(false);
      text.setScale(1);
    });
    hit.on('pointerdown', () => {
      audioService.playButtonClick();
      onClick();
    });
  }

  private submit() {
    if (this.submitting || !this.nickInput) return;
    const el = this.nickInput.node as HTMLInputElement;
    const result = authService.setNickname(el.value);
    if (!result.success) {
      this.showError(result.error || 'Apodo no válido');
      return;
    }
    this.submitting = true;
    this.nickInput.destroy();
    this.scene.start('MenuScene');
  }

  private showError(message: string) {
    const errorText = this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 230, message, {
      fontFamily: FONT_FAMILY,
      fontSize: '18px',
      color: themeService.getText('text.danger'),
    }).setOrigin(0.5, 0.5);

    this.tweens.add({
      targets: errorText,
      alpha: 0,
      delay: 3000,
      duration: 500,
      onComplete: () => errorText.destroy(),
    });
  }
}
