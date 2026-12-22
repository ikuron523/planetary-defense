import Phaser from 'phaser';
import {
  CENTER_X,
  CENTER_Y,
  CYCLE_CLEAR_HP_BONUS,
  EARTH_RADIUS,
  EARTH_SHOT_INITIAL_AMMO,
  EARTH_SHOT_MAX_AMMO,
  GAME_SIZE,
  KNOCK_ARC_HALF_ANGLE,
  METEOR_SPECS,
  MeteorSize,
  PLAYFIELD_RADIUS,
  SFX_ANNIHILATE,
  SFX_VOLUME,
  SHIP_DISPLAY_SIZE,
  SHIP_ORBIT_RADIUS,
  WAVE_LEVEL_DURATION,
  WAVE_MAX_LEVEL,
} from './config';
import { EarthGlobe } from './EarthGlobe';
import { createPlaceholderTextures } from './textures';

interface DemoStep {
  title: string;
  body: string;
  hasSoundPreview?: boolean;
  isRealWorld?: boolean;
}

const DEMO_STEPS: DemoStep[] = [
  {
    title: '1 / 7  —  MISSION & OBJECTS',
    body:
      'Defend Earth from incoming meteors!\n' +
      'You pilot an orbital Defense Ship circling Earth.\n' +
      'Meteors come in 5 sizes — larger ones are heavier and deal more damage.',
  },
  {
    title: '2 / 7  —  CONTROLS & KNOCK SHOT',
    body:
      '[←/→ or A/D] Move along Earth\'s orbit.   [Hold Space] Charge & release Knock Shot.\n' +
      'Quick tap gently nudges a meteor; full charge blasts it away at high speed.\n' +
      'Red-ring Giant Meteors (Size 5) can ONLY be stopped with a Full Charge!',
  },
  {
    title: '3 / 7  —  DANGER TRAJECTORY LINE',
    body:
      'A red dashed line warns when a meteor is on a direct collision course with Earth.\n' +
      'Deflect it off-course and the warning disappears immediately.\n' +
      'Meteors without a line will miss Earth — use them as billiard targets!',
  },
  {
    title: '4 / 7  —  METEOR COLLISIONS',
    body:
      'Slam meteors into each other to trigger chain reactions:\n' +
      '• Same Size + High Speed → ANNIHILATION! (both vanish, high score)\n' +
      '• Different Sizes + Fast/Med → SHATTER / FRACTURE!   • Slow → MERGED (grows bigger!)',
  },
  {
    title: '5 / 7  —  SPECIAL: EARTH PULSE',
    body:
      `Press [Enter] to fire a 360° full-power shockwave from Earth, repelling everything!\n` +
      `Starts with ${EARTH_SHOT_INITIAL_AMMO} charges (max ${EARTH_SHOT_MAX_AMMO}). Knock-shot ANNIHILATION adds +1 charge\n` +
      'and plays a notification sound so you notice even in the heat of battle!',
    hasSoundPreview: true,
  },
  {
    title: '6 / 7  —  EARTH HP & WAVE CYCLES',
    body:
      'The glowing ring around Earth shows its remaining HP. Reach 0 HP and it\'s Game Over.\n' +
      `Levels increase every ${WAVE_LEVEL_DURATION}s (Lv.1–${WAVE_MAX_LEVEL}). ` +
      `Clearing Lv.${WAVE_MAX_LEVEL} starts the next Cycle\n` +
      `and restores +${CYCLE_CLEAR_HP_BONUS} Earth HP — while speed, giant meteors, and accuracy keep rising!`,
  },
  {
    title: '7 / 7  —  REAL-WORLD PLANETARY DEFENSE',
    body:
      'Planetary Defense isn\'t just sci-fi or video games!\n' +
      'Real international teams at ESA, NASA, and observatories worldwide track\n' +
      'Near-Earth Asteroids and develop real kinetic-deflection missions to protect Earth.',
    isRealWorld: true,
  },
];

const ESA_URL = 'https://www.esa.int/articles/asteroids-and-planetary-defence';

export class DemoScene extends Phaser.Scene {
  private earthGlobe!: EarthGlobe;
  private shipSprite!: Phaser.GameObjects.Image;
  private fxGraphics!: Phaser.GameObjects.Graphics;
  private stageContainer!: Phaser.GameObjects.Container;

