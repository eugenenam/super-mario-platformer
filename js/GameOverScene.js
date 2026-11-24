// =============================================================================
// GameOverScene.js — Shown when the last life is lost
// Any key returns to the title screen, which starts a brand-new run.
// =============================================================================

class GameOverScene extends Phaser.Scene {
  constructor() {
    super({ key: 'GameOverScene' });
  }

  create() {
    this.cameras.main.setBackgroundColor('#000000');
    this.add.text(400, 200, 'GAME OVER', {
      fontFamily: 'monospace', fontSize: '56px', color: '#ffffff',
    }).setOrigin(0.5);

    const prompt = this.add.text(400, 290, 'Press any key', {
      fontFamily: 'monospace', fontSize: '20px', color: '#aaaaaa',
    }).setOrigin(0.5).setAlpha(0);

    // Wait a moment before accepting input, so a key still held from
    // gameplay doesn't skip this screen instantly.
    this.time.delayedCall(1000, () => {
      this.tweens.add({ targets: prompt, alpha: 1, duration: 300 });
      this.input.keyboard.once('keydown', () => this.scene.start('TitleScene'));
    });
  }
}
