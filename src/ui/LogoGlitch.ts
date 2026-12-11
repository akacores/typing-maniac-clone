import Phaser from 'phaser';

export interface LogoGlitch {
  destroy(): void;
}

/**
 * Efecto glitch para un logo: cada 1,2-2,8 s da una ráfaga corta con saltos laterales,
 * parpadeo, dos copias de color desplazadas (verde y blanca, mezcla aditiva) y una franja
 * horizontal movida. En reposo el logo queda intacto. Convive con tweens de escala del logo.
 */
export function attachLogoGlitch(
  scene: Phaser.Scene,
  logo: Phaser.GameObjects.Image,
  opts: { container?: Phaser.GameObjects.Container; alpha?: number } = {}
): LogoGlitch {
  const { container } = opts;
  const baseX = logo.x;
  const R = Phaser.Math.Between;

  const makeCopy = (tint?: number) => {
    const copy = scene.add.image(logo.x, logo.y, logo.texture.key);
    copy.setScale(logo.scaleX, logo.scaleY).setAlpha(0);
    if (tint !== undefined) copy.setTint(tint).setBlendMode(Phaser.BlendModes.ADD);
    return copy;
  };
  const green = makeCopy(0x00ff41);
  const white = makeCopy(0xffffff);
  const band = makeCopy();

  // Copias de color detrás del logo y la franja delante.
  if (container) {
    const idx = container.getIndex(logo);
    container.addAt([green, white], idx);
    container.add(band);
  } else {
    green.setDepth(logo.depth - 0.02);
    white.setDepth(logo.depth - 0.01);
    band.setDepth(logo.depth + 0.01);
  }
  const copies = [green, white, band];

  let timer: Phaser.Time.TimerEvent | undefined;
  let dead = false;

  const schedule = () => {
    if (dead) return;
    timer = scene.time.delayedCall(R(1200, 2800), () => {
      const steps = R(4, 6);
      const alpha = opts.alpha ?? logo.alpha;
      let i = 0;
      const step = () => {
        if (dead || !logo.active) return;
        if (i++ >= steps) {
          logo.setX(baseX).setAlpha(alpha);
          for (const c of copies) c.setAlpha(0).setX(baseX);
          band.setCrop();
          schedule();
          return;
        }
        for (const c of copies) c.setScale(logo.scaleX, logo.scaleY);
        logo.setX(baseX + R(-12, 12)).setAlpha(Math.random() < 0.5 ? alpha * 0.5 : alpha);
        green.setX(baseX + R(-16, -8)).setAlpha(0.35 * Math.max(alpha, 0.6));
        white.setX(baseX + R(8, 16)).setAlpha(0.25 * Math.max(alpha, 0.6));
        const h = band.height;
        const bh = h * Phaser.Math.FloatBetween(0.1, 0.25);
        band.setCrop(0, R(0, Math.floor(h - bh)), band.width, bh);
        band.setX(baseX + R(20, 40) * (Math.random() < 0.5 ? -1 : 1)).setAlpha(Math.min(0.55, 0.4 * (alpha / 0.6)));
        timer = scene.time.delayedCall(60, step);
      };
      step();
    });
  };
  schedule();

  return {
    destroy() {
      dead = true;
      timer?.remove();
      for (const c of copies) c.destroy();
    },
  };
}
