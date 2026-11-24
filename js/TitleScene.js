// =============================================================================
// TitleScene.js — Start screen
//
// Besides looking nice, it solves a browser rule: audio can't start until
// the player interacts with the page. The "press any key" here is that
// interaction, so music can start the moment gameplay begins.
// =============================================================================

class TitleScene extends Phaser.Scene {
  constructor() {
    super({ key: 'TitleScene' });
  }

  create() {
    Music.stop();
    this.cameras.main.setBackgroundColor('#5c94fc');
    this.add.tileSprite(0, 260, 800, 220, 'farHills').setOrigin(0, 0);
    this.add.tileSprite(0, 320, 800, 160, 'hills').setOrigin(0, 0);
    this.add.tileSprite(0, 20, 800, 160, 'clouds').setOrigin(0, 0);

    const title = { fontFamily: 'monospace', fontStyle: 'bold', stroke: '#000000', strokeThickness: 8 };
    this.add.text(400, 90, 'SUPER MARIO', { ...title, fontSize: '56px', color: '#e52521' }).setOrigin(0.5);
    this.add.text(400, 150, 'PIPE', { ...title, fontSize: '44px', color: '#ffdd00' }).setOrigin(0.5);
    this.add.text(560, 150, 'v2.1', { fontFamily: 'monospace', fontSize: '16px', color: '#ffffff' }).setOrigin(0, 0.5);

    // Mario hopping in place
    const mario = this.add.image(400, 300, 'mario').setScale(0.24);
    this.tweens.add({ targets: mario, y: 270, duration: 400, ease: 'Quad.easeOut', yoyo: true, repeat: -1 });

    const small = { fontFamily: 'monospace', fontSize: '15px', color: '#ffffff', stroke: '#000000', strokeThickness: 4, align: 'center' };
    this.add.text(400, 400,
      'ARROWS / WASD move    SPACE jump    SHIFT run\nM music    N day/night    P pause', small).setOrigin(0.5);

    const prompt = this.add.text(400, 448, 'PRESS ANY KEY TO START', { ...small, fontSize: '22px', color: '#ffdd00' }).setOrigin(0.5);
    this.tweens.add({ targets: prompt, alpha: 0.2, duration: 500, yoyo: true, repeat: -1 });

    // Short delay so a key held from the previous screen doesn't skip this one
    this.time.delayedCall(400, () => {
      this.input.keyboard.once('keydown', () => {
        if (this.sound.context && this.sound.context.state === 'suspended') this.sound.context.resume();
        resetRunState(this.registry);
        playVoice(this, 'herewego');
        this.scene.start('GameScene');
      });
    });
  }
}
