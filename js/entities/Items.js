// =============================================================================
// Items.js — Power-ups that come out of question blocks
//
//   mushroom: slides along the ground, bounces off walls. Makes Mario big.
//   star:     bounces in big hops. Gives temporary invincibility.
//
// Usage (from GameScene):
//   const item = new PowerUp(scene, blockCenterX, blockCenterY, 'mushroom');
//   scene.items.add(item);   // add to the group FIRST (it resets body settings)
//   item.emerge(tile.pixelY);
// =============================================================================

class PowerUp extends Phaser.Physics.Arcade.Sprite {
  constructor(scene, x, y, kind) {
    super(scene, x, y, kind);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.kind = kind;

    if (kind === 'star') {
      this.setScale(0.14);              // 200×226 → ~28×32
      this.speed = 110;
    } else {
      this.setScale(0.15);              // 200×199 → ~30×30
      this.speed = 70;
    }
    this.dir = 1;
    this.ready = false;                 // true once fully out of the block
  }

  // Rise slowly out of the top of the block, drawn behind it (depth -1)
  // so it looks like it's coming out. Physics stays off until it's clear.
  emerge(blockTopY) {
    this.body.enable = false;
    this.setDepth(-1);
    this.scene.tweens.add({
      targets: this, y: blockTopY - this.displayHeight / 2, duration: 600,
      onComplete: () => {
        this.setDepth(0);
        this.body.enable = true;
        this.ready = true;
      },
    });
  }

  tick() {
    if (!this.ready || !this.body) return;

    if (this.body.blocked.left)  this.dir = 1;
    if (this.body.blocked.right) this.dir = -1;
    this.setVelocityX(this.dir * this.speed);

    // The star hops every time it lands
    if (this.kind === 'star' && this.body.blocked.down) this.setVelocityY(-380);

    if (this.y > LEVEL_HEIGHT + 64) this.destroy();
  }
}
