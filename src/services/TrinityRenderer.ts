import Phaser from 'phaser';

import { GAME_AREA_WIDTH } from '../config/constants';
import { themeService } from './ThemeService';

const GREEN = 0x00ff41;
const LEATHER = 0x070707;
const FIGURE_PIVOT_Y = 100;
const GLASS_REFLECT = 0x1f7a3a;
const GLASS_TYPE = 0x0f5c28;
const GLASS_SUCCESS = 0x167a34;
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
  // Solo la chica: se mueve en los gestos; la pantalla y la mesa quedan fijas en `container`.
  private figure!: Phaser.GameObjects.Container;
  private leftArm!: Phaser.GameObjects.Graphics;
  private rightArm!: Phaser.GameObjects.Graphics;
  private glasses!: Phaser.GameObjects.Graphics;
  private glint!: Phaser.GameObjects.Rectangle;
  private screen!: Phaser.GameObjects.Graphics;
  private breathePhase = 0;
  private handL = 0;
  private handR = 0;
  private nextHand: 'L' | 'R' = 'L';
  private glassesTint = 0x000000;
  private glassesTintAlpha = 0;
  private mouth!: Phaser.GameObjects.Graphics;
  private eyes!: Phaser.GameObjects.Graphics;
  private brows!: Phaser.GameObjects.Graphics;
  private gestureBusy = false;
  private smirkTimer?: Phaser.Time.TimerEvent;
  private glintTween?: Phaser.Tweens.Tween;
  // Desplazamientos de gesto que se suman a la respiración en onUpdate.
  private pose = { dx: 0, dy: 0, tilt: 0 };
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
    this.container.setScale(this.baseScale);

    this.createScreen();
    // Pivote a la altura de la mesa para que el ladeo salga de la cintura.
    this.figure = this.scene.add.container(0, FIGURE_PIVOT_Y);
    this.container.add(this.figure);
    this.createBackHair();
    this.createBody();
    this.createHead();
    this.createEyes();
    this.createGlasses();
    this.createBrows();
    this.mouth = this.addFig(this.scene.add.graphics());
    this.drawMouth('normal');
    this.createArms();
    this.createDesk();

    this.scene.events.on('update', this.onUpdate, this);
  }

  private add<T extends Phaser.GameObjects.GameObject>(obj: T): T {
    this.container.add(obj);
    return obj;
  }

  private addFig<T extends Phaser.GameObjects.GameObject & { y: number }>(obj: T): T {
    this.figure.add(obj);
    obj.y -= FIGURE_PIVOT_Y;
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
    const hair = this.addFig(this.scene.add.graphics());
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
    const body = this.addFig(this.scene.add.graphics());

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
    const head = this.addFig(this.scene.add.graphics());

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

    // Nariz
    head.lineStyle(1.5, 0x000000, 0.25);
    head.lineBetween(0, -54, -2, -42);
    head.lineBetween(-2, -42, 2, -41);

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

  // Ojos entrecerrados que solo asoman cuando baja las gafas.
  private createEyes() {
    const g = (this.eyes = this.addFig(this.scene.add.graphics()));
    for (const d of [-1, 1]) {
      g.fillStyle(0xf2ece4, 1);
      g.fillEllipse(d * 15, -61, 13, 6);
      g.fillStyle(0x1f5a32, 1);
      g.fillCircle(d * 15 + 1, -60.5, 2.4);
      g.fillStyle(0x000000, 1);
      g.fillCircle(d * 15 + 1, -60.5, 1.1);
      // Párpado caído: mirada de "¿qué pasa?"
      g.fillStyle(themeService.getNumber('character.skin'), 1);
      g.fillRect(d * 15 - 7, -65, 14, 3.4);
      g.lineStyle(1.5, 0x2a1a14, 1);
      g.lineBetween(d * 15 - 7, -61.6, d * 15 + 7, -61.6);
    }
    g.setAlpha(0);
  }

  // Cejas: la derecha levantada y arqueada, la izquierda recta (cara de suficiencia).
  private createBrows() {
    const g = (this.brows = this.addFig(this.scene.add.graphics()));
    g.lineStyle(2.6, 0x8a2a16, 1);
    g.lineBetween(-24, -66, -7, -65);
    g.beginPath();
    g.moveTo(6, -68);
    g.lineTo(14, -73);
    g.lineTo(24, -70);
    g.strokePath();
    g.setAlpha(0);
  }

  private createGlasses() {
    this.glasses = this.addFig(this.scene.add.graphics());
    this.drawGlasses();

    // Destello que recorre las gafas.
    this.glint = this.addFig(this.scene.add.rectangle(-26, -57, 4, 11, 0x2a8f48, 0.7));
    this.glint.setAngle(18);
    this.glintTween = this.scene.tweens.add({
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

    // Reflejo (verde oscuro)
    g.lineStyle(1.5, GLASS_REFLECT, 0.7);
    g.lineBetween(-22, -59, -12, -59);
    g.lineBetween(8, -59, 18, -59);

    // Montura y patillas
    g.lineStyle(2, 0x000000, 1);
    g.strokeRoundedRect(-27, -62, 24, 11, 4);
    g.strokeRoundedRect(3, -62, 24, 11, 4);
    g.lineBetween(-27, -60, -33, -62);
    g.lineBetween(27, -60, 33, -62);
  }

  private drawMouth(mode: 'normal' | 'smug') {
    const g = this.mouth;
    g.clear();
    if (mode === 'smug') {
      // Labios apretados y ladeados: suficiencia, sin sonreír.
      g.lineStyle(3.2, 0x3a0d18, 1);
      g.lineBetween(-7, -29.4, 7, -31.6);
      return;
    }
    g.fillStyle(0x3a0d18, 1);
    g.fillRoundedRect(-8, -32, 16, 5, 2);
    g.fillStyle(0xffffff, 0.2);
    g.fillRect(-3, -31, 6, 1);
  }

  private setGlassesTint(color: number, alpha: number) {
    this.glassesTint = color;
    this.glassesTintAlpha = alpha;
    this.drawGlasses();
  }

  private createArms() {
    this.leftArm = this.addFig(this.scene.add.graphics());
    this.rightArm = this.addFig(this.scene.add.graphics());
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

    // Respiración: leve sube-baja de la figura, sin deformarla. Pantalla y mesa no se mueven.
    const breathe = Math.sin(this.breathePhase) * 1.5;
    this.figure.setPosition(this.pose.dx, FIGURE_PIVOT_Y + breathe + this.pose.dy);
    this.figure.setAngle(this.pose.tilt);

    if (this.handL !== 0 || this.handR !== 0) {
      this.handL *= 0.85;
      this.handR *= 0.85;
      if (Math.abs(this.handL) < 0.5) this.handL = 0;
      if (Math.abs(this.handR) < 0.5) this.handR = 0;
      this.drawArms();
    }
  }

  onTyping() {
    this.tapHand(this.nextHand, Phaser.Math.Between(14, 18));
    this.nextHand = this.nextHand === 'L' ? 'R' : 'L';
    this.drawArms();
    this.setGlassesTint(GLASS_TYPE, 0.6);
    this.scene.time.delayedCall(60, () => this.setGlassesTint(0x000000, 0));
  }

  onWordSuccess() {
    // Asentimiento corto (sin estirar la figura).
    this.scene.tweens.add({ targets: this.pose, dy: { from: 0, to: 3 }, duration: 90, yoyo: true, ease: 'Sine.easeOut' });

    this.setGlassesTint(GLASS_SUCCESS, 0.7);
    this.scene.time.delayedCall(180, () => this.setGlassesTint(0x000000, 0));

    this.tapHand('L', 18);
    this.tapHand('R', 18);
    this.drawArms();
  }

  onWordFail() {
    this.scene.tweens.add({
      targets: this.pose,
      dx: { from: 0, to: -15 },
      duration: 50,
      yoyo: true,
      repeat: 3,
    });

    const danger = themeService.getNumber('character.eyesDanger');
    this.setGlassesTint(danger, 0.85);
    this.scene.time.delayedCall(300, () => this.setGlassesTint(0x000000, 0));
  }

  // Gesto de chulería al ir ganando: saltito, ladeo, puños arriba, sonrisa de medio lado y brillo en las gafas.
  // Gesto de chula al ir ganando: puños arriba + mirada por encima de las gafas o barbilla arriba.
  onStreak() {
    this.tapHand('L', 30);
    this.tapHand('R', 30);
    this.drawArms();
    this.scene.time.delayedCall(260, () => {
      this.tapHand('L', 24);
      this.tapHand('R', 24);
      this.drawArms();
    });
    this.glintTween?.restart();
    if (this.gestureBusy) return;
    this.gestureBusy = true;

    const HOLD = 1100;
    const show = (alpha: number, dur: number) =>
      this.scene.tweens.add({ targets: this.brows, alpha, duration: dur });

    if (Math.random() < 0.5) {
      // Baja las gafas y mira por encima.
      const gy = this.glasses.y;
      const ly = this.glint.y;
      this.scene.tweens.add({ targets: this.glasses, y: gy + 8, duration: 160, yoyo: true, hold: HOLD, ease: 'Sine.easeOut' });
      this.scene.tweens.add({ targets: this.glint, y: ly + 8, duration: 160, yoyo: true, hold: HOLD, ease: 'Sine.easeOut' });
      this.scene.tweens.add({ targets: this.eyes, alpha: 1, duration: 120, delay: 60, yoyo: true, hold: HOLD - 40 });
    } else {
      // Barbilla arriba con boca apretada.
      this.scene.tweens.add({ targets: this.pose, dy: -4, tilt: 2.5, duration: 200, yoyo: true, hold: HOLD, ease: 'Sine.easeOut' });
      this.drawMouth('smug');
    }
    show(1, 140);
    this.smirkTimer?.remove();
    this.smirkTimer = this.scene.time.delayedCall(HOLD + 160, () => {
      show(0, 160);
      this.drawMouth('normal');
      this.gestureBusy = false;
    });
  }

  destroy() {
    this.scene.events.off('update', this.onUpdate, this);
    this.container?.destroy();
  }
}
