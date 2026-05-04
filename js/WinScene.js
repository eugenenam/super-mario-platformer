// =============================================================================
// WinScene.js — Victory screen (stub for Phase 1)
//
// Phase 5 will display:
//   - "COURSE CLEAR!" header
//   - Stats: coins collected, enemies stomped, time
//   - Option to replay (restarts GameScene)
//
// Triggered from GameScene when Mario touches the door at the end of the level.
// =============================================================================

class WinScene extends Phaser.Scene {
  constructor() {
    super({ key: 'WinScene' });
  }

  create() {
    // Phase 5: build win screen here
    this.cameras.main.setBackgroundColor('#000000');
    this.add.text(400, 200, 'YOU WIN!', {
      fontSize: '48px',
      color:    '#ffffff',
      fontFamily: 'monospace',
    }).setOrigin(0.5);

    this.add.text(400, 280, 'Press any key to play again', {
      fontSize: '20px',
      color:    '#aaaaaa',
      fontFamily: 'monospace',
    }).setOrigin(0.5);

    // Any key press restarts the game
    this.input.keyboard.once('keydown', () => {
      this.scene.stop('HudScene');
      this.scene.start('GameScene');
    });
  }
}
