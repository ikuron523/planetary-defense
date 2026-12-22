import Phaser from 'phaser';
import {
  BGM_CYCLES_PER_TRACK,
  BGM_FADE_IN_MS,
  BGM_FADE_OUT_MS,
  BGM_GAMEOVER,
  BGM_TRACKS,
  BGM_VOLUME,
  CENTER_X,
  CENTER_Y,
  CYCLE_CLEAR_HP_BONUS,
  CYCLE_DIFFICULTY,
  DESPAWN_RADIUS,
  DIFF_SIZE_HIGH_SPEED,
  DIFF_SIZE_MED_SPEED,
  EARTH_MAX_HP,
  EARTH_RADIUS,
  EARTH_SHOT_ANNIHILATIONS_PER_BONUS,
  EARTH_SHOT_COOLDOWN,
  EARTH_SHOT_INITIAL_AMMO,
  EARTH_SHOT_MAX_AMMO,
  EARTH_SHOT_MAX_OVERFLOW_SCORE,
  EARTH_SHOT_WAVE_SPEED,
  GAMEOVER_SEQUENCE_DURATION,
  GAME_SIZE,
  GIANT_METEOR_SIZE,
  KNOCK_ARC_HALF_ANGLE,
  KNOCK_ARC_THICKNESS,
  KNOCK_CHARGE_TIME,
  KNOCK_COOLDOWN,
  KNOCK_FULL_CHARGE_THRESHOLD,
  KNOCK_LIFETIME,
  KNOCK_MAX_ARC_RADIUS,
  KNOCK_MAX_IMPULSE,
  KNOCK_MAX_SPEED,
  KNOCK_MIN_ARC_RADIUS,
  KNOCK_MIN_IMPULSE,
  KNOCK_MIN_SPEED,
  LEVEL_WAVE_TABLE,
  METEOR_SPECS,
  METEOR_SPEED_TABLE,
  MeteorSize,
  PLAYFIELD_RADIUS,
  SAME_SIZE_ANNIHILATE_SPEED,
  SFX_ANNIHILATE,
  SFX_VOLUME,
  SHIP_DISPLAY_SIZE,
  SHIP_ORBIT_RADIUS,
  SHIP_ORBIT_SPEED,
  SPAWN_GRACE_TIME,
  SPAWN_MAX_SILENT_TIME,
  SPAWN_MIN_GAP,
  SPAWN_RADIUS,
  WAVE_LEVEL_DURATION,
  WAVE_MAX_LEVEL,
} from './config';
import { EarthGlobe } from './EarthGlobe';
import { createPlaceholderTextures } from './textures';

interface Meteor {
  id: number;
  size: MeteorSize;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  mass: number;
  rotSpeed: number;
  graceTimer: number;
  enteredPlayfield: boolean;
  knockedByPlayer: boolean;
  sprite: Phaser.GameObjects.Image;
}

interface KnockShot {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  charge: number;
  arcRadius: number;
  age: number;
  alive: boolean;
}

interface EarthWave {
  radius: number;
  maxRadius: number;
  hitMeteorIds: Set<number>;
}

interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: number;
  alpha: number;
  lineWidth: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: number;
  age: number;
  lifetime: number;
}

export class GameScene extends Phaser.Scene {
  private nextEntityId = 1;

  // Entities
  private earthGlobe!: EarthGlobe;
  private shipSprite!: Phaser.GameObjects.Image;
  private meteors: Meteor[] = [];
  private knockShots: KnockShot[] = [];
  private earthWaves: EarthWave[] = [];
  private shockwaves: Shockwave[] = [];
  private particles: Particle[] = [];

  // Graphics layers
  private bgGraphics!: Phaser.GameObjects.Graphics;
  private fxGraphics!: Phaser.GameObjects.Graphics;
  private overlayGraphics!: Phaser.GameObjects.Graphics;

  // Ship state
  private orbitAngle = -Math.PI / 2;
  private isCharging = false;
  private chargeAmount = 0;
  private cooldownTimer = 0;

  // Game state
  private earthHp = EARTH_MAX_HP;
  private earthShotAmmo = EARTH_SHOT_INITIAL_AMMO;
  private earthShotCooldown = 0;
  private score = 0;
  private elapsedTime = 0;
  private cycle = 1;
  private level = 1;
  private levelElapsed = 0;
  private timeSinceLastSpawn = 0;
  private hitstopTimer = 0;
  private paused = false;
  private gameOver = false;
  private gameOverPhase: 'none' | 'dying' | 'shown' = 'none';
  private gameOverSequenceTimer = 0;
  private gameOverInputDelay = 0;
  private stats = {
    annihilations: 0,
    playerAnnihilations: 0,
    shatters: 0,
    fractures: 0,
    merges: 0,
    deflected: 0,
  };

  // Audio
  private bgm: Phaser.Sound.BaseSound | null = null;
  private fadingOutBgm: Phaser.Sound.BaseSound | null = null;
  private bgmFadeTween: Phaser.Tweens.Tween | null = null;
  private currentBgmKey: string | null = null;

  // Input keys
  private keys!: {
    a: Phaser.Input.Keyboard.Key;
    d: Phaser.Input.Keyboard.Key;
    left: Phaser.Input.Keyboard.Key;
    right: Phaser.Input.Keyboard.Key;
    space: Phaser.Input.Keyboard.Key;
    p: Phaser.Input.Keyboard.Key;
    m: Phaser.Input.Keyboard.Key;
    r: Phaser.Input.Keyboard.Key;
    enter: Phaser.Input.Keyboard.Key;
  };

  // HUD
  private scoreText!: Phaser.GameObjects.Text;
  private hpText!: Phaser.GameObjects.Text;
  private earthShotText!: Phaser.GameObjects.Text;
  private statusText!: Phaser.GameObjects.Text;
  private pauseContainer!: Phaser.GameObjects.Container;
  private gameOverContainer!: Phaser.GameObjects.Container;
  private gameOverDetailText!: Phaser.GameObjects.Text;

  constructor() {
    super('GameScene');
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
    for (const track of BGM_TRACKS) {
      if (!this.cache.audio.exists(track.key)) {
        this.load.audio(track.key, track.path);
      }
    }
    if (!this.cache.audio.exists(BGM_GAMEOVER.key)) {
      this.load.audio(BGM_GAMEOVER.key, BGM_GAMEOVER.path);
    }
    if (!this.cache.audio.exists(SFX_ANNIHILATE.key)) {
      this.load.audio(SFX_ANNIHILATE.key, SFX_ANNIHILATE.path);
    }
  }

