import Phaser from 'phaser';

import { FONT_FAMILY, GAME_HEIGHT, GAME_WIDTH } from '../config/constants';
import { audioService } from '../services/AudioService';
import { authService } from '../services/AuthService';
import { BackgroundRenderer } from '../services/BackgroundRenderer';
import { themeService } from '../services/ThemeService';
import { attachLogoGlitch } from '../ui/LogoGlitch';

/**
 * Pantalla de apodo: el ranking no usa cuentas, solo un nombre que se
 * elige una vez y se guarda en el navegador.
 */
export class AuthScene extends Phaser.Scene {
  private submitting = false;
  private nickValue = '';
  private nickText?: Phaser.GameObjects.Text;
  private cursorOn = true;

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

    const logo = this.add.image(centerX, centerY - 150, 'logo');
    logo.setDisplaySize(1400, 330);
    const logoGlitch = attachLogoGlitch(this, logo, { alpha: 1 });
    this.events.once('shutdown', () => logoGlitch.destroy());

    // Campo de texto dibujado en el propio juego (escala siempre con el lienzo).
    const fieldW = 420;
    const fieldH = 56;
    const fieldY = centerY + 100;
    const box = this.add.graphics();
    box.fillStyle(themeService.getNumber('bg.panel'), 1);
    box.fillRoundedRect(centerX - fieldW / 2, fieldY - fieldH / 2, fieldW, fieldH, 12);
    box.lineStyle(2, accent, 1);
    box.strokeRoundedRect(centerX - fieldW / 2, fieldY - fieldH / 2, fieldW, fieldH, 12);

    this.nickValue = authService.getSavedNickname();
    this.nickText = this.add.text(centerX, fieldY, '', {
      fontFamily: FONT_FAMILY,
      fontSize: '26px',
      color: themeService.getText('text.primary'),
      fontStyle: 'bold',
    }).setOrigin(0.5, 0.5);
    this.renderNick();

    this.time.addEvent({
      delay: 500,
      loop: true,
      callback: () => {
        this.cursorOn = !this.cursorOn;
        this.renderNick();
      },
    });

    this.input.keyboard!.on('keydown', (event: KeyboardEvent) => {
      if (this.submitting) return;
      if (event.key === 'Enter') {
        this.submit();
      } else if (event.key === 'Backspace') {
        this.nickValue = this.nickValue.slice(0, -1);
      } else if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && this.nickValue.length < 16) {
        this.nickValue += event.key;
      } else {
        return;
      }
      this.cursorOn = true;
      this.renderNick();
    });

    this.createButton(centerX, fieldY + 80, 420, 56, '▶  ENTRAR', true, () => this.submit());
  }

  private renderNick() {
    if (!this.nickText) return;
    if (this.nickValue.length === 0) {
      this.nickText.setText('nickname');
      this.nickText.setColor(themeService.getText('text.muted'));
    } else {
      this.nickText.setText(this.nickValue + (this.cursorOn ? '_' : ' '));
      this.nickText.setColor(themeService.getText('text.primary'));
    }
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
    if (this.submitting) return;
    const result = authService.setNickname(this.nickValue);
    if (!result.success) {
      this.showError(result.error || 'Apodo no válido');
      return;
    }
    this.submitting = true;
    this.scene.start('MenuScene');
  }

  private showError(message: string) {
    const errorText = this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 240, message, {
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
