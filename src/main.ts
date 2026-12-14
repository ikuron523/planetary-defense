import Phaser from 'phaser';
import { GAME_SIZE } from './game/config';
import { GameScene } from './game/GameScene';
import { TitleScene } from './game/TitleScene';

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'app',
  width: GAME_SIZE,
  height: GAME_SIZE,
  backgroundColor: '#060914',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  scene: [TitleScene, GameScene],
};

new Phaser.Game(config);