  create(): void {
    createPlaceholderTextures(this);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.stopBgm();
    });

    this.bgGraphics = this.add.graphics();
    this.drawBackground();

    this.earthGlobe = new EarthGlobe(this, CENTER_X, CENTER_Y, EARTH_RADIUS, 2);
    this.shipSprite = this.add
      .image(CENTER_X, CENTER_Y - SHIP_ORBIT_RADIUS, 'ship')
      .setDisplaySize(SHIP_DISPLAY_SIZE, SHIP_DISPLAY_SIZE)
      .setDepth(4);

    this.fxGraphics = this.add.graphics().setDepth(3);
    this.overlayGraphics = this.add.graphics().setDepth(5);

    this.setupInput();
    this.setupHud();
    this.resetGame();
  }

  private drawBackground(): void {
    const g = this.bgGraphics;
    g.clear();
    g.fillStyle(0x070b18, 1);
    g.fillRect(0, 0, GAME_SIZE, GAME_SIZE);

    // Subtle stars (deterministic positions)
    for (let i = 0; i < 120; i++) {
      const sx = ((i * 197 + 53) % GAME_SIZE);
      const sy = ((i * 313 + 97) % GAME_SIZE);
      const alpha = 0.2 + ((i * 29) % 10) * 0.06;
      const r = i % 7 === 0 ? 1.8 : 1.0;
      g.fillStyle(0xcce0ff, alpha);
      g.fillCircle(sx, sy, r);
    }

    // Playfield boundary ring
    g.lineStyle(1, 0x1e335c, 0.65);
    g.strokeCircle(CENTER_X, CENTER_Y, PLAYFIELD_RADIUS - 4);

    // Spaceship orbit guide ring
    g.lineStyle(1.5, 0x3b82f6, 0.32);
    g.strokeCircle(CENTER_X, CENTER_Y, SHIP_ORBIT_RADIUS);
  }

  private setupInput(): void {
    const kb = this.input.keyboard!;
    this.keys = {
      a: kb.addKey(Phaser.Input.Keyboard.KeyCodes.A),
      d: kb.addKey(Phaser.Input.Keyboard.KeyCodes.D),
      left: kb.addKey(Phaser.Input.Keyboard.KeyCodes.LEFT),
      right: kb.addKey(Phaser.Input.Keyboard.KeyCodes.RIGHT),
      space: kb.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE),
      p: kb.addKey(Phaser.Input.Keyboard.KeyCodes.P),
      m: kb.addKey(Phaser.Input.Keyboard.KeyCodes.M),
      r: kb.addKey(Phaser.Input.Keyboard.KeyCodes.R),
      enter: kb.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER),
    };
  }

  private setupHud(): void {
    const style: Phaser.Types.GameObjects.Text.TextStyle = {
      fontFamily: 'monospace',
      fontSize: '18px',
      color: '#e6edf7',
    };

    this.scoreText = this.add.text(18, 16, '', style).setDepth(10);
    this.hpText = this.add.text(18, 42, '', style).setDepth(10);
    this.earthShotText = this.add
      .text(18, 68, '', {
        ...style,
        fontSize: '16px',
        color: '#38f9d7',
      })
      .setDepth(10);
    this.statusText = this.add
      .text(GAME_SIZE - 18, 16, '', {
        ...style,
        fontSize: '15px',
        color: '#9bb4d9',
        align: 'right',
      })
      .setOrigin(1, 0)
      .setDepth(10);

    this.add
      .text(
        CENTER_X,
        GAME_SIZE - 16,
        '[←/→ or A/D] Orbit   [Hold Space] Knock Shot   [Enter] Earth Pulse   [P] Pause   [M] Mute   [R] Restart',
        {
          fontFamily: 'sans-serif',
          fontSize: '13px',
          color: '#8ba3c7',
        }
      )
      .setOrigin(0.5, 1)
      .setDepth(10);

    // Pause overlay
    const pauseBackdrop = this.add.rectangle(CENTER_X, CENTER_Y, GAME_SIZE, GAME_SIZE, 0x050814, 0.58);
    const pauseTitle = this.add
      .text(CENTER_X, CENTER_Y - 36, 'PAUSED', {
        fontFamily: 'monospace',
        fontSize: '52px',
        color: '#60a5fa',
        fontStyle: 'bold',
      })
      .setOrigin(0.5);
    const pauseHint = this.add
      .text(CENTER_X, CENTER_Y + 34, 'Press [P] to Resume   |   Press [R] to Restart', {
        fontFamily: 'monospace',
        fontSize: '18px',
        color: '#e6edf7',
      })
      .setOrigin(0.5);

    this.pauseContainer = this.add
      .container(0, 0, [pauseBackdrop, pauseTitle, pauseHint])
      .setDepth(19)
      .setVisible(false);

    // Game Over overlay (semi-transparent so the dead gray Earth stays visible behind)
    const backdrop = this.add.rectangle(CENTER_X, CENTER_Y, GAME_SIZE, GAME_SIZE, 0x050814, 0.56);
    const title = this.add
      .text(CENTER_X, CENTER_Y - 80, 'GAME OVER', {
        fontFamily: 'monospace',
        fontSize: '52px',
        color: '#ff6b6b',
        fontStyle: 'bold',
      })
      .setOrigin(0.5);

    this.gameOverDetailText = this.add
      .text(CENTER_X, CENTER_Y + 10, '', {
        fontFamily: 'monospace',
        fontSize: '18px',
        color: '#e6edf7',
        align: 'center',
        lineSpacing: 8,
      })
      .setOrigin(0.5);

    const hint = this.add
      .text(CENTER_X, CENTER_Y + 125, 'Press [R] or [Enter] to Return to Title', {
        fontFamily: 'monospace',
        fontSize: '20px',
        color: '#4fd1ff',
      })
      .setOrigin(0.5);

    this.gameOverContainer = this.add
      .container(0, 0, [backdrop, title, this.gameOverDetailText, hint])
      .setDepth(20)
      .setVisible(false);
  }

  private resetGame(): void {
    for (const m of this.meteors) {
      m.sprite.destroy();
    }
    this.meteors = [];
    this.knockShots = [];
    this.earthWaves = [];
    this.shockwaves = [];
    this.particles = [];

    this.orbitAngle = -Math.PI / 2;
    this.isCharging = false;
    this.chargeAmount = 0;
    this.cooldownTimer = 0;

    this.earthHp = EARTH_MAX_HP;
    this.earthShotAmmo = EARTH_SHOT_INITIAL_AMMO;
    this.earthShotCooldown = 0;
    this.score = 0;
    this.elapsedTime = 0;
    this.cycle = 1;
    this.level = 1;
    this.levelElapsed = 0;
    this.timeSinceLastSpawn = 0;
    this.hitstopTimer = 0;
    this.paused = false;
    this.time.paused = false;
    this.tweens.resumeAll();
    this.gameOver = false;
    this.gameOverPhase = 'none';
    this.gameOverSequenceTimer = 0;
    this.gameOverInputDelay = 0;
    this.stats = {
      annihilations: 0,
      playerAnnihilations: 0,
      shatters: 0,
      fractures: 0,
      merges: 0,
      deflected: 0,
    };

    this.earthGlobe.resetVisual();
    this.pauseContainer.setVisible(false);
    this.gameOverContainer.setVisible(false).setAlpha(1);
    this.updateShipTransform();
    this.updateHud();
    this.playBgmForCycle(this.cycle, true);

    // Spawn 2 initial meteors so the player has immediate targets
    this.spawnRandomMeteor(2);
    this.spawnRandomMeteor(2);
  }

  update(_time: number, deltaMs: number): void {
    const dt = Math.min(deltaMs / 1000, 0.05);

    if (Phaser.Input.Keyboard.JustDown(this.keys.m)) {
      this.sound.mute = !this.sound.mute;
    }

    if (this.gameOver) {
      this.updateGameOverSequence(dt);
      return;
    }

    if (Phaser.Input.Keyboard.JustDown(this.keys.p)) {
      this.togglePause();
      return;
    }

    if (Phaser.Input.Keyboard.JustDown(this.keys.r)) {
      this.resetGame();
      return;
    }

    if (this.paused) {
      return;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      this.renderEffects();
      return;
    }

    this.elapsedTime += dt;
    this.earthGlobe.update(dt);
    this.updateWaveProgression(dt);
    this.updateShip(dt);
    this.updateSpawner(dt);
    this.updateKnockShots(dt);
    this.updateEarthWaves(dt);
    this.updateMeteors(dt);
    this.handleKnockShotCollisions();
    this.handleMeteorCollisions();
    this.handleEarthCollisions();
    this.updateEffects(dt);
    this.renderEffects();
    this.updateHud();
  }

  private updateShip(dt: number): void {
    // Orbit movement: Left/A = counter-clockwise, Right/D = clockwise
    if (this.keys.left.isDown || this.keys.a.isDown) {
      this.orbitAngle -= SHIP_ORBIT_SPEED * dt;
    }
    if (this.keys.right.isDown || this.keys.d.isDown) {
      this.orbitAngle += SHIP_ORBIT_SPEED * dt;
    }

    this.cooldownTimer = Math.max(0, this.cooldownTimer - dt);
    this.earthShotCooldown = Math.max(0, this.earthShotCooldown - dt);

    // Special weapon: Earth Shot (Return / Enter)
    if (
      Phaser.Input.Keyboard.JustDown(this.keys.enter) &&
      this.earthShotAmmo > 0 &&
      this.earthShotCooldown <= 0
    ) {
      this.triggerEarthShot();
    }

    // Overcharge & fire
    if (this.keys.space.isDown && this.cooldownTimer <= 0) {
      this.isCharging = true;
      this.chargeAmount = Math.min(1, this.chargeAmount + dt / KNOCK_CHARGE_TIME);
    } else if (this.isCharging) {
      this.fireKnockShot(this.chargeAmount);
      this.isCharging = false;
      this.chargeAmount = 0;
      this.cooldownTimer = KNOCK_COOLDOWN;
    }

    this.updateShipTransform();
  }

  private updateShipTransform(): void {
    const sx = CENTER_X + Math.cos(this.orbitAngle) * SHIP_ORBIT_RADIUS;
    const sy = CENTER_Y + Math.sin(this.orbitAngle) * SHIP_ORBIT_RADIUS;
    const fireAngle = this.orbitAngle;
    this.shipSprite.setPosition(sx, sy);
    this.shipSprite.setRotation(fireAngle);
  }

  private fireKnockShot(charge: number): void {
    const fireAngle = this.orbitAngle;
    const sx = this.shipSprite.x + Math.cos(fireAngle) * 24;
    const sy = this.shipSprite.y + Math.sin(fireAngle) * 24;
    const speed = Phaser.Math.Linear(KNOCK_MIN_SPEED, KNOCK_MAX_SPEED, charge);
    const arcRadius = Phaser.Math.Linear(KNOCK_MIN_ARC_RADIUS, KNOCK_MAX_ARC_RADIUS, charge);

    this.knockShots.push({
      id: this.nextEntityId++,
      x: sx,
      y: sy,
      vx: Math.cos(fireAngle) * speed,
      vy: Math.sin(fireAngle) * speed,
      angle: fireAngle,
      charge,
      arcRadius,
      age: 0,
      alive: true,
    });
  }

  private triggerEarthShot(): void {
    this.earthShotAmmo--;
    this.earthShotCooldown = EARTH_SHOT_COOLDOWN;

    this.earthWaves.push({
      radius: EARTH_RADIUS,
      maxRadius: PLAYFIELD_RADIUS + 40,
      hitMeteorIds: new Set<number>(),
    });

    this.cameras.main.shake(200, 0.008);
    this.earthGlobe.setTint(0x66f0ff);
    this.time.delayedCall(180, () => {
      if (!this.gameOver) this.earthGlobe.clearTint();
    });
    this.spawnBurst(CENTER_X, CENTER_Y, 0x38f9d7, 28);
    this.spawnFloatingText(CENTER_X, CENTER_Y - EARTH_RADIUS - 22, 'EARTH PULSE!', '#38f9d7');
  }

  private updateEarthWaves(dt: number): void {
    for (const wave of this.earthWaves) {
      wave.radius += EARTH_SHOT_WAVE_SPEED * dt;

      for (const m of this.meteors) {
        if (wave.hitMeteorIds.has(m.id)) continue;
        const dx = m.x - CENTER_X;
        const dy = m.y - CENTER_Y;
        const dist = Math.hypot(dx, dy);

        if (wave.radius >= dist - m.radius) {
          wave.hitMeteorIds.add(m.id);

          const ox = dist > 0.001 ? dx / dist : 1;
          const oy = dist > 0.001 ? dy / dist : 0;
          const massFactor =
            m.size === GIANT_METEOR_SIZE ? 0.56 : 1 / Math.pow(m.mass, 0.32);
          const dv = KNOCK_MAX_IMPULSE * massFactor;

          m.vx += ox * dv;
          m.vy += oy * dv;

          // Guarantee outward push even for fast incoming meteors
          const radialVel = m.vx * ox + m.vy * oy;
          if (radialVel < 110) {
            const boost = 110 - radialVel;
            m.vx += ox * boost;
            m.vy += oy * boost;
          }

          m.graceTimer = 0;
          this.spawnBurst(m.x, m.y, 0x38f9d7, 10);
        }
      }
    }

    this.earthWaves = this.earthWaves.filter((w) => w.radius < w.maxRadius);
  }

  private togglePause(): void {
    this.paused = !this.paused;
    this.time.paused = this.paused;
    if (this.paused) {
      this.tweens.pauseAll();
      this.bgm?.pause();
      this.fadingOutBgm?.pause();
    } else {
      this.tweens.resumeAll();
      this.bgm?.resume();
      this.fadingOutBgm?.resume();
    }
    this.pauseContainer.setVisible(this.paused);
  }

  private playBgmForCycle(cycle: number, forceRestart = false): void {
    if (BGM_TRACKS.length === 0) return;
    const trackIdx = Math.floor((cycle - 1) / BGM_CYCLES_PER_TRACK) % BGM_TRACKS.length;
    const trackKey = BGM_TRACKS[trackIdx].key;
    if (!this.cache.audio.exists(trackKey)) return;

    if (!forceRestart && this.currentBgmKey === trackKey && (this.bgm?.isPlaying || this.fadingOutBgm)) {
      return;
    }

    // Smoothly fade out current BGM and fade in the next track on cycle transitions
    if (!forceRestart && this.bgm && this.bgm.isPlaying) {
      if (this.bgmFadeTween) {
        this.bgmFadeTween.stop();
        this.bgmFadeTween = null;
      }
      if (this.fadingOutBgm) {
        this.fadingOutBgm.stop();
        this.fadingOutBgm.destroy();
        this.fadingOutBgm = null;
      }

      const oldBgm = this.bgm;
      this.bgm = null;
      this.fadingOutBgm = oldBgm;
      this.currentBgmKey = trackKey;

      this.bgmFadeTween = this.tweens.add({
        targets: oldBgm,
        volume: 0,
        duration: BGM_FADE_OUT_MS,
        ease: 'Sine.easeOut',
        onComplete: () => {
          oldBgm.stop();
          oldBgm.destroy();
          if (this.fadingOutBgm === oldBgm) {
            this.fadingOutBgm = null;
          }
          this.bgmFadeTween = null;

          if (!this.gameOver && this.currentBgmKey === trackKey) {
            this.startBgmTrack(trackKey, true);
          }
        },
      });
      return;
    }

    this.stopBgm();
    this.currentBgmKey = trackKey;
    this.startBgmTrack(trackKey, false);
  }

  private startBgmTrack(trackKey: string, fadeIn: boolean): void {
    const startVol = fadeIn ? 0 : BGM_VOLUME;
    const sound = this.sound.add(trackKey, { loop: true, volume: startVol });
    this.bgm = sound;

    const beginPlay = () => {
      if (this.bgm !== sound || this.gameOver || this.paused) return;
      sound.play();
      if (fadeIn) {
        this.bgmFadeTween = this.tweens.add({
          targets: sound,
          volume: BGM_VOLUME,
          duration: BGM_FADE_IN_MS,
          ease: 'Sine.easeIn',
          onComplete: () => {
            this.bgmFadeTween = null;
          },
        });
      }
    };

    if (this.sound.locked) {
      this.sound.once(Phaser.Sound.Events.UNLOCKED, beginPlay);
    } else {
      beginPlay();
    }
  }

  private stopBgm(): void {
    if (this.bgmFadeTween) {
      this.bgmFadeTween.stop();
      this.bgmFadeTween = null;
    }
    if (this.fadingOutBgm) {
      this.fadingOutBgm.stop();
      this.fadingOutBgm.destroy();
      this.fadingOutBgm = null;
    }
    if (this.bgm) {
      this.bgm.stop();
      this.bgm.destroy();
      this.bgm = null;
    }
    this.currentBgmKey = null;
  }

  private updateWaveProgression(dt: number): void {
    this.levelElapsed += dt;
    while (this.levelElapsed >= WAVE_LEVEL_DURATION) {
      this.levelElapsed -= WAVE_LEVEL_DURATION;
      if (this.level < WAVE_MAX_LEVEL) {
        this.level++;
        this.showWaveBanner(`LEVEL ${this.level}`, '#60a5fa');
      } else {
        this.level = 1;
        this.cycle++;
        const healed = Math.min(EARTH_MAX_HP - this.earthHp, CYCLE_CLEAR_HP_BONUS);
        this.earthHp += healed;
        const sub = healed > 0 ? `EARTH HP +${healed}` : 'EARTH HP MAX';
        this.showWaveBanner(`CYCLE ${this.cycle} START!`, '#38f9d7', sub);
        this.playBgmForCycle(this.cycle);
      }
    }
  }

  private showWaveBanner(title: string, color: string, subtitle?: string): void {
    const label = subtitle ? `${title}\n${subtitle}` : title;
    const txt = this.add
      .text(CENTER_X, 132, label, {
        fontFamily: 'monospace',
        fontSize: '30px',
        fontStyle: 'bold',
        color,
        stroke: '#060914',
        strokeThickness: 6,
        align: 'center',
        lineSpacing: 6,
      })
      .setOrigin(0.5)
      .setDepth(15)
      .setAlpha(0)
      .setScale(0.85);

    this.tweens.add({
      targets: txt,
      alpha: 1,
      scale: 1,
      duration: 240,
      ease: 'Back.easeOut',
      onComplete: () => {
        this.tweens.add({
          targets: txt,
          alpha: 0,
          y: 112,
          delay: 1150,
          duration: 450,
          ease: 'Cubic.easeIn',
          onComplete: () => txt.destroy(),
        });
      },
    });
  }

  private updateSpawner(dt: number): void {
    this.timeSinceLastSpawn += dt;
    const waveCfg = LEVEL_WAVE_TABLE[this.level] ?? LEVEL_WAVE_TABLE[1];

    if (this.meteors.length >= waveCfg.maxMeteors) return;
    if (this.timeSinceLastSpawn < SPAWN_MIN_GAP) return;

    const spawnProb = 1 - Math.exp(-waveCfg.spawnRate * dt);
    const forced = this.timeSinceLastSpawn >= SPAWN_MAX_SILENT_TIME;

    if (forced || Math.random() < spawnProb) {
      this.timeSinceLastSpawn = 0;

      let burstCount = 1;
      if (Math.random() < waveCfg.burstChance) {
        burstCount = Math.random() < 0.7 ? 2 : 3;
      }
      const capacity = waveCfg.maxMeteors - this.meteors.length;
      const count = Math.min(burstCount, capacity);

      const baseAngle = Phaser.Math.FloatBetween(0, Math.PI * 2);
      for (let i = 0; i < count; i++) {
        // Space burst meteors cleanly around the perimeter so they don't overlap on spawn
        const ang =
          count === 1
            ? baseAngle
            : baseAngle + (i / count) * Math.PI * 2 + Phaser.Math.FloatBetween(-0.35, 0.35);
        this.spawnRandomMeteor(undefined, ang);
      }
    }
  }

  private spawnRandomMeteor(forcedSize?: MeteorSize, forcedAngle?: number): void {
    const angle = forcedAngle ?? Phaser.Math.FloatBetween(0, Math.PI * 2);
    const x = CENTER_X + Math.cos(angle) * SPAWN_RADIUS;
    const y = CENTER_Y + Math.sin(angle) * SPAWN_RADIUS;

    const cycleIndex = this.cycle - 1;
    const giantChance = Math.min(
      CYCLE_DIFFICULTY.giantChanceMax,
      CYCLE_DIFFICULTY.giantChanceBase + cycleIndex * CYCLE_DIFFICULTY.giantChanceStep
    );
    const maxGiants = Math.min(
      CYCLE_DIFFICULTY.maxGiantsMax,
      CYCLE_DIFFICULTY.maxGiantsBase + cycleIndex
    );
    const maxSpeedScale = Math.min(
      CYCLE_DIFFICULTY.maxSpeedScaleMax,
      CYCLE_DIFFICULTY.maxSpeedScaleBase + cycleIndex * CYCLE_DIFFICULTY.maxSpeedScaleStep
    );
    const earthTargetRate = Math.min(
      CYCLE_DIFFICULTY.earthTargetRateMax,
      CYCLE_DIFFICULTY.earthTargetRateBase + cycleIndex * CYCLE_DIFFICULTY.earthTargetRateStep
    );

    // Direct Earth-targeting vs off-center trajectory
    let aimNoise: number;
    if (Math.random() < earthTargetRate) {
      aimNoise = Phaser.Math.FloatBetween(-EARTH_RADIUS * 0.8, EARTH_RADIUS * 0.8);
    } else {
      const side = Math.random() < 0.5 ? -1 : 1;
      aimNoise = side * Phaser.Math.FloatBetween(EARTH_RADIUS + 55, EARTH_RADIUS + 185);
    }
    const targetX = CENTER_X + Math.cos(angle + Math.PI / 2) * aimNoise;
    const targetY = CENTER_Y + Math.sin(angle + Math.PI / 2) * aimNoise;
    const dir = new Phaser.Math.Vector2(targetX - x, targetY - y).normalize();

    let size: MeteorSize = forcedSize ?? 2;
    if (!forcedSize) {
      const currentGiants = this.meteors.filter((m) => m.size === GIANT_METEOR_SIZE).length;
      const canSpawnGiant =
        currentGiants < maxGiants && (this.cycle > 1 || this.elapsedTime >= 8);
      const r = Math.random();
      if (canSpawnGiant && r < giantChance) size = GIANT_METEOR_SIZE;
      else if (r < 0.28) size = 1;
      else if (r < 0.60) size = 2;
      else if (r < 0.85) size = 3;
      else size = 4;
    }

    const speedRange = METEOR_SPEED_TABLE[size];
    const baseSpeed = Phaser.Math.FloatBetween(speedRange.min, speedRange.max * maxSpeedScale);
    this.createMeteor(size, x, y, dir.x * baseSpeed, dir.y * baseSpeed, 0);
  }

  private createMeteor(
    size: MeteorSize,
    x: number,
    y: number,
    vx: number,
    vy: number,
    graceTimer: number
  ): Meteor {
    const spec = METEOR_SPECS[size];
    const displaySize = spec.radius * 2.12;
    const sprite = this.add
      .image(x, y, `meteor-${size}`)
      .setDisplaySize(displaySize, displaySize)
      .setDepth(2);
    const meteor: Meteor = {
      id: this.nextEntityId++,
      size,
      x,
      y,
      vx,
      vy,
      radius: spec.radius,
      mass: spec.mass,
      rotSpeed: Phaser.Math.FloatBetween(-1.6, 1.6),
      graceTimer,
      enteredPlayfield: Phaser.Math.Distance.Between(x, y, CENTER_X, CENTER_Y) < PLAYFIELD_RADIUS,
      knockedByPlayer: false,
      sprite,
    };
    this.meteors.push(meteor);
    return meteor;
  }

  private updateKnockShots(dt: number): void {
    for (const shot of this.knockShots) {
      if (!shot.alive) continue;
      shot.x += shot.vx * dt;
      shot.y += shot.vy * dt;
      shot.age += dt;
      const dist = Phaser.Math.Distance.Between(shot.x, shot.y, CENTER_X, CENTER_Y);
      if (shot.age >= KNOCK_LIFETIME || dist > DESPAWN_RADIUS) {
        shot.alive = false;
      }
    }
    this.knockShots = this.knockShots.filter((s) => s.alive);
  }

  private updateMeteors(dt: number): void {
    const remaining: Meteor[] = [];
    for (const m of this.meteors) {
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      m.graceTimer = Math.max(0, m.graceTimer - dt);
      m.sprite.setPosition(m.x, m.y);
      m.sprite.rotation += m.rotSpeed * dt;

      const dx = m.x - CENTER_X;
      const dy = m.y - CENTER_Y;
      const dist = Math.hypot(dx, dy);

      if (dist < PLAYFIELD_RADIUS - 10) {
        m.enteredPlayfield = true;
      }

      // Check outward deflection out of playfield
      const outwardDot = dx * m.vx + dy * m.vy;
      if (dist > DESPAWN_RADIUS && outwardDot > 0) {
        if (m.enteredPlayfield) {
          this.stats.deflected++;
          this.score += Math.round(METEOR_SPECS[m.size].baseScore * 0.5);
        }
        m.sprite.destroy();
        continue;
      }

      remaining.push(m);
    }
    this.meteors = remaining;
  }

  private handleKnockShotCollisions(): void {
    for (const shot of this.knockShots) {
      if (!shot.alive) continue;

      // Center of the parenthesis arc sits behind the leading edge of the shot
      const arcCenterX = shot.x - Math.cos(shot.angle) * (shot.arcRadius * 0.55);
      const arcCenterY = shot.y - Math.sin(shot.angle) * (shot.arcRadius * 0.55);

      let hitAny = false;
      for (const m of this.meteors) {
        const dx = m.x - arcCenterX;
        const dy = m.y - arcCenterY;
        const dist = Math.hypot(dx, dy);

        // Distance from arc curve
        const radialError = Math.abs(dist - shot.arcRadius);
        if (radialError > m.radius + KNOCK_ARC_THICKNESS * 0.6) continue;

        // Angle relative to shot facing
        const angleToMeteor = Math.atan2(dy, dx);
        const angleDiff = Phaser.Math.Angle.Wrap(angleToMeteor - shot.angle);
        if (Math.abs(angleDiff) > KNOCK_ARC_HALF_ANGLE + Math.atan2(m.radius, shot.arcRadius)) {
          continue;
        }

        // Deflection direction blends the arc surface normal (where on the parenthesis it hit)
        // and the knock shot's travel direction for intuitive billiard-like aiming.
        const normalX = dist > 0.001 ? dx / dist : Math.cos(shot.angle);
        const normalY = dist > 0.001 ? dy / dist : Math.sin(shot.angle);
        const dirX = Math.cos(shot.angle);
        const dirY = Math.sin(shot.angle);

        const pushDir = new Phaser.Math.Vector2(
          normalX * 0.55 + dirX * 0.45,
          normalY * 0.55 + dirY * 0.45
        ).normalize();

        // Heavier meteors accelerate less than tiny ones.
        // Giant meteors (size 5) cannot be stopped unless hit with a full-power shot,
        // though off-center hits can still slightly deflect their trajectory.
        const impulse = Phaser.Math.Linear(KNOCK_MIN_IMPULSE, KNOCK_MAX_IMPULSE, shot.charge);
        const isFullPower = shot.charge >= KNOCK_FULL_CHARGE_THRESHOLD;

        if (m.size === GIANT_METEOR_SIZE && !isFullPower) {
          const curSpeed = Math.hypot(m.vx, m.vy);
          const fwdX = curSpeed > 0.001 ? m.vx / curSpeed : -dirX;
          const fwdY = curSpeed > 0.001 ? m.vy / curSpeed : -dirY;
          const perpX = -fwdY;
          const perpY = fwdX;

          const pushFwd = pushDir.x * fwdX + pushDir.y * fwdY;
          const pushPerp = pushDir.x * perpX + pushDir.y * perpY;

          // Slightly bend trajectory sideways based on impact point, without halting forward advance
          const lateralStrength = Phaser.Math.Linear(24, 58, shot.charge);
          const nextForwardSpeed =
            pushFwd < 0 ? Math.max(curSpeed * 0.85, 32) : curSpeed + pushFwd * 12;

          m.vx = fwdX * nextForwardSpeed + perpX * (pushPerp * lateralStrength);
          m.vy = fwdY * nextForwardSpeed + perpY * (pushPerp * lateralStrength);
          m.graceTimer = 0;
          m.knockedByPlayer = true;

          this.spawnBurst(m.x, m.y, 0xfb923c, 7);
          this.shockwaves.push({
            x: m.x,
            y: m.y,
            radius: m.radius * 0.8,
            maxRadius: m.radius + 16,
            color: 0xfb923c,
            alpha: 0.75,
            lineWidth: 2,
          });
          this.spawnFloatingText(m.x, m.y - m.radius * 0.6, 'FULL CHARGE REQUIRED!', '#fb923c');
        } else {
          const massFactor =
            m.size === GIANT_METEOR_SIZE ? 0.56 : 1 / Math.pow(m.mass, 0.32);
          const dv = impulse * massFactor;

          m.vx += pushDir.x * dv;
          m.vy += pushDir.y * dv;
          m.graceTimer = 0; // Knocked meteor can immediately trigger collisions!
          m.knockedByPlayer = true;

          this.spawnBurst(m.x, m.y, isFullPower ? 0x38f9d7 : 0x7dd3fc, isFullPower ? 16 : 10);
          this.shockwaves.push({
            x: m.x,
            y: m.y,
            radius: m.radius * 0.7,
            maxRadius: m.radius + 26 + shot.charge * 26,
            color: isFullPower ? 0x38f9d7 : 0x4fd1ff,
            alpha: 0.95,
            lineWidth: isFullPower ? 3.5 : 2.5,
          });
          if (m.size === GIANT_METEOR_SIZE) {
            this.cameras.main.shake(90, 0.004);
            this.spawnFloatingText(m.x, m.y - m.radius * 0.6, 'REPELLED!', '#38f9d7');
          }
        }

        hitAny = true;
      }

      if (hitAny) {
        shot.alive = false;
      }
    }
    this.knockShots = this.knockShots.filter((s) => s.alive);
  }

  private handleMeteorCollisions(): void {
    const toRemove = new Set<number>();
    const toSpawn: Array<{ size: MeteorSize; x: number; y: number; vx: number; vy: number }> = [];

    for (let i = 0; i < this.meteors.length; i++) {
      const a = this.meteors[i];
      if (toRemove.has(a.id)) continue;

      for (let j = i + 1; j < this.meteors.length; j++) {
        const b = this.meteors[j];
        if (toRemove.has(b.id)) continue;

        // Ignore newly spawned fragments during brief grace period
        if (a.graceTimer > 0 && b.graceTimer > 0) continue;

        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const minDist = a.radius + b.radius;
        if (dist >= minDist) continue;

        // Check relative velocity
        const rvx = a.vx - b.vx;
        const rvy = a.vy - b.vy;
        const approaching = rvx * dx + rvy * dy > 0;
        if (!approaching && dist > minDist * 0.5) continue;

        const relSpeed = Math.hypot(rvx, rvy);
        const midX = (a.x + b.x) / 2;
        const midY = (a.y + b.y) / 2;
        const totalMass = a.mass + b.mass;
        const comVx = (a.vx * a.mass + b.vx * b.mass) / totalMass;
        const comVy = (a.vy * a.mass + b.vy * b.mass) / totalMass;

        // Rule 1: Smallest meteor (size === 1) always vanishes on any collision
        if (a.size === 1 || b.size === 1) {
          if (a.size === 1 && b.size === 1) {
            toRemove.add(a.id);
            toRemove.add(b.id);
            this.score += 60;
            this.spawnBurst(midX, midY, 0xdbeafe, 10);
          } else {
            const tiny = a.size === 1 ? a : b;
            const other = a.size === 1 ? b : a;
            toRemove.add(tiny.id);
            other.vx += (tiny.vx * tiny.mass) / other.mass * 0.4;
            other.vy += (tiny.vy * tiny.mass) / other.mass * 0.4;
            this.score += 35;
            this.spawnBurst(tiny.x, tiny.y, 0xcbd5e1, 8);
          }
          break;
        }

        // Rule 2: Same size (>= 2)
        if (a.size === b.size) {
          toRemove.add(a.id);
          toRemove.add(b.id);

          if (relSpeed >= SAME_SIZE_ANNIHILATE_SPEED) {
            // High speed -> Mutual annihilation!
            const pts = METEOR_SPECS[a.size].baseScore * 3;
            this.score += pts;
            this.stats.annihilations++;
            if (a.knockedByPlayer || b.knockedByPlayer) {
              this.stats.playerAnnihilations++;
              if (this.stats.playerAnnihilations % EARTH_SHOT_ANNIHILATIONS_PER_BONUS === 0) {
                if (this.earthShotAmmo < EARTH_SHOT_MAX_AMMO) {
                  this.earthShotAmmo++;
                  if (this.cache.audio.exists(SFX_ANNIHILATE.key)) {
                    this.sound.play(SFX_ANNIHILATE.key, { volume: SFX_VOLUME });
                  }
                  this.spawnFloatingText(
                    CENTER_X,
                    CENTER_Y - EARTH_RADIUS - 36,
                    'BONUS! EARTH PULSE +1',
                    '#38f9d7'
                  );
                } else {
                  this.score += EARTH_SHOT_MAX_OVERFLOW_SCORE;
                  this.spawnFloatingText(
                    CENTER_X,
                    CENTER_Y - EARTH_RADIUS - 36,
                    `MAX BONUS! +${EARTH_SHOT_MAX_OVERFLOW_SCORE}`,
                    '#38f9d7'
                  );
                }
              }
            }
            this.hitstopTimer = 0.045;
            this.cameras.main.shake(120, 0.005);
            this.shockwaves.push({
              x: midX,
              y: midY,
              radius: 10,
              maxRadius: a.radius * 3.4,
              color: 0x38f9d7,
              alpha: 1,
              lineWidth: 4,
            });
            this.spawnBurst(midX, midY, 0x38f9d7, 22);
            this.spawnFloatingText(midX, midY, `ANNIHILATION! +${pts}`, '#38f9d7');
          } else {
            // Low speed -> Merge (speed halved)
            const newSize = Math.min(5, a.size + 1) as MeteorSize;
            this.stats.merges++;
            toSpawn.push({
              size: newSize,
              x: midX,
              y: midY,
              vx: comVx * 0.5,
              vy: comVy * 0.5,
            });
            this.shockwaves.push({
              x: midX,
              y: midY,
              radius: a.radius * 1.4,
              maxRadius: METEOR_SPECS[newSize].radius * 1.4,
              color: 0xf97316,
              alpha: 0.85,
              lineWidth: 3,
            });
            this.spawnFloatingText(midX, midY, 'MERGED...', '#fb923c');
          }
          break;
        }

        // Rule 3: Different sizes (both >= 2)
        toRemove.add(a.id);
        toRemove.add(b.id);
        const big = a.size > b.size ? a : b;
        const small = a.size > b.size ? b : a;

        if (relSpeed >= DIFF_SIZE_HIGH_SPEED) {
          // High speed -> Shatter completely into multiple small/smallest pieces
          const pts = METEOR_SPECS[big.size].baseScore + METEOR_SPECS[small.size].baseScore;
          this.score += pts;
          this.stats.shatters++;
          this.hitstopTimer = 0.03;
          this.cameras.main.shake(90, 0.0035);

          const count = Math.min(6, big.size + small.size - 1);
          const baseAngle = Math.atan2(dy, dx);
          for (let k = 0; k < count; k++) {
            const ang = baseAngle + (k / count) * Math.PI * 2 + Phaser.Math.FloatBetween(-0.25, 0.25);
            const fragSize: MeteorSize = k < 2 && big.size >= 4 ? 2 : 1;
            const burstSpeed = Phaser.Math.FloatBetween(70, 145);
            const offset = METEOR_SPECS[fragSize].radius + 10;
            toSpawn.push({
              size: fragSize,
              x: midX + Math.cos(ang) * offset,
              y: midY + Math.sin(ang) * offset,
              vx: comVx * 0.75 + Math.cos(ang) * burstSpeed,
              vy: comVy * 0.75 + Math.sin(ang) * burstSpeed,
            });
          }

          this.shockwaves.push({
            x: midX,
            y: midY,
            radius: 8,
            maxRadius: big.radius * 2.6,
            color: 0xfef08a,
            alpha: 0.95,
            lineWidth: 3,
          });
          this.spawnBurst(midX, midY, 0xfef08a, 18);
          this.spawnFloatingText(midX, midY, `SHATTER! +${pts}`, '#fef08a');
        } else if (relSpeed >= DIFF_SIZE_MED_SPEED) {
          // Medium speed -> Smaller vanishes (chipped), larger splits into 2 smaller pieces
          const pts = Math.round(METEOR_SPECS[small.size].baseScore * 1.5);
          this.score += pts;
          this.stats.fractures++;

          const fragSize = Math.max(1, big.size - 1) as MeteorSize;
          const impactAngle = Math.atan2(dy, dx);
          for (const side of [-1, 1]) {
            const ang = impactAngle + side * (Math.PI / 2) + Phaser.Math.FloatBetween(-0.2, 0.2);
            const splitSpeed = Phaser.Math.FloatBetween(55, 95);
            const offset = METEOR_SPECS[fragSize].radius + 8;
            toSpawn.push({
              size: fragSize,
              x: big.x + Math.cos(ang) * offset,
              y: big.y + Math.sin(ang) * offset,
              vx: comVx * 0.85 + Math.cos(ang) * splitSpeed,
              vy: comVy * 0.85 + Math.sin(ang) * splitSpeed,
            });
          }

          this.shockwaves.push({
            x: midX,
            y: midY,
            radius: 8,
            maxRadius: big.radius * 1.9,
            color: 0xfbbf24,
            alpha: 0.85,
            lineWidth: 2.5,
          });
          this.spawnBurst(midX, midY, 0xfbbf24, 14);
          this.spawnFloatingText(midX, midY, `FRACTURE! +${pts}`, '#fbbf24');
        } else {
          // Low speed -> Merge into a larger meteor
          const newSize = Math.min(5, big.size + 1) as MeteorSize;
          this.stats.merges++;
          toSpawn.push({
            size: newSize,
            x: (big.x * big.mass + small.x * small.mass) / totalMass,
            y: (big.y * big.mass + small.y * small.mass) / totalMass,
            vx: comVx * 0.65,
            vy: comVy * 0.65,
          });
          this.shockwaves.push({
            x: midX,
            y: midY,
            radius: big.radius,
            maxRadius: METEOR_SPECS[newSize].radius * 1.35,
            color: 0xf97316,
            alpha: 0.85,
            lineWidth: 3,
          });
          this.spawnFloatingText(midX, midY, '融合...', '#fb923c');
        }
        break;
      }
    }

    if (toRemove.size > 0) {
      this.meteors = this.meteors.filter((m) => {
        if (toRemove.has(m.id)) {
          m.sprite.destroy();
          return false;
        }
        return true;
      });
    }

    for (const item of toSpawn) {
      this.createMeteor(item.size, item.x, item.y, item.vx, item.vy, SPAWN_GRACE_TIME);
    }
  }

  private handleEarthCollisions(): void {
    const surviving: Meteor[] = [];
    for (const m of this.meteors) {
      const dist = Phaser.Math.Distance.Between(m.x, m.y, CENTER_X, CENTER_Y);
      if (dist <= EARTH_RADIUS + m.radius) {
        const speed = Math.hypot(m.vx, m.vy);
        const damage = Math.max(2, Math.round(m.mass * (0.7 + speed / 150)));
        this.earthHp = Math.max(0, this.earthHp - damage);

        this.cameras.main.shake(180, Math.min(0.015, 0.004 + damage * 0.0004));
        this.earthGlobe.setTint(0xff6b6b);
        this.time.delayedCall(140, () => {
          if (!this.gameOver) this.earthGlobe.clearTint();
        });

        this.spawnBurst(m.x, m.y, 0xff5252, 18);
        this.shockwaves.push({
          x: m.x,
          y: m.y,
          radius: 8,
          maxRadius: m.radius * 2.6,
          color: 0xff5252,
          alpha: 0.95,
          lineWidth: 3,
        });
        this.spawnFloatingText(m.x, m.y, `-${damage} HP`, '#ff6b6b');
        m.sprite.destroy();

        if (this.earthHp <= 0 && !this.gameOver) {
          this.triggerGameOver();
        }
      } else {
        surviving.push(m);
      }
    }
    this.meteors = surviving;
  }

  private triggerGameOver(): void {
    this.gameOver = true;
    this.gameOverPhase = 'dying';
    this.gameOverSequenceTimer = 0;
    this.isCharging = false;
    this.chargeAmount = 0;

    this.stopBgm();
    this.earthGlobe.clearTint();
    this.cameras.main.shake(450, 0.012);
    this.shockwaves.push({
      x: CENTER_X,
      y: CENTER_Y,
      radius: EARTH_RADIUS * 0.8,
      maxRadius: EARTH_RADIUS * 4.5,
      color: 0xff3b30,
      alpha: 1,
      lineWidth: 5,
    });
    this.spawnBurst(CENTER_X, CENTER_Y, 0xff5252, 32);
  }

  private updateGameOverSequence(dt: number): void {
    if (this.gameOverPhase === 'dying') {
      this.gameOverSequenceTimer += dt;
      const burnPeakTime = 1.2;
      const coolDuration = GAMEOVER_SEQUENCE_DURATION - burnPeakTime;

      let burn = 0;
      let desaturate = 0;
      let rotFactor = 0;

      if (this.gameOverSequenceTimer < burnPeakTime) {
        const p = this.gameOverSequenceTimer / burnPeakTime;
        burn = Math.sin(p * (Math.PI / 2));
        desaturate = 0;
        rotFactor = Math.max(0.2, 1 - p * 0.8);
      } else {
        const p = Math.min(1, (this.gameOverSequenceTimer - burnPeakTime) / coolDuration);
        burn = 1 - p;
        desaturate = p;
        rotFactor = Math.max(0, 0.2 * (1 - p));
      }

      this.earthGlobe.setCollapseVisual(burn, desaturate);
      this.earthGlobe.update(dt, rotFactor);
      this.updateEffects(dt);
      this.renderEffects();

      if (this.gameOverSequenceTimer >= GAMEOVER_SEQUENCE_DURATION) {
        this.showGameOverOverlay();
      }
      return;
    }

    if (this.gameOverPhase === 'shown') {
      this.gameOverInputDelay = Math.max(0, this.gameOverInputDelay - dt);
      if (
        this.gameOverInputDelay <= 0 &&
        (Phaser.Input.Keyboard.JustDown(this.keys.r) ||
          Phaser.Input.Keyboard.JustDown(this.keys.enter))
      ) {
        this.scene.start('TitleScene');
      }
    }
  }

  private showGameOverOverlay(): void {
    this.gameOverPhase = 'shown';
    this.gameOverInputDelay = 0.4;
    this.earthGlobe.setCollapseVisual(0, 1);

    const secs = Math.floor(this.elapsedTime);
    this.gameOverDetailText.setText(
      [
        `SCORE: ${this.score}   TIME: ${secs}s   CYCLE ${this.cycle} - LV ${this.level}`,
        `ANNIHILATIONS: ${this.stats.annihilations}   SHATTERS: ${this.stats.shatters}   FRACTURES: ${this.stats.fractures}`,
        `DEFLECTED: ${this.stats.deflected}   MERGES: ${this.stats.merges}`,
      ].join('\n')
    );

    this.gameOverContainer.setAlpha(0).setVisible(true);
    this.tweens.add({
      targets: this.gameOverContainer,
      alpha: 1,
      duration: 450,
      ease: 'Sine.easeOut',
    });

    if (this.cache.audio.exists(BGM_GAMEOVER.key)) {
      this.stopBgm();
      this.currentBgmKey = BGM_GAMEOVER.key;
      const goSound = this.sound.add(BGM_GAMEOVER.key, { loop: true, volume: BGM_VOLUME });
      this.bgm = goSound;
      goSound.play();
    }
  }

  private spawnBurst(x: number, y: number, color: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const a = Phaser.Math.FloatBetween(0, Math.PI * 2);
      const speed = Phaser.Math.FloatBetween(40, 210);
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        radius: Phaser.Math.FloatBetween(1.8, 4.2),
        color,
        age: 0,
        lifetime: Phaser.Math.FloatBetween(0.25, 0.55),
      });
    }
  }

  private spawnFloatingText(x: number, y: number, msg: string, color: string): void {
    const txt = this.add
      .text(x, y, msg, {
        fontFamily: 'sans-serif',
        fontSize: '15px',
        fontStyle: 'bold',
        color,
        stroke: '#060914',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(12);

    this.tweens.add({
      targets: txt,
      y: y - 34,
      alpha: 0,
      duration: 750,
      ease: 'Cubic.easeOut',
      onComplete: () => txt.destroy(),
    });
  }

  private updateEffects(dt: number): void {
    for (const sw of this.shockwaves) {
      sw.radius += (sw.maxRadius - sw.radius) * Math.min(1, dt * 11);
      sw.alpha -= dt * 2.4;
    }
    this.shockwaves = this.shockwaves.filter((s) => s.alpha > 0.02);

    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.96;
      p.vy *= 0.96;
      p.age += dt;
    }
    this.particles = this.particles.filter((p) => p.age < p.lifetime);
  }

  private renderEffects(): void {
    const fx = this.fxGraphics;
    fx.clear();

    // Meteor speed aura + giant meteor threat ring + direct Earth-hit trajectory warning
    for (const m of this.meteors) {
      const speed = Math.hypot(m.vx, m.vy);
      if (speed > 1) {
        const ux = m.vx / speed;
        const uy = m.vy / speed;
        const toEarthX = CENTER_X - m.x;
        const toEarthY = CENTER_Y - m.y;
        const proj = toEarthX * ux + toEarthY * uy;
        if (proj > 0) {
          const perpDist = Math.abs(toEarthX * uy - toEarthY * ux);
          if (perpDist <= EARTH_RADIUS + m.radius) {
            const distToEarth = Math.hypot(toEarthX, toEarthY);
            const proximity = Phaser.Math.Clamp(1 - distToEarth / PLAYFIELD_RADIUS, 0, 1);
            const warnAlpha = 0.48 + proximity * 0.42;
            const warnColor = m.size === GIANT_METEOR_SIZE ? 0xff3b30 : 0xff5c5c;
            const lineLen = Math.min(140, Math.max(0, proj - EARTH_RADIUS));
            const startOffset = m.radius + 5;
            if (lineLen > startOffset + 6) {
              fx.lineStyle(m.size === GIANT_METEOR_SIZE ? 3.6 : 2.6, warnColor, warnAlpha);
              // Clear dashed trajectory warning toward Earth
              const dash = 12;
              const gap = 8;
              for (let d = startOffset; d < lineLen; d += dash + gap) {
                const dEnd = Math.min(d + dash, lineLen);
                fx.beginPath();
                fx.moveTo(m.x + ux * d, m.y + uy * d);
                fx.lineTo(m.x + ux * dEnd, m.y + uy * dEnd);
                fx.strokePath();
              }
            }
          }
        }
      }

      if (m.size === GIANT_METEOR_SIZE) {
        fx.lineStyle(2.5, 0xff5252, 0.55);
        fx.strokeCircle(m.x, m.y, m.radius + 6);
      }
      if (speed >= SAME_SIZE_ANNIHILATE_SPEED) {
        fx.lineStyle(2, 0x38f9d7, 0.6);
        fx.strokeCircle(m.x, m.y, m.radius + 4);
      } else if (speed >= DIFF_SIZE_MED_SPEED) {
        fx.lineStyle(1.5, 0xfef08a, 0.35);
        fx.strokeCircle(m.x, m.y, m.radius + 3);
      }
    }

    // Knock shots (parenthesis arc shape)
    for (const shot of this.knockShots) {
      const arcCenterX = shot.x - Math.cos(shot.angle) * (shot.arcRadius * 0.55);
      const arcCenterY = shot.y - Math.sin(shot.angle) * (shot.arcRadius * 0.55);
      const color = shot.charge >= 0.75 ? 0x38f9d7 : 0x4fd1ff;
      const width = 4 + shot.charge * 5;

      // Outer glow arc
      fx.lineStyle(width + 6, color, 0.22);
      fx.beginPath();
      fx.arc(
        arcCenterX,
        arcCenterY,
        shot.arcRadius,
        shot.angle - KNOCK_ARC_HALF_ANGLE,
        shot.angle + KNOCK_ARC_HALF_ANGLE
      );
      fx.strokePath();

      // Core parenthesis arc
      fx.lineStyle(width, color, 0.95);
      fx.beginPath();
      fx.arc(
        arcCenterX,
        arcCenterY,
        shot.arcRadius,
        shot.angle - KNOCK_ARC_HALF_ANGLE,
        shot.angle + KNOCK_ARC_HALF_ANGLE
      );
      fx.strokePath();
    }

    // Earth Shot omnidirectional full-power wave
    for (const wave of this.earthWaves) {
      const progress = (wave.radius - EARTH_RADIUS) / (wave.maxRadius - EARTH_RADIUS);
      const alpha = Phaser.Math.Clamp(1 - progress * 0.75, 0.15, 1);
      fx.lineStyle(16, 0x38f9d7, alpha * 0.25);
      fx.strokeCircle(CENTER_X, CENTER_Y, wave.radius);
      fx.lineStyle(6, 0x66f0ff, alpha * 0.9);
      fx.strokeCircle(CENTER_X, CENTER_Y, wave.radius);
      fx.lineStyle(2, 0xffffff, alpha);
      fx.strokeCircle(CENTER_X, CENTER_Y, wave.radius);
    }

    // Shockwaves
    for (const sw of this.shockwaves) {
      fx.lineStyle(sw.lineWidth, sw.color, sw.alpha);
      fx.strokeCircle(sw.x, sw.y, sw.radius);
    }

    // Particles
    for (const p of this.particles) {
      const alpha = 1 - p.age / p.lifetime;
      fx.fillStyle(p.color, alpha);
      fx.fillCircle(p.x, p.y, p.radius);
    }

    // Overlay: Earth HP ring + Ship aim line + Charge/Cooldown gauge
    const ov = this.overlayGraphics;
    ov.clear();

    // Earth HP arc
    const hpRatio = this.earthHp / EARTH_MAX_HP;
    const hpColor = hpRatio > 0.5 ? 0x38bdf8 : hpRatio > 0.25 ? 0xfbbf24 : 0xff5252;
    ov.lineStyle(4, hpColor, 0.85);
    ov.beginPath();
    ov.arc(
      CENTER_X,
      CENTER_Y,
      EARTH_RADIUS + 14,
      -Math.PI / 2,
      -Math.PI / 2 + Math.PI * 2 * hpRatio
    );
    ov.strokePath();

    // Ship aim preview line
    const fireAngle = this.orbitAngle;
    const aimLen = this.isCharging ? 65 + this.chargeAmount * 95 : 55;
    const startX = this.shipSprite.x + Math.cos(fireAngle) * 18;
    const startY = this.shipSprite.y + Math.sin(fireAngle) * 18;
    const endX = this.shipSprite.x + Math.cos(fireAngle) * aimLen;
    const endY = this.shipSprite.y + Math.sin(fireAngle) * aimLen;

    const aimColor = this.isCharging
      ? this.chargeAmount >= 0.98
        ? 0x38f9d7
        : 0x60a5fa
      : 0x60a5fa;
    ov.lineStyle(this.isCharging ? 2.5 : 1.5, aimColor, this.isCharging ? 0.85 : 0.35);
    ov.beginPath();
    ov.moveTo(startX, startY);
    ov.lineTo(endX, endY);
    ov.strokePath();

    // Charge arc around ship
    if (this.isCharging) {
      const chargeColor = this.chargeAmount >= 0.98 ? 0x38f9d7 : 0x4fd1ff;
      ov.lineStyle(4, chargeColor, 0.95);
      ov.beginPath();
      ov.arc(
        this.shipSprite.x,
        this.shipSprite.y,
        29,
        fireAngle - Math.PI * this.chargeAmount,
        fireAngle + Math.PI * this.chargeAmount
      );
      ov.strokePath();
    } else if (this.cooldownTimer > 0) {
      const cdRatio = 1 - this.cooldownTimer / KNOCK_COOLDOWN;
      ov.lineStyle(2.5, 0x64748b, 0.7);
      ov.beginPath();
      ov.arc(
        this.shipSprite.x,
        this.shipSprite.y,
        29,
        -Math.PI / 2,
        -Math.PI / 2 + Math.PI * 2 * cdRatio
      );
      ov.strokePath();
    }
  }

  private updateHud(): void {
    this.scoreText.setText(`SCORE: ${this.score}`);
    this.hpText.setText(`EARTH HP: ${this.earthHp} / ${EARTH_MAX_HP}`);
    const filled = '●'.repeat(this.earthShotAmmo);
    const empty = '○'.repeat(Math.max(0, EARTH_SHOT_MAX_AMMO - this.earthShotAmmo));
    this.earthShotText.setColor(this.earthShotAmmo > 0 ? '#38f9d7' : '#64748b');
    const bonusSuffix =
      EARTH_SHOT_ANNIHILATIONS_PER_BONUS > 1
        ? `  [NEXT: ${this.stats.playerAnnihilations % EARTH_SHOT_ANNIHILATIONS_PER_BONUS}/${EARTH_SHOT_ANNIHILATIONS_PER_BONUS}]`
        : '  [+1 ON KNOCK ANNIHILATION]';
    this.earthShotText.setText(
      `EARTH PULSE: ${filled}${empty} (${this.earthShotAmmo}/${EARTH_SHOT_MAX_AMMO})${bonusSuffix}`
    );
    const secs = Math.floor(this.elapsedTime);
    const nextLvSec = Math.max(1, Math.ceil(WAVE_LEVEL_DURATION - this.levelElapsed));
    this.statusText.setText(
      `CYCLE ${this.cycle}  LV ${this.level}/${WAVE_MAX_LEVEL}  (NEXT: ${nextLvSec}s)\nTIME: ${secs}s  ANNIH: ${this.stats.annihilations}  SHATTER: ${this.stats.shatters}  FRACT: ${this.stats.fractures}`
    );
  }
}