  private stepIndex = 0;
  private stepTime = 0;

  // Step UI
  private titleText!: Phaser.GameObjects.Text;
  private bodyText!: Phaser.GameObjects.Text;
  private prevBtn!: Phaser.GameObjects.Container;
  private nextBtnText!: Phaser.GameObjects.Text;
  private sfxBtnContainer!: Phaser.GameObjects.Container;
  private esaBtnContainer!: Phaser.GameObjects.Container;

  // Dynamic sprites recreated per step
  private demoSprites: Phaser.GameObjects.Image[] = [];
  private demoLabels: Phaser.GameObjects.Text[] = [];

  constructor() {
    super('DemoScene');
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
    if (!this.cache.audio.exists(SFX_ANNIHILATE.key)) {
      this.load.audio(SFX_ANNIHILATE.key, SFX_ANNIHILATE.path);
    }
  }

  create(): void {
    createPlaceholderTextures(this);
    this.stepIndex = 0;
    this.stepTime = 0;

    this.drawBackground();

    // Central rotating Earth & Defense Ship (shifted slightly upward to leave clean room for explanation card)
    const stageCenterY = CENTER_Y - 52;
    this.earthGlobe = new EarthGlobe(this, CENTER_X, stageCenterY, EARTH_RADIUS, 2);
    this.shipSprite = this.add
      .image(CENTER_X, stageCenterY - SHIP_ORBIT_RADIUS, 'ship')
      .setDisplaySize(SHIP_DISPLAY_SIZE, SHIP_DISPLAY_SIZE)
      .setDepth(4);

    this.fxGraphics = this.add.graphics().setDepth(3);
    this.stageContainer = this.add.container(0, 0).setDepth(6);

    this.setupUi();
    this.setupInput();
    this.enterStep(0);
  }

  private get stageY(): number {
    return CENTER_Y - 52;
  }

  private drawBackground(): void {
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

    bg.lineStyle(1, 0x1e335c, 0.45);
    bg.strokeCircle(CENTER_X, this.stageY, PLAYFIELD_RADIUS - 80);
    bg.lineStyle(1.5, 0x3b82f6, 0.28);
    bg.strokeCircle(CENTER_X, this.stageY, SHIP_ORBIT_RADIUS);
  }

