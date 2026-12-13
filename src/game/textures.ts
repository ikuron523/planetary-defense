import Phaser from 'phaser';
import { EARTH_RADIUS, METEOR_SPECS, MeteorSize } from './config';

/**
 * Generates simple geometric placeholder textures into Phaser's TextureManager.
 * Later, you can replace any of these by loading image assets in preload()
 * with the same keys: 'earth', 'ship', 'meteor-1' .. 'meteor-5'.
 */
export function createPlaceholderTextures(scene: Phaser.Scene): void {
  if (!scene.textures.exists('earth')) {
    const size = EARTH_RADIUS * 2 + 24;
    const cx = size / 2;
    const cy = size / 2;
    const g = scene.add.graphics();

    // Soft atmosphere halo
    g.fillStyle(0x3898ff, 0.16);
    g.fillCircle(cx, cy, EARTH_RADIUS + 10);
    g.fillStyle(0x3898ff, 0.28);
    g.fillCircle(cx, cy, EARTH_RADIUS + 4);

    // Ocean base
    g.fillStyle(0x1f6fd6, 1);
    g.fillCircle(cx, cy, EARTH_RADIUS);

    // Simple placeholder continents
    g.fillStyle(0x38a169, 0.9);
    g.fillCircle(cx - 14, cy - 10, 14);
    g.fillCircle(cx + 15, cy + 8, 12);
    g.fillCircle(cx + 6, cy - 20, 8);

    // Subtle highlight rim
    g.lineStyle(2, 0x8cc8ff, 0.85);
    g.strokeCircle(cx, cy, EARTH_RADIUS);

    g.generateTexture('earth', size, size);
    g.destroy();
  }

  if (!scene.textures.exists('ship')) {
    const size = 44;
    const cx = size / 2;
    const cy = size / 2;
    const g = scene.add.graphics();

    // Right-pointing triangle (angle = 0 points right in Phaser)
    g.fillStyle(0x4fd1ff, 1);
    g.lineStyle(2, 0xd9f7ff, 1);
    g.beginPath();
    g.moveTo(cx + 16, cy);
    g.lineTo(cx - 12, cy - 11);
    g.lineTo(cx - 7, cy);
    g.lineTo(cx - 12, cy + 11);
    g.closePath();
    g.fillPath();
    g.strokePath();

    // Cockpit dot
    g.fillStyle(0xffffff, 0.9);
    g.fillCircle(cx + 2, cy, 3);

    g.generateTexture('ship', size, size);
    g.destroy();
  }

  const sizes: MeteorSize[] = [1, 2, 3, 4, 5];
  for (const s of sizes) {
    const key = `meteor-${s}`;
    if (scene.textures.exists(key)) continue;

    const spec = METEOR_SPECS[s];
    const pad = 8;
    const dim = (spec.radius + pad) * 2;
    const cx = dim / 2;
    const cy = dim / 2;
    const g = scene.add.graphics();

    // Irregular polygon around circle so rotation is visible
    const vertices = 7 + s * 2;
    g.fillStyle(spec.color, 1);
    g.lineStyle(2, spec.strokeColor, 0.95);
    g.beginPath();
    for (let i = 0; i < vertices; i++) {
      const a = (i / vertices) * Math.PI * 2;
      const jitter = 0.86 + ((i * 37 + s * 13) % 10) * 0.024;
      const r = spec.radius * jitter;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.closePath();
    g.fillPath();
    g.strokePath();

    // Simple crater detail for larger meteors
    if (s >= 2) {
      g.fillStyle(0x000000, 0.22);
      g.fillCircle(cx - spec.radius * 0.25, cy - spec.radius * 0.18, spec.radius * 0.22);
    }
    if (s >= 3) {
      g.fillStyle(0x000000, 0.18);
      g.fillCircle(cx + spec.radius * 0.28, cy + spec.radius * 0.22, spec.radius * 0.16);
    }

    g.generateTexture(key, dim, dim);
    g.destroy();
  }
}
