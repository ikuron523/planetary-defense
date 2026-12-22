import Phaser from 'phaser';
import { EARTH_ROTATION_SPEED } from './config';

const EARTH_SHADER_KEY = 'EarthGlobeShader';

const EARTH_FRAGMENT_SHADER = `
precision mediump float;

uniform vec2 resolution;
uniform sampler2D iChannel0;
uniform float uRotation;
uniform vec3 uTint;
uniform float uBurn;
uniform float uDesaturate;

varying vec2 fragCoord;

const float PI = 3.14159265359;
const float GLOBE_RATIO = 0.78;
const float AXIAL_TILT = -0.18;

void main() {
  vec2 p = (fragCoord / resolution.xy) * 2.0 - 1.0;
  vec2 sp = p / GLOBE_RATIO;
  float r = length(sp);

  // Luminous outer atmosphere halo (shifts to fiery red on burn, faint gray when dead)
  if (r > 1.0) {
    float halo = exp(-(r - 1.0) * 5.2) * (0.78 * (1.0 - uDesaturate * 0.65) + uBurn * 0.35);
    float edgeFade = 1.0 - smoothstep(1.18, 1.28, r);
    float a = halo * edgeFade;
    vec3 baseGlow = mix(vec3(0.30, 0.74, 1.0), vec3(0.45, 0.47, 0.50), uDesaturate);
    vec3 glowCol = mix(baseGlow, vec3(1.0, 0.16, 0.06), uBurn) * uTint;
    gl_FragColor = vec4(glowCol * a, a);
    return;
  }

  float z = sqrt(max(0.0, 1.0 - r * r));
  vec3 n = vec3(sp.x, sp.y, z);

  // Apply gentle axial tilt around Z axis
  float ct = cos(AXIAL_TILT);
  float st = sin(AXIAL_TILT);
  vec3 nt = vec3(n.x * ct - n.y * st, n.x * st + n.y * ct, n.z);

  // Equirectangular projection (Phaser uploads textures with v=0 at top / North Pole)
  float lon = atan(nt.x, nt.z);
  float lat = asin(clamp(nt.y, -1.0, 1.0));
  float u = fract(lon / (2.0 * PI) + 0.5 - uRotation);
  float v = 0.5 - lat / PI;

  vec3 texCol = texture2D(iChannel0, vec2(u, v)).rgb;

  // Lift brightness and gentle vibrance so oceans & continents pop like a blue jewel
  float luma = dot(texCol, vec3(0.299, 0.587, 0.114));
  texCol = mix(vec3(luma), texCol, 1.22);
  texCol = pow(max(texCol, vec3(0.0)), vec3(0.86)) * 1.18;

  // Bright, luminous 3D lighting with subtle jewel-like specular sheen
  vec3 lightDir = normalize(vec3(-0.38, 0.34, 0.86));
  vec3 viewDir = vec3(0.0, 0.0, 1.0);
  vec3 halfVec = normalize(lightDir + viewDir);
  float diff = max(dot(n, lightDir), 0.0);
  float shade = 0.50 + 0.78 * pow(diff, 0.72);
  float spec = pow(max(dot(n, halfVec), 0.0), 18.0) * 0.22 * (1.0 - uDesaturate);
  vec3 col = texCol * shade + vec3(0.75, 0.90, 1.0) * spec;

  // Radiant Fresnel atmosphere rim highlight
  float rim = pow(1.0 - z, 2.6);
  vec3 rimColor = mix(vec3(0.32, 0.78, 1.0), vec3(0.45, 0.46, 0.48), uDesaturate);
  col += rimColor * rim * (0.72 + 0.45 * diff) * (1.0 - uDesaturate * 0.6);

  // Desaturate into lifeless ash-gray planet
  float gray = dot(col, vec3(0.299, 0.587, 0.114)) * 0.62;
  col = mix(col, vec3(gray), uDesaturate);

  // Fiery crimson burn overlay during collapse
  vec3 burnCol = vec3(1.15, 0.14 + 0.22 * diff, 0.04) * (0.75 + 0.45 * shade) + vec3(1.0, 0.25, 0.08) * rim * 0.8;
  col = mix(col, burnCol, uBurn);

  // Apply damage / special weapon tint
  col = min(col, vec3(1.28)) * uTint;

  // Anti-aliased sphere edge blended with atmosphere
  float alpha = 1.0 - smoothstep(0.975, 1.0, r);
  gl_FragColor = vec4(col * alpha, alpha);
}
`;

export class EarthGlobe {
  private shader: Phaser.GameObjects.Shader | null = null;
  private fallbackSprite: Phaser.GameObjects.Image | null = null;
  private rotation = 0.25; // start showing Eurasia / Pacific nicely

  constructor(scene: Phaser.Scene, x: number, y: number, radius: number, depth = 2) {
    const canUseShader =
      scene.game.renderer.type === Phaser.WEBGL && scene.textures.exists('earth-map');

    if (canUseShader) {
      const quadSize = Math.ceil((radius * 2) / 0.78);
      const baseShader = new Phaser.Display.BaseShader(
        EARTH_SHADER_KEY,
        EARTH_FRAGMENT_SHADER,
        undefined,
        {
          uRotation: { type: '1f', value: this.rotation },
          uTint: { type: '3f', value: { x: 1, y: 1, z: 1 } },
          uBurn: { type: '1f', value: 0 },
          uDesaturate: { type: '1f', value: 0 },
        }
      );
      this.shader = scene.add
        .shader(baseShader, x, y, quadSize, quadSize, ['earth-map'])
        .setDepth(depth);
    } else {
      this.fallbackSprite = scene.add.image(x, y, 'earth').setDepth(depth);
    }
  }

  update(dt: number, speedMultiplier = 1): void {
    this.rotation = (this.rotation + EARTH_ROTATION_SPEED * speedMultiplier * dt) % 1;
    if (this.shader) {
      this.shader.setUniform('uRotation.value', this.rotation);
    } else if (this.fallbackSprite) {
      this.fallbackSprite.rotation += 0.25 * speedMultiplier * dt;
    }
  }

  setTint(hexColor: number): void {
    if (this.shader) {
      const r = ((hexColor >> 16) & 0xff) / 255;
      const g = ((hexColor >> 8) & 0xff) / 255;
      const b = (hexColor & 0xff) / 255;
      this.shader.setUniform('uTint.value', { x: r, y: g, z: b });
    } else if (this.fallbackSprite) {
      this.fallbackSprite.setTint(hexColor);
    }
  }

  clearTint(): void {
    if (this.shader) {
      this.shader.setUniform('uTint.value', { x: 1, y: 1, z: 1 });
    } else if (this.fallbackSprite) {
      this.fallbackSprite.clearTint();
    }
  }

  setCollapseVisual(burn: number, desaturate: number): void {
    const b = Phaser.Math.Clamp(burn, 0, 1);
    const d = Phaser.Math.Clamp(desaturate, 0, 1);
    if (this.shader) {
      this.shader.setUniform('uBurn.value', b);
      this.shader.setUniform('uDesaturate.value', d);
    } else if (this.fallbackSprite) {
      if (b > 0.3) this.fallbackSprite.setTint(0xff3b30);
      else if (d > 0.3) this.fallbackSprite.setTint(0x6b7280);
      else this.fallbackSprite.clearTint();
    }
  }

  resetVisual(): void {
    this.clearTint();
    this.setCollapseVisual(0, 0);
  }
}