  private setupUi(): void {
    // Top header badge
    this.add
      .text(CENTER_X, 26, 'HOW TO PLAY — INTERACTIVE DEMO', {
        fontFamily: 'monospace',
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#60a5fa',
      })
      .setOrigin(0.5)
      .setDepth(20);

    // Back to Title button (top-right)
    this.createButton(GAME_SIZE - 94, 28, 152, 32, 'BACK TO TITLE', 0x1e293b, 0x64748b, () => {
      this.scene.start('TitleScene');
    });

    // Explanation card at bottom
    const cardY = GAME_SIZE - 134;
    this.add
      .rectangle(CENTER_X, cardY, GAME_SIZE - 48, 224, 0x0b1226, 0.92)
      .setStrokeStyle(2, 0x2563eb, 0.8)
      .setDepth(18);

    this.titleText = this.add
      .text(CENTER_X, cardY - 84, '', {
        fontFamily: 'monospace',
        fontSize: '20px',
        fontStyle: 'bold',
        color: '#38f9d7',
      })
      .setOrigin(0.5)
      .setDepth(19);

    this.bodyText = this.add
      .text(CENTER_X, cardY - 22, '', {
        fontFamily: 'sans-serif',
        fontSize: '16px',
        color: '#e6edf7',
        align: 'center',
        lineSpacing: 8,
      })
      .setOrigin(0.5)
      .setDepth(19);

    // Optional sound preview button (visible only on Step 5)
    this.sfxBtnContainer = this.createButton(
      CENTER_X,
      cardY + 34,
      320,
      34,
      '▶  Play +1 Earth Pulse Sound',
      0x0f3b5c,
      0x38f9d7,
      () => {
        if (this.cache.audio.exists(SFX_ANNIHILATE.key)) {
          this.sound.play(SFX_ANNIHILATE.key, { volume: SFX_VOLUME });
        }
      }
    );
    this.sfxBtnContainer.setVisible(false);

    // Optional ESA link button (visible only on Step 7)
    this.esaBtnContainer = this.createButton(
      CENTER_X,
      cardY + 34,
      360,
      34,
      'Read ESA Planetary Defence Article ↗',
      0x0f3b5c,
      0x38f9d7,
      () => {
        window.open(ESA_URL, '_blank', 'noopener,noreferrer');
      }
    );
    this.esaBtnContainer.setVisible(false);

    // Navigation buttons
    const navY = GAME_SIZE - 46;
    this.prevBtn = this.createButton(130, navY, 150, 38, '◀  PREV', 0x1e293b, 0x60a5fa, () => {
      if (this.stepIndex > 0) this.enterStep(this.stepIndex - 1);
    });

    const nextBg = this.add
      .rectangle(GAME_SIZE - 130, navY, 170, 38, 0x1d4ed8, 0.95)
      .setStrokeStyle(2, 0x66f0ff, 1)
      .setInteractive({ useHandCursor: true })
      .setDepth(20);
    this.nextBtnText = this.add
      .text(GAME_SIZE - 130, navY, 'NEXT  ▶', {
        fontFamily: 'monospace',
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5)
      .setDepth(21);

    nextBg.on('pointerover', () => nextBg.setFillStyle(0x2563eb, 1));
    nextBg.on('pointerout', () => nextBg.setFillStyle(0x1d4ed8, 0.95));
    nextBg.on('pointerdown', () => this.advanceStep());

    this.add
      .text(CENTER_X, navY, '[←/→] Prev/Next   [Space/Enter] Next   [Esc] Title', {
        fontFamily: 'monospace',
        fontSize: '13px',
        color: '#8ba3c7',
      })
      .setOrigin(0.5)
      .setDepth(20);
  }

  private createButton(
    x: number,
    y: number,
    w: number,
    h: number,
    label: string,
    fill: number,
    stroke: number,
    onClick: () => void
  ): Phaser.GameObjects.Container {
    const bg = this.add
      .rectangle(0, 0, w, h, fill, 0.92)
      .setStrokeStyle(1.5, stroke, 1)
      .setInteractive({ useHandCursor: true });
    const txt = this.add
      .text(0, 0, label, {
        fontFamily: 'monospace',
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#e6edf7',
      })
      .setOrigin(0.5);

    bg.on('pointerover', () => bg.setFillStyle(fill + 0x101828, 1));
    bg.on('pointerout', () => bg.setFillStyle(fill, 0.92));
    bg.on('pointerdown', onClick);

    return this.add.container(x, y, [bg, txt]).setDepth(20);
  }

  private setupInput(): void {
    const kb = this.input.keyboard!;
    kb.on('keydown-RIGHT', () => this.advanceStep());
    kb.on('keydown-ENTER', () => this.advanceStep());
    kb.on('keydown-SPACE', () => this.advanceStep());
    kb.on('keydown-LEFT', () => {
      if (this.stepIndex > 0) this.enterStep(this.stepIndex - 1);
    });
    kb.on('keydown-ESC', () => {
      this.scene.start('TitleScene');
    });
  }

  private advanceStep(): void {
    if (this.stepIndex < DEMO_STEPS.length - 1) {
      this.enterStep(this.stepIndex + 1);
    } else {
      this.scene.start('TitleScene');
    }
  }

  private clearStepActors(): void {
    for (const s of this.demoSprites) s.destroy();
    for (const l of this.demoLabels) l.destroy();
    this.demoSprites = [];
    this.demoLabels = [];
    this.stageContainer.removeAll(true);
    this.earthGlobe.clearTint();
    this.shipSprite.setVisible(true);
  }

  private addMeteorSprite(size: MeteorSize, x: number, y: number): Phaser.GameObjects.Image {
    const display = METEOR_SPECS[size].radius * 2.12;
    const sp = this.add
      .image(x, y, `meteor-${size}`)
      .setDisplaySize(display, display)
      .setDepth(4);
    this.demoSprites.push(sp);
    return sp;
  }

  private addLabel(x: number, y: number, text: string, color = '#93c5fd', size = '14px'): Phaser.GameObjects.Text {
    const lbl = this.add
      .text(x, y, text, {
        fontFamily: 'monospace',
        fontSize: size,
        fontStyle: 'bold',
        color,
        stroke: '#060914',
        strokeThickness: 4,
        align: 'center',
      })
      .setOrigin(0.5)
      .setDepth(12);
    this.demoLabels.push(lbl);
    return lbl;
  }

  private enterStep(idx: number): void {
    this.stepIndex = idx;
    this.stepTime = 0;
    this.clearStepActors();

    const step = DEMO_STEPS[idx];
    this.titleText.setText(step.title);
    this.bodyText.setText(step.body);
    this.prevBtn.setVisible(idx > 0);
    this.nextBtnText.setText(idx === DEMO_STEPS.length - 1 ? 'FINISH  ▶' : 'NEXT  ▶');
    this.sfxBtnContainer.setVisible(Boolean(step.hasSoundPreview));
    this.esaBtnContainer.setVisible(Boolean(step.isRealWorld));
    const hasActionBtn = Boolean(step.isRealWorld || step.hasSoundPreview);
    this.bodyText.setY(hasActionBtn ? GAME_SIZE - 166 : GAME_SIZE - 156);

    const cy = this.stageY;

    if (idx === 0) {
      // Step 1: Show Earth, Ship, and all 5 meteor sizes with labels
      this.addLabel(CENTER_X, cy + EARTH_RADIUS + 26, 'EARTH (Defend!)', '#60a5fa');
      this.addLabel(CENTER_X, cy - SHIP_ORBIT_RADIUS - 38, 'DEFENSE SHIP', '#38f9d7');

      const sizes: MeteorSize[] = [1, 2, 3, 4, 5];
      const positions = [
        { x: 165, y: cy - 160, label: 'Size 1\n(Tiny)' },
        { x: 165, y: cy - 45, label: 'Size 2\n(Small)' },
        { x: 165, y: cy + 95, label: 'Size 3\n(Medium)' },
        { x: GAME_SIZE - 175, y: cy - 100, label: 'Size 4\n(Large)' },
        { x: GAME_SIZE - 175, y: cy + 75, label: 'Size 5\n(GIANT!)' },
      ];
      sizes.forEach((s, i) => {
        const p = positions[i];
        this.addMeteorSprite(s, p.x, p.y);
        this.addLabel(
          p.x,
          p.y + METEOR_SPECS[s].radius + 22,
          p.label,
          s === 5 ? '#ff5c5c' : '#cbd5e1',
          '13px'
        );
      });
    } else if (idx === 1) {
      // Step 2: Knock Shot charge & fire demo
      this.addMeteorSprite(3, CENTER_X + 270, cy);
      this.addLabel(CENTER_X + 190, cy - 120, 'Hold [Space] to Charge\nRelease to Fire!', '#38f9d7');
    } else if (idx === 2) {
      // Step 3: Danger trajectory line demo (1 direct hit, 1 harmless passerby)
      this.addMeteorSprite(3, CENTER_X + 310, cy - 20);
      this.addMeteorSprite(2, CENTER_X - 280, cy - 180);
      this.addLabel(CENTER_X - 230, cy - 235, 'No Red Line = Safe\n(Will miss Earth)', '#9bb4d9', '13px');
      this.addLabel(CENTER_X + 250, cy - 120, 'Red Dashed Line = DANGER!\nDeflect to clear it', '#ff5c5c', '13px');
    } else if (idx === 3) {
      // Step 4: 3-lane collision demo (Annihilation, Shatter, Merge)
      this.shipSprite.setVisible(false);
      // Lane A (top): Same size high speed -> Annihilation
      this.addMeteorSprite(2, CENTER_X - 180, 125);
      this.addMeteorSprite(2, CENTER_X + 180, 125);
      this.addLabel(CENTER_X, 78, 'SAME SIZE + HIGH SPEED  →  ANNIHILATION!', '#38f9d7', '15px');

      // Lane B (left-bottom): Different size high speed -> Shatter
      this.addMeteorSprite(3, 120, cy + 125);
      this.addMeteorSprite(2, 340, cy + 125);
      this.addLabel(230, cy + 68, 'DIFF SIZE + FAST → SHATTER!', '#fef08a', '14px');

      // Lane C (right-bottom): Low speed -> Merge
      this.addMeteorSprite(2, GAME_SIZE - 330, cy + 125);
      this.addMeteorSprite(2, GAME_SIZE - 130, cy + 125);
      this.addLabel(GAME_SIZE - 230, cy + 68, 'SLOW COLLISION → MERGED...', '#fb923c', '14px');
    } else if (idx === 4) {
      // Step 5: Earth Pulse demo (6 surrounding meteors pushed away by 360 wave)
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.3;
        const size: MeteorSize = i === 0 ? 5 : i % 2 === 0 ? 3 : 2;
        this.addMeteorSprite(size, CENTER_X + Math.cos(a) * 230, cy + Math.sin(a) * 230);
      }
      this.addLabel(CENTER_X, 86, 'EARTH PULSE: ●●●○○ (3/5)   [+1 ON KNOCK ANNIHILATION]', '#38f9d7', '16px');
    } else if (idx === 5) {
      // Step 6: Earth HP ring & Cycle Heal demo
      this.addMeteorSprite(3, CENTER_X + 260, cy);
      this.addLabel(CENTER_X, 92, 'CYCLE 1  LV 6/6  →  CYCLE 2 START! (+15 HP)', '#60a5fa', '17px');
    } else if (idx === 6) {
      // Step 7: Real-World Planetary Defense
      this.addLabel(CENTER_X, 110, 'PROTECTING OUR PALE BLUE DOT', '#93c5fd', '20px');
      this.addLabel(
        CENTER_X,
        cy + EARTH_RADIUS + 42,
        'ESA Space Safety  •  NASA Planetary Defense',
        '#64748b',
        '13px'
      );
    }
  }

