import Phaser from 'phaser';

import { GAME_AREA_WIDTH } from '../config/constants';
import { themeService } from './ThemeService';

const GREEN = 0x00ff41;
const LEATHER = 0x070707;
const HAIR = 0xff5331;
const HAIR_LIGHT = 0xff8a6a;
const SKIN_TIP = 0xe6d3c3;
const LEATHER_LIGHT = 0x1a1d1a;

/**
 * Hacker de cuero con gafas oscuras, estilo cyberpunk/Matrix.
 * Mantiene la misma API pública que tenía WizardRenderer.
 */
export class TrinityRenderer {
  private scene: Phaser.Scene;
  private container!: Phaser.GameObjects.Container;
  private leftArm!: Phaser.GameObjects.Graphics;
  private rightArm!: Phaser.GameObjects.Graphics;
  private glasses!: Phaser.GameObjects.Graphics;
  private glint!: Phaser.GameObjects.Rectangle;
  private screen!: Phaser.GameObjects.Graphics;
  private breathePhase = 0;
  private handL = 0;
  private handR = 0;
  private sparkG!: Phaser.GameObjects.Graphics;
  private sparks: { x: number; y: number; r: number; life: number; max: number }[] = [];
  private nextHand: 'L' | 'R' = 'L';
  private glassesTint = GREEN;
  private glassesTintAlpha = 0.28;
  private readonly baseScale = 1.6;
  // La mesa (hasta y=+163 local) conserva su borde inferior en y≈913.
  private readonly centerY = 913 - 163 * 1.6;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.create();
  }

  private create() {
    this.container = this.scene.add.container(GAME_AREA_WIDTH / 2, this.centerY);
    this.container.setDepth(-1);

    this.createScreen();
    this.createBackHair();
    this.createBody();
    this.createHead();
    this.createGlasses();
    this.createArms();
    this.createDesk();
    this.sparkG = this.add(this.scene.add.graphics());

    this.scene.events.on('update', this.onUpdate, this);
  }

  private add<T extends Phaser.GameObjects.GameObject>(obj: T): T {
    this.container.add(obj);
    return obj;
  }

  // Panel holográfico con código detrás del personaje.
  private createScreen() {
    this.screen = this.add(this.scene.add.graphics());
    const g = this.screen;
    g.fillStyle(0x001a07, 0.55);
    g.fillRoundedRect(-230, -190, 460, 250, 8);
    g.lineStyle(2, GREEN, 0.55);
    g.strokeRoundedRect(-230, -190, 460, 250, 8);

    g.fillStyle(GREEN, 0.28);
    const rnd = new Phaser.Math.RandomDataGenerator(['trinity']);
    for (let row = 0; row < 12; row++) {
      let x = -212 + rnd.between(0, 3) * 12;
      const y = -172 + row * 19;
      while (x < 200) {
        const w = rnd.between(14, 60);
        if (x + w > 214) break;
        g.fillRect(x, y, w, 5);
        x += w + rnd.between(8, 18);
      }
    }

    this.scene.tweens.add({
      targets: g,
      alpha: { from: 0.65, to: 1 },
      duration: 1800,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  private createBackHair() {
    const hair = this.add(this.scene.add.graphics());
    hair.fillStyle(HAIR, 1);
    hair.fillEllipse(0, -64, 88, 104);
    hair.beginPath();
    hair.moveTo(-44, -58);
    hair.lineTo(-52, 50);
    hair.lineTo(-24, 38);
    hair.lineTo(-26, -40);
    hair.closePath();
    hair.fillPath();
    hair.beginPath();
    hair.moveTo(44, -58);
    hair.lineTo(52, 50);
    hair.lineTo(24, 38);
    hair.lineTo(26, -40);
    hair.closePath();
    hair.fillPath();
  }

  private createBody() {
    const body = this.add(this.scene.add.graphics());

    // Torso de cuero
    body.fillStyle(LEATHER, 1);
    body.beginPath();
    body.moveTo(-74, 6);
    body.lineTo(74, 6);
    body.lineTo(92, 180);
    body.lineTo(-92, 180);
    body.closePath();
    body.fillPath();
    body.fillEllipse(0, 10, 156, 38);

    // Brillo del cuero
    body.fillStyle(LEATHER_LIGHT, 0.9);
    body.beginPath();
    body.moveTo(-60, 20);
    body.lineTo(-30, 20);
    body.lineTo(-40, 170);
    body.lineTo(-76, 170);
    body.closePath();
    body.fillPath();

    // Cremallera y solapas
    body.lineStyle(2, 0x3a3f3a, 1);
    body.lineBetween(0, 8, 0, 180);
    body.lineStyle(2, GREEN, 0.45);
    body.lineBetween(-72, 8, -90, 178);
    body.lineBetween(72, 8, 90, 178);
    body.lineBetween(-70, 4, -20, 6);
    body.lineBetween(70, 4, 20, 6);

    // Correas cruzadas
    body.lineStyle(4, 0x151515, 1);
    body.lineBetween(-60, 30, 40, 150);
    body.lineBetween(60, 30, -40, 150);
    body.lineStyle(1, GREEN, 0.3);
    body.lineBetween(-60, 28, 40, 148);
    body.lineBetween(60, 28, -40, 148);

    // Cuello alto
    body.fillStyle(0x0b0b0b, 1);
    body.beginPath();
    body.moveTo(-30, 14);
    body.lineTo(-16, -24);
    body.lineTo(-6, -22);
    body.lineTo(-8, 16);
    body.closePath();
    body.fillPath();
    body.beginPath();
    body.moveTo(30, 14);
    body.lineTo(16, -24);
    body.lineTo(6, -22);
    body.lineTo(8, 16);
    body.closePath();
    body.fillPath();
    body.lineStyle(1.5, GREEN, 0.55);
    body.lineBetween(-16, -24, -30, 14);
    body.lineBetween(16, -24, 30, 14);
  }

  private createHead() {
    const skin = themeService.getNumber('character.skin');
    const head = this.add(this.scene.add.graphics());

    // Cuello
    head.fillStyle(skin, 1);
    head.fillRect(-10, -26, 20, 30);
    head.fillStyle(0x000000, 0.25);
    head.fillRect(-10, -26, 20, 10);

    // Cara
    head.fillStyle(skin, 1);
    head.fillEllipse(0, -58, 58, 74);
    head.fillStyle(0xffffff, 0.08);
    head.fillEllipse(-8, -66, 22, 38);

    // Pómulos, nariz y labios
    head.fillStyle(0x000000, 0.1);
    head.fillEllipse(-19, -46, 12, 18);
    head.fillEllipse(19, -46, 12, 18);
    head.lineStyle(1.5, 0x000000, 0.25);
    head.lineBetween(0, -54, -2, -42);
    head.lineBetween(-2, -42, 2, -41);
    head.fillStyle(0x3a0d18, 1);
    head.fillRoundedRect(-8, -32, 16, 5, 2);
    head.fillStyle(0xffffff, 0.2);
    head.fillRect(-3, -31, 6, 1);

    // Flequillo liso y pelo recogido a los lados
    head.fillStyle(HAIR, 1);
    head.beginPath();
    head.moveTo(-31, -66);
    head.lineTo(-28, -92);
    head.lineTo(0, -100);
    head.lineTo(28, -92);
    head.lineTo(31, -66);
    head.lineTo(24, -80);
    head.lineTo(6, -88);
    head.lineTo(-14, -84);
    head.closePath();
    head.fillPath();
    head.fillStyle(HAIR, 1);
    head.fillRect(-32, -70, 5, 38);
    head.fillRect(27, -70, 5, 38);
    head.lineStyle(2, HAIR_LIGHT, 0.45);
    head.lineBetween(-20, -92, 14, -94);
  }

  private createGlasses() {
    this.glasses = this.add(this.scene.add.graphics());
    this.drawGlasses();

    // Destello que recorre las gafas.
    this.glint = this.add(this.scene.add.rectangle(-26, -57, 4, 11, 0xffffff, 0.7));
    this.glint.setAngle(18);
    this.scene.tweens.add({
      targets: this.glint,
      x: { from: -26, to: 26 },
      alpha: { from: 0, to: 0.7 },
      duration: 900,
      hold: 2500,
      repeat: -1,
      repeatDelay: 2200,
      ease: 'Sine.easeInOut',
    });
  }

  private drawGlasses() {
    const g = this.glasses;
    g.clear();

    // Lentes negras estrechas, estilo wraparound
    g.fillStyle(0x020202, 1);
    g.fillRoundedRect(-27, -62, 24, 11, 4);
    g.fillRoundedRect(3, -62, 24, 11, 4);
    g.fillRect(-4, -60, 8, 3);

    // Tinte (verde normal, rojo al fallar)
    g.fillStyle(this.glassesTint, this.glassesTintAlpha);
    g.fillRoundedRect(-26, -61, 22, 9, 3);
    g.fillRoundedRect(4, -61, 22, 9, 3);

    // Reflejo
    g.lineStyle(1.5, 0xffffff, 0.45);
    g.lineBetween(-22, -59, -12, -59);
    g.lineBetween(8, -59, 18, -59);

    // Montura y patillas
    g.lineStyle(2, 0x000000, 1);
    g.strokeRoundedRect(-27, -62, 24, 11, 4);
    g.strokeRoundedRect(3, -62, 24, 11, 4);
    g.lineBetween(-27, -60, -33, -62);
    g.lineBetween(27, -60, 33, -62);
  }

  private setGlassesTint(color: number, alpha: number) {
    this.glassesTint = color;
    this.glassesTintAlpha = alpha;
    this.drawGlasses();
  }

  private createArms() {
    this.leftArm = this.add(this.scene.add.graphics());
    this.rightArm = this.add(this.scene.add.graphics());
    this.drawArms();
  }

  private drawArm(g: Phaser.GameObjects.Graphics, side: 1 | -1, handY: number) {
    g.clear();

    // Manga de cuero
    g.fillStyle(LEATHER, 1);
    g.beginPath();
    g.moveTo(side * 70, 10);
    g.lineTo(side * 98, 60);
    g.lineTo(side * 62, handY + 6);
    g.lineTo(side * 38, handY + 6);
    g.lineTo(side * 52, 30);
    g.closePath();
    g.fillPath();
    g.lineStyle(1.5, GREEN, 0.5);
    g.lineBetween(side * 70, 12, side * 98, 60);
    g.lineBetween(side * 98, 60, side * 62, handY + 6);
    g.fillStyle(LEATHER_LIGHT, 0.9);
    g.fillRect(side > 0 ? 40 : -64, handY - 4, 24, 5);

    // Guante sin dedos
    g.fillStyle(0x0d0d0d, 1);
    g.fillRoundedRect(side * 50 - 22, handY, 44, 22, 8);
    g.lineStyle(1.5, GREEN, 0.5);
    g.strokeRoundedRect(side * 50 - 22, handY, 44, 22, 8);
    g.lineStyle(1.5, 0x2a2a2a, 1);
    for (let i = -1; i <= 1; i++) {
      g.lineBetween(side * 50 + i * 10, handY + 8, side * 50 + i * 10, handY + 22);
    }
    g.fillStyle(SKIN_TIP, 1);
    for (let i = -1.5; i <= 1.5; i++) {
      g.fillRoundedRect(side * 50 + i * 10 - 4, handY + 18, 8, 8, 3);
    }
  }

  private drawArms() {
    this.drawArm(this.leftArm, -1, 92 + this.handL);
    this.drawArm(this.rightArm, 1, 92 + this.handR);
  }

  // Levanta una mano (offset negativo = arriba, siempre visible sobre el escritorio) y la hace destellar.
  private tapHand(side: 'L' | 'R', lift: number) {
    if (side === 'L') {
      this.handL = -lift;
    } else {
      this.handR = -lift;
    }
  }

  private createDesk() {
    const desk = this.add(this.scene.add.graphics());

    desk.fillStyle(0x080b08, 1);
    desk.fillRoundedRect(-210, 115, 420, 48, 6);
    desk.fillStyle(0x101510, 1);
    desk.fillRect(-208, 115, 416, 9);
    desk.lineStyle(3, GREEN, 0.85);
    desk.lineBetween(-208, 115, 208, 115);
    desk.lineStyle(1, GREEN, 0.25);
    desk.lineBetween(-208, 152, 208, 152);

    // Luces del frontal
    for (let i = 0; i < 9; i++) {
      desk.fillStyle(GREEN, i % 3 === 0 ? 0.9 : 0.35);
      desk.fillRect(-170 + i * 42, 132, 18, 3);
    }

    // Teclado
    desk.fillStyle(0x050805, 1);
    desk.fillRoundedRect(-95, 103, 190, 14, 3);
    desk.lineStyle(1, GREEN, 0.7);
    desk.strokeRoundedRect(-95, 103, 190, 14, 3);
    desk.fillStyle(GREEN, 0.5);
    for (let i = 0; i < 17; i++) {
      desk.fillRect(-88 + i * 10.5, 106, 7, 3);
      desk.fillRect(-84 + i * 10.5, 111, 7, 3);
    }

    // Resplandor sobre la mesa
    const glow = this.add(this.scene.add.ellipse(0, 112, 380, 26, GREEN, 0.12));
    this.scene.tweens.add({
      targets: glow,
      alpha: { from: 0.5, to: 1 },
      duration: 1400,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  private onUpdate(_time: number, delta: number) {
    this.breathePhase += delta * 0.002;

    const breathe = Math.sin(this.breathePhase) * 0.012;
    this.container.setScale(this.baseScale * (1 + breathe), this.baseScale * (1 - breathe * 0.5));
    this.container.setPosition(
      GAME_AREA_WIDTH / 2 + Math.sin(this.breathePhase * 0.5) * 2,
      this.centerY
    );

    this.drawSparks(delta);

    if (this.handL !== 0 || this.handR !== 0) {
      this.handL *= 0.85;
      this.handR *= 0.85;
      if (Math.abs(this.handL) < 0.5) this.handL = 0;
      if (Math.abs(this.handR) < 0.5) this.handR = 0;
      this.drawArms();
    }
  }

  private spawnSparks(side: 'L' | 'R', n: number) {
    const dir = side === 'L' ? -1 : 1;
    for (let i = 0; i < n; i++) {
      const max = Phaser.Math.Between(170, 300);
      this.sparks.push({
        x: dir * 50 + Phaser.Math.Between(-24, 24),
        y: Phaser.Math.Between(92, 114),
        r: Phaser.Math.FloatBetween(1.6, 3.8),
        life: max,
        max,
      });
    }
  }

  private drawSparks(delta: number) {
    const g = this.sparkG;
    g.clear();
    this.sparks = this.sparks.filter(sp => (sp.life -= delta) > 0);
    for (const sp of this.sparks) {
      const a = sp.life / sp.max;
      g.fillStyle(0xffffff, a * 0.25);
      g.fillCircle(sp.x, sp.y, sp.r * 2.4);
      g.fillStyle(0xffffff, a);
      g.fillCircle(sp.x, sp.y, sp.r);
      g.lineStyle(1, 0xffffff, a * 0.9);
      g.lineBetween(sp.x - sp.r * 2.6, sp.y, sp.x + sp.r * 2.6, sp.y);
      g.lineBetween(sp.x, sp.y - sp.r * 2.6, sp.x, sp.y + sp.r * 2.6);
    }
  }

  onTyping() {
    this.spawnSparks(this.nextHand, Phaser.Math.Between(2, 4));
    if (Math.random() < 0.4) this.spawnSparks(this.nextHand === 'L' ? 'R' : 'L', 1);
    this.tapHand(this.nextHand, 9);
    this.nextHand = this.nextHand === 'L' ? 'R' : 'L';
    this.drawArms();
    this.setGlassesTint(0xffffff, 0.4);
    this.scene.time.delayedCall(60, () => this.setGlassesTint(GREEN, 0.28));
  }

  onWordSuccess() {
    this.scene.tweens.add({
      targets: this.container,
      scaleX: { from: this.baseScale, to: this.baseScale * 1.08 },
      scaleY: { from: this.baseScale, to: this.baseScale * 0.96 },
      duration: 100,
      yoyo: true,
      repeat: 1,
    });

    this.setGlassesTint(0xb6ffc8, 0.75);
    this.scene.time.delayedCall(180, () => this.setGlassesTint(GREEN, 0.28));

    this.spawnSparks('L', 5);
    this.spawnSparks('R', 5);
    this.tapHand('L', 14);
    this.tapHand('R', 14);
    this.drawArms();
  }

  onWordFail() {
    this.scene.tweens.add({
      targets: this.container,
      x: GAME_AREA_WIDTH / 2 - 15,
      duration: 50,
      yoyo: true,
      repeat: 3,
    });

    const danger = themeService.getNumber('character.eyesDanger');
    this.setGlassesTint(danger, 0.85);
    this.scene.time.delayedCall(300, () => this.setGlassesTint(GREEN, 0.28));
  }

  destroy() {
    this.scene.events.off('update', this.onUpdate, this);
    this.container?.destroy();
  }
}
