# Planetary Defense

A browser-based 2D arcade space defense game built with **Phaser 3**, **TypeScript**, and **Vite**.

Pilot an orbital defense ship around a rotating Earth, charge your **Knock Shot** to deflect incoming meteors, and slam meteors into each other like cosmic billiards to trigger chain **Annihilations**!

> **Play Online (GitHub Pages):**  
You can play the game here:
> [https://ikuron523.github.io/planetary-defense/](https://ikuron523.github.io/planetary-defense/)

An interactive **How to Play (Demo)** mode with live animated demonstrations is included directly on the title screen.

---

## Controls

| Key | Action |
| :--- | :--- |
| `←` / `→` or `A` / `D` | Move along Earth's circular orbit |
| `Space` (Hold & Release) | Charge and fire **Knock Shot** |
| `Enter` | Unleash **Earth Pulse** (360° shockwave) |
| `P` | Pause / Resume |
| `M` | Mute / Unmute audio |
| `R` | Restart game (or return to Title on Game Over) |

---

## Game Mechanics

### Overcharge Knock Shot
- Your defense ship fires a wide, crescent-shaped **Knock Shot** outward from Earth's orbit.
- **Quick tap** gently nudges a meteor's trajectory; **Full Charge** launches it at high speed.
- **Giant Meteors (Size 5, red ring)** cannot be halted without a **Full Charge** (partial shots can only slightly deflect their course).
- Meteors on a direct collision course with Earth display a **red dashed warning line**.

### Meteor-to-Meteor Collisions
- **Tiny Meteors (Size 1)**: Always vanish on collision with any meteor.
- **Same Size**:
  - **High Speed** → **Annihilation!** Both meteors vanish completely for high score.
  - **Low Speed** → **Merge** into a larger, slower meteor.
- **Different Sizes**:
  - **High Speed** → **Shatter** into multiple small fragments.
  - **Medium Speed** → **Fracture** (smaller vanishes, larger splits).
  - **Low Speed** → **Merge** into a larger meteor.

### Special Weapon: Earth Pulse
- Press `Enter` to fire a 360° full-power shockwave from Earth, repelling all meteors on screen (including Giant Meteors).
- Starts with **3** charges (max **5**).
- Triggering an **Annihilation** with your regular Knock Shot awards **+1 Earth Pulse** (accompanied by a notification sound).

### Waves & Cycles
- Levels advance every **30 seconds** (`Lv.1` → `Lv.6`), increasing meteor spawn rate, multi-meteor bursts, and max concurrent meteors.
- Clearing `Lv.6` starts the next **Cycle** (`Lv.1`), restores **+15 Earth HP**, and fades into the next BGM track — while giant meteor frequency, max speed, and Earth-targeting accuracy continue escalating permanently.

---

## Real-World Planetary Defense

Planetary defense isn't just science fiction — international organizations such as the European Space Agency (ESA) and NASA actively monitor Near-Earth Objects and develop kinetic deflection technologies to protect Earth.  
Learn more: [ESA — Asteroids and Planetary Defence](https://www.esa.int/articles/asteroids-and-planetary-defence)

---

## Development & Deployment

### Prerequisites
- Node.js (v18+ recommended)

### Local Development
```bash
npm install
npm run dev
```

### Production Build & Preview
```bash
npm run build
npm run preview
```

### Deploy to GitHub Pages
```bash
npm run deploy
```
This builds the project into `dist/` and publishes it to the `gh-pages` branch via [`gh-pages`](https://github.com/tschaub/gh-pages).

---

## Credits & License

- **Source Code**: Licensed under the **MIT License** (see [`LICENSE`](./LICENSE)).
- **Original Art & Audio Assets**: All image files (excluding `public/assets/earth-map.png`) and all audio files are original works created by the author without AI and dedicated under **CC0 1.0 Universal** (see [`LICENSE`](./LICENSE)).
- **Earth Texture (`public/assets/earth-map.png`)**: Derived from **NASA Visible Earth — Blue Marble** (Public Domain; see [`CREDITS.md`](./CREDITS.md)).