  update(_time: number, deltaMs: number): void {
    const dt = Math.min(deltaMs / 1000, 0.05);
    this.stepTime += dt;
    this.earthGlobe.update(dt);

    const fx = this.fxGraphics;
    fx.clear();

    const cy = this.stageY;

    // Gentle default ship orbit unless overridden by a specific step
    if (this.stepIndex === 0 || this.stepIndex === 4 || this.stepIndex === 6) {
      const ang = -Math.PI / 2 + this.stepTime * 0.7;
      this.placeShip(ang);
    }

    switch (this.stepIndex) {
      case 0:
        this.animateStep0(fx, cy);
        break;
      case 1:
        this.animateStep1(fx, cy);
        break;
      case 2:
        this.animateStep2(fx, cy);
        break;
      case 3:
        this.animateStep3(fx, cy);
        break;
      case 4:
        this.animateStep4(fx, cy);
        break;
      case 5:
        this.animateStep5(fx, cy);
        break;
      case 6:
        this.animateStep6(fx, cy);
        break;
    }
  }

  private placeShip(orbitAngle: number): void {
    const sx = CENTER_X + Math.cos(orbitAngle) * SHIP_ORBIT_RADIUS;
    const sy = this.stageY + Math.sin(orbitAngle) * SHIP_ORBIT_RADIUS;
    this.shipSprite.setPosition(sx, sy).setRotation(orbitAngle);
  }

