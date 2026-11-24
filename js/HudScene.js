// =============================================================================
// HudScene.js — On-screen HUD overlay
//
// Runs as a parallel scene on top of GameScene, with its own camera that
// never scrolls. It reads run state from the shared registry every frame,
// which avoids event listeners that would need cleanup on each restart.
// =============================================================================

class HudScene extends Phaser.Scene {
  constructor() {
    super({ key: 'HudScene' });
  }

  create() {
    const style = {
      fontFamily: 'monospace', fontSize: '20px', color: '#ffffff',
      stroke: '#000000', strokeThickness: 4,
    };

    // Top-left: lives
    this.livesText = this.add.text(16, 12, '', style);

    // Top-center: coin icon + count
    this.add.image(352, 24, 'tiles', T.COIN).setScale(0.8);
    this.coinText = this.add.text(370, 12, '', style);

    // Top-right: countdown clock
    this.timeText = this.add.text(784, 12, '', style).setOrigin(1, 0);

    // Center: combo callout, hidden until a stomp streak starts
    this.comboText = this.add.text(400, 70, '', { ...style, fontSize: '28px', color: '#ffdd00' })
      .setOrigin(0.5).setVisible(false);
    this._lastCombo = 0;

    // Bottom-right reminder of the toggle keys
    this.add.text(790, 470, 'M music  N night  P pause', {
      fontFamily: 'monospace', fontSize: '12px', color: '#ffffff', stroke: '#000000', strokeThickness: 3,
    }).setOrigin(1, 1).setAlpha(0.7);

    // ---- Pause ----
    // Handled here, not in GameScene: a paused scene stops receiving input,
    // so it could never hear the key to unpause itself.
    this.pausedText = this.add.text(400, 220, 'PAUSED', { ...style, fontSize: '40px' })
      .setOrigin(0.5).setVisible(false);
    this.input.keyboard.on('keydown-P', () => {
      const game = this.scene.get('GameScene');
      if (game.isDead || game.won) return;
      if (this.scene.isPaused('GameScene')) {
        this.scene.resume('GameScene');
        if (Music.sound) Music.sound.resume();
        this.pausedText.setVisible(false);
      } else {
        this.scene.pause('GameScene');
        if (Music.sound) Music.sound.pause();
        this.pausedText.setVisible(true);
      }
    });
  }

  update() {
    const reg = this.registry;
    this.livesText.setText(`MARIO x${reg.get('lives')}`);
    this.coinText.setText(`x${String(reg.get('coins')).padStart(2, '0')}`);

    // Clock turns red in the last 60 seconds as a "hurry up" warning
    const time = reg.get('time');
    this.timeText.setText(`TIME ${Math.max(0, time)}`);
    this.timeText.setColor(time <= 60 ? '#ff5555' : '#ffffff');

    // Pop the combo text whenever the streak grows past 1
    const combo = reg.get('combo');
    if (combo !== this._lastCombo) {
      this._lastCombo = combo;
      if (combo > 1) {
        this.comboText.setText(`COMBO x${combo}!`).setVisible(true).setScale(1.5);
        this.tweens.add({ targets: this.comboText, scale: 1, duration: 200, ease: 'Back.easeOut' });
      } else {
        this.comboText.setVisible(false);
      }
    }
  }
}
