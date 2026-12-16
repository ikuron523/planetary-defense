import Phaser from 'phaser';
import {
  CENTER_X,
  CENTER_Y,
  EARTH_RADIUS,
  GAME_SIZE,
  PLAYFIELD_RADIUS,
  SHIP_DISPLAY_SIZE,
  SHIP_ORBIT_RADIUS,
} from './config';
import { EarthGlobe } from './EarthGlobe';
import { createPlaceholderTextures } from './textures';

export class TitleScene extends Phaser.Scene {
  private earthGlobe!: EarthGlobe;
  private shipSprite!: Phaser.GameObjects.Image;
  private orbitAngle = -Math.PI / 2;

  constructor() {
    super('TitleScene');
  }

  preload(): void {
    if (!this.textures.exists('earth-map')) {
      this.load.image('earth-map', 'assets/earth-map.png');
    }
    if (!this.textures.exists('ship')) {
      this.load.image('ship', 'assets/ship.png');
    }
    for (let s = 1; s <= 5; s++) {
      const key = `meteor-${s}`;
      if (!this.textures.exists(key)) {
        this.load.image(key, `assets/${key}.png`);
      }
    }
  }

  create(): void {
    createPlaceholderTextures(this);

    // Background stars & orbit decoration
    const bg = this.add.graphics();
    bg.fillStyle(0x070b18, 1);
    bg.fillRect(0, 0, GAME_SIZE, GAME_SIZE);

    for (let i = 0; i < 120; i++) {
      const sx = (i * 197 + 53) % GAME_SIZE;
      const sy = (i * 313 + 97) % GAME_SIZE;
      const alpha = 0.2 + ((i * 29) % 10) * 0.06;
      const r = i % 7 === 0 ? 1.8 : 1.0;
      bg.fillStyle(0xcce0ff, alpha);
      bg.fillCircle(sx, sy, r);
    }

    bg.lineStyle(1, 0x1e335c, 0.5);
    bg.strokeCircle(CENTER_X, CENTER_Y, PLAYFIELD_RADIUS - 4);
    bg.lineStyle(1.5, 0x3b82f6, 0.3);
    bg.strokeCircle(CENTER_X, CENTER_Y, SHIP_ORBIT_RADIUS);

    // Decorative rotating Earth & orbiting ship
    this.earthGlobe = new EarthGlobe(this, CENTER_X, CENTER_Y, EARTH_RADIUS, 2);
    this.shipSprite = this.add
      .image(CENTER_X, CENTER_Y - SHIP_ORBIT_RADIUS, 'ship')
      .setDisplaySize(SHIP_DISPLAY_SIZE, SHIP_DISPLAY_SIZE)
      .setDepth(3)
      .setAlpha(0.95);

    // Title header
    this.add
      .text(CENTER_X, 175, 'PLANETARY DEFENSE', {
        fontFamily: 'monospace',
        fontSize: '54px',
        fontStyle: 'bold',
        color: '#e6edf7',
        stroke: '#1d4ed8',
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setDepth(10);

    this.add
      .text(CENTER_X, 232, 'Deflect incoming meteors and defend Earth', {
        fontFamily: 'sans-serif',
        fontSize: '18px',
        color: '#93c5fd',
      })
      .setOrigin(0.5)
      .setDepth(10);

    // Game Start button
    const btnY = CENTER_Y + 210;
    const btnBg = this.add
      .rectangle(CENTER_X, btnY, 270, 62, 0x1d4ed8, 0.92)
      .setStrokeStyle(2, 0x66f0ff, 1)
      .setInteractive({ useHandCursor: true })
      .setDepth(10);

    const btnText = this.add
      .text(CENTER_X, btnY, 'GAME START', {
        fontFamily: 'monospace',
        fontSize: '26px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5)
      .setDepth(11);

    const startGame = () => {
      this.scene.start('GameScene');
    };

    btnBg.on('pointerover', () => {
      btnBg.setFillStyle(0x2563eb, 1);
      btnBg.setScale(1.04);
      btnText.setScale(1.04);
    });
    btnBg.on('pointerout', () => {
      btnBg.setFillStyle(0x1d4ed8, 0.92);
      btnBg.setScale(1);
      btnText.setScale(1);
    });
    btnBg.on('pointerdown', startGame);

    // Keyboard shortcuts to start (delayed slightly so key presses from Game Over do not bleed through)
    this.time.delayedCall(250, () => {
      const kb = this.input.keyboard!;
      kb.once('keydown-ENTER', startGame);
      kb.once('keydown-SPACE', startGame);
    });

    // Controls & brief rules
    this.add
      .text(
        CENTER_X,
        GAME_SIZE - 122,
        [
          'CONTROLS',
          '[←/→ or A/D] Orbit    [Hold Space] Charge & Fire Knock Shot    [Enter] Earth Pulse',
          'TIP: Slam same-size meteors at high speed to ANNIHILATE! Full charge stops giant meteors.',
        ].join('\n'),
        {
          fontFamily: 'sans-serif',
          fontSize: '14px',
          color: '#9bb4d9',
          align: 'center',
          lineSpacing: 8,
        }
      )
      .setOrigin(0.5)
      .setDepth(10);

    // Subtle NASA credit
    this.add
      .text(CENTER_X, GAME_SIZE - 26, 'Earth texture: NASA Visible Earth (Blue Marble)', {
        fontFamily: 'sans-serif',
        fontSize: '11px',
        color: '#4e6385',
      })
      .setOrigin(0.5)
      .setDepth(10);
  }

  update(_time: number, deltaMs: number): void {
    const dt = Math.min(deltaMs / 1000, 0.05);
    this.earthGlobe.update(dt);
    this.orbitAngle += 0.65 * dt;
    const sx = CENTER_X + Math.cos(this.orbitAngle) * SHIP_ORBIT_RADIUS;
    const sy = CENTER_Y + Math.sin(this.orbitAngle) * SHIP_ORBIT_RADIUS;
    this.shipSprite.setPosition(sx, sy);
    this.shipSprite.setRotation(this.orbitAngle);
  }
}