  private drawEarthHpRing(fx: Phaser.GameObjects.Graphics, ratio: number): void {
    const hpColor = ratio > 0.5 ? 0x38bdf8 : ratio > 0.25 ? 0xfbbf24 : 0xff5252;
    fx.lineStyle(4, hpColor, 0.9);
    fx.beginPath();
    fx.arc(
      CENTER_X,
      this.stageY,
      EARTH_RADIUS + 14,
      -Math.PI / 2,
      -Math.PI / 2 + Math.PI * 2 * ratio
    );
    fx.strokePath();
  }

  private drawKnockArc(
    fx: Phaser.GameObjects.Graphics,
    x: number,
    y: number,
    angle: number,
    charge: number
  ): void {
    const arcRadius = Phaser.Math.Linear(34, 50, charge);
    const arcCenterX = x - Math.cos(angle) * (arcRadius * 0.55);
    const arcCenterY = y - Math.sin(angle) * (arcRadius * 0.55);
    const color = charge >= 0.75 ? 0x38f9d7 : 0x4fd1ff;
    const width = 4 + charge * 5;
    fx.lineStyle(width + 6, color, 0.22);
    fx.beginPath();
    fx.arc(arcCenterX, arcCenterY, arcRadius, angle - KNOCK_ARC_HALF_ANGLE, angle + KNOCK_ARC_HALF_ANGLE);
    fx.strokePath();
    fx.lineStyle(width, color, 0.95);
    fx.beginPath();
    fx.arc(arcCenterX, arcCenterY, arcRadius, angle - KNOCK_ARC_HALF_ANGLE, angle + KNOCK_ARC_HALF_ANGLE);
    fx.strokePath();
  }

  private animateStep0(fx: Phaser.GameObjects.Graphics, _cy: number): void {
    this.drawEarthHpRing(fx, 1);
    for (const s of this.demoSprites) {
      s.rotation += 0.008;
    }
    // Red threat ring on Size 5 showcase
    const giant = this.demoSprites[4];
    if (giant) {
      fx.lineStyle(2.5, 0xff5252, 0.65);
      fx.strokeCircle(giant.x, giant.y, METEOR_SPECS[5].radius + 6);
    }
  }

  private animateStep1(fx: Phaser.GameObjects.Graphics, cy: number): void {
    // 3.6s loop: orbit into position -> charge (0.5..1.6s) -> fire Knock Shot -> slam meteor back!
    const t = this.stepTime % 3.6;
    const orbitAngle = t < 0.5 ? -0.5 + (t / 0.5) * 0.5 : 0;
    this.placeShip(orbitAngle);
    this.drawEarthHpRing(fx, 1);

    const meteor = this.demoSprites[0];
    if (!meteor) return;
    meteor.rotation += 0.015;

    if (t >= 0.5 && t < 1.55) {
      // Charging visual
      const charge = Math.min(1, (t - 0.5) / 0.9);
      const col = charge >= 0.95 ? 0x38f9d7 : 0x4fd1ff;
      fx.lineStyle(4, col, 0.95);
      fx.beginPath();
      fx.arc(this.shipSprite.x, this.shipSprite.y, 29, -Math.PI * charge, Math.PI * charge);
      fx.strokePath();

      fx.lineStyle(2.5, col, 0.85);
      fx.beginPath();
      fx.moveTo(this.shipSprite.x + 18, this.shipSprite.y);
      fx.lineTo(this.shipSprite.x + 65 + charge * 95, this.shipSprite.y);
      fx.strokePath();

      // Meteor approaching slowly
      meteor.setPosition(CENTER_X + 320 - t * 55, cy);
    } else if (t < 0.5) {
      meteor.setPosition(CENTER_X + 320 - t * 55, cy);
    } else {
      // Shot fired at t = 1.55
      const ft = t - 1.55;
      const shotX = this.shipSprite.x + 24 + ft * 560;
      const impactTime = 0.22;
      if (ft < impactTime) {
        this.drawKnockArc(fx, shotX, cy, 0, 1);
        meteor.setPosition(CENTER_X + 320 - 1.55 * 55 - ft * 55, cy);
      } else {
        const bt = ft - impactTime;
        const hitX = CENTER_X + 320 - 1.77 * 55;
        const mx = hitX + bt * 240;
        meteor.setPosition(mx, cy);
        // Cyan high-speed aura & shockwave
        fx.lineStyle(2, 0x38f9d7, 0.75);
        fx.strokeCircle(mx, cy, METEOR_SPECS[3].radius + 4);
        if (bt < 0.4) {
          fx.lineStyle(3, 0x38f9d7, 1 - bt / 0.4);
          fx.strokeCircle(hitX, cy, 24 + bt * 140);
        }
      }
    }
  }

  private animateStep2(fx: Phaser.GameObjects.Graphics, cy: number): void {
    // 3.8s loop: Direct-hit meteor shows red dashed line until Knock Shot deflects it upward
    const t = this.stepTime % 3.8;
    this.placeShip(-0.08);
    this.drawEarthHpRing(fx, 1);

    const danger = this.demoSprites[0];
    const safe = this.demoSprites[1];
    if (!danger || !safe) return;
    danger.rotation += 0.015;
    safe.rotation -= 0.012;

    // Safe meteor cruises past Earth harmlessly (no red line)
    safe.setPosition(CENTER_X - 310 + t * 145, cy - 175 + t * 22);

    const hitT = 1.85;
    if (t < hitT) {
      const mx = CENTER_X + 330 - t * 80;
      const my = cy - 10 + t * 5;
      danger.setPosition(mx, my);

      // Draw vivid red dashed trajectory warning
      const dx = CENTER_X - mx;
      const dy = cy - my;
      const dist = Math.hypot(dx, dy);
      const ux = dx / dist;
      const uy = dy / dist;
      fx.lineStyle(3, 0xff5c5c, 0.85);
      for (let d = 34; d < Math.min(140, dist - EARTH_RADIUS); d += 20) {
        fx.beginPath();
        fx.moveTo(mx + ux * d, my + uy * d);
        fx.lineTo(mx + ux * (d + 12), my + uy * (d + 12));
        fx.strokePath();
      }

      // Fire knock shot right before hitT
      if (t > 1.58) {
        const st = t - 1.58;
        this.drawKnockArc(fx, this.shipSprite.x + 24 + st * 480, this.shipSprite.y - st * 40, -0.08, 0.6);
      }
    } else {
      // Deflected upward — warning line disappears!
      const bt = t - hitT;
      const hitX = CENTER_X + 330 - hitT * 80;
      const hitY = cy - 10 + hitT * 5;
      danger.setPosition(hitX + bt * 110, hitY - bt * 135);
      if (bt < 0.35) {
        fx.lineStyle(3, 0x4fd1ff, 1 - bt / 0.35);
        fx.strokeCircle(hitX, hitY, 22 + bt * 110);
      }
    }
  }

  private animateStep3(fx: Phaser.GameObjects.Graphics, cy: number): void {
    // 3.2s loop showing Annihilation, Shatter, and Merge simultaneously
    const t = this.stepTime % 3.2;
    this.drawEarthHpRing(fx, 1);

    const [a1, a2, s1, s2, m1, m2] = this.demoSprites;
    if (!a1 || !a2 || !s1 || !s2 || !m1 || !m2) return;

    const hitT = 1.35;
    if (t < hitT) {
      const p = t / hitT;
      // Lane A: Annihilation approach (fast, cyan aura)
      a1.setVisible(true).setPosition(CENTER_X - 180 + p * 162, 125);
      a2.setVisible(true).setPosition(CENTER_X + 180 - p * 162, 125);
      fx.lineStyle(2, 0x38f9d7, 0.75);
      fx.strokeCircle(a1.x, a1.y, METEOR_SPECS[2].radius + 4);
      fx.strokeCircle(a2.x, a2.y, METEOR_SPECS[2].radius + 4);

      // Lane B: Shatter approach
      s1.setVisible(true).setPosition(120 + p * 86, cy + 125);
      s2.setVisible(true).setPosition(340 - p * 86, cy + 125);
      fx.lineStyle(2, 0xfef08a, 0.7);
      fx.strokeCircle(s2.x, s2.y, METEOR_SPECS[2].radius + 4);

      // Lane C: Merge approach (slow)
      m1.setVisible(true).setPosition(GAME_SIZE - 310 + p * 64, cy + 125);
      m2.setVisible(true).setPosition(GAME_SIZE - 150 - p * 64, cy + 125);
      m1.setDisplaySize(METEOR_SPECS[2].radius * 2.12, METEOR_SPECS[2].radius * 2.12);
    } else {
      const bt = t - hitT;
      // Lane A: Both vanished + expanding cyan ring!
      a1.setVisible(false);
      a2.setVisible(false);
      if (bt < 0.7) {
        fx.lineStyle(4, 0x38f9d7, 1 - bt / 0.7);
        fx.strokeCircle(CENTER_X, 125, 16 + bt * 120);
      }

      // Lane B: Shattered into flying tiny dots
      s1.setVisible(false);
      s2.setVisible(false);
      for (let k = 0; k < 5; k++) {
        const ang = (k / 5) * Math.PI * 2 + 0.4;
        const dist = 16 + bt * 95;
        const alpha = Math.max(0, 1 - bt / 1.4);
        fx.fillStyle(0xfef08a, alpha);
        fx.fillCircle(230 + Math.cos(ang) * dist, cy + 125 + Math.sin(ang) * dist, 7);
      }

      // Lane C: Merged into a bigger meteor!
      m2.setVisible(false);
      m1.setVisible(true).setPosition(GAME_SIZE - 230, cy + 125);
      const big = METEOR_SPECS[3].radius * 2.12;
      m1.setDisplaySize(big, big);
      if (bt < 0.5) {
        fx.lineStyle(3, 0xf97316, 1 - bt / 0.5);
        fx.strokeCircle(GAME_SIZE - 230, cy + 125, 24 + bt * 80);
      }
    }
  }

  private animateStep4(fx: Phaser.GameObjects.Graphics, cy: number): void {
    // 3.4s loop: meteors close in -> Earth Pulse 360° wave blasts them all outward!
    const t = this.stepTime % 3.4;
    this.drawEarthHpRing(fx, 1);

    const pulseT = 1.25;
    if (t >= pulseT && t < pulseT + 0.75) {
      const pt = t - pulseT;
      const r = EARTH_RADIUS + pt * 520;
      const alpha = Math.max(0.1, 1 - pt / 0.75);
      fx.lineStyle(14, 0x38f9d7, alpha * 0.25);
      fx.strokeCircle(CENTER_X, cy, r);
      fx.lineStyle(5, 0x66f0ff, alpha * 0.9);
      fx.strokeCircle(CENTER_X, cy, r);
      this.earthGlobe.setTint(pt < 0.2 ? 0x66f0ff : 0xffffff);
    } else {
      this.earthGlobe.clearTint();
    }

    this.demoSprites.forEach((sp, i) => {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      sp.rotation += 0.012;
      const dist = t < pulseT ? 245 - t * 68 : 245 - pulseT * 68 + (t - pulseT) * 185;
      sp.setPosition(CENTER_X + Math.cos(a) * dist, cy + Math.sin(a) * dist);
      if (i === 0) {
        fx.lineStyle(2.5, 0xff5252, 0.6);
        fx.strokeCircle(sp.x, sp.y, METEOR_SPECS[5].radius + 6);
      }
    });
  }

  private animateStep5(fx: Phaser.GameObjects.Graphics, cy: number): void {
    // 4.2s loop: HP drops on hit -> then Cycle clear heals +15 HP with green pulse!
    const t = this.stepTime % 4.2;
    this.placeShip(-Math.PI / 2 + t * 0.5);

    const meteor = this.demoSprites[0];
    if (!meteor) return;
    meteor.rotation += 0.015;

    let hpRatio = 0.75;
    if (t < 1.3) {
      meteor.setVisible(true).setPosition(CENTER_X + 250 - t * 145, cy);
      hpRatio = 0.75;
      this.earthGlobe.clearTint();
    } else if (t < 2.4) {
      meteor.setVisible(false);
      hpRatio = 0.45;
      const hitAge = t - 1.3;
      this.earthGlobe.setTint(hitAge < 0.22 ? 0xff6b6b : 0xffffff);
      if (hitAge < 0.45) {
        fx.lineStyle(3, 0xff5252, 1 - hitAge / 0.45);
        fx.strokeCircle(CENTER_X + EARTH_RADIUS, cy, 12 + hitAge * 110);
      }
    } else {
      meteor.setVisible(false);
      const healAge = t - 2.4;
      hpRatio = Phaser.Math.Linear(0.45, 0.60, Math.min(1, healAge / 0.5));
      this.earthGlobe.clearTint();
      if (healAge < 0.7) {
        fx.lineStyle(4, 0x38f9d7, 1 - healAge / 0.7);
        fx.strokeCircle(CENTER_X, cy, EARTH_RADIUS + 14 + healAge * 90);
      }
    }

    this.drawEarthHpRing(fx, hpRatio);
  }

  private animateStep6(fx: Phaser.GameObjects.Graphics, cy: number): void {
    // Calm rotating Earth with subtle orbital radar pulse
    this.drawEarthHpRing(fx, 1);
    const pulse = (this.stepTime * 0.45) % 1;
    fx.lineStyle(2, 0x38bdf8, (1 - pulse) * 0.45);
    fx.strokeCircle(CENTER_X, cy, EARTH_RADIUS + 18 + pulse * 170);
  }
}
