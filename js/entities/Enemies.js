// =============================================================================
// Enemies.js — Goomba, Koopa, and Shell
//
// Each enemy is a Phaser Arcade sprite subclass. GameScene calls tick() on
// every enemy each frame; the scene (not the enemy) decides what happens
// when Mario touches one, because that depends on Mario's state too.
//
// Usage:
//   const g = new Goomba(scene, x, y);
//   scene.enemies.add(g);          // physics group handles tile collisions
//   g.tick(scene.layer, scene.cameras.main);
// =============================================================================

class Enemy extends Phaser.Physics.Arcade.Sprite {
  constructor(scene, x, y, texture, scale) {
    super(scene, x, y, texture);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setScale(scale);

    this.dir = -1;              // -1 = left, 1 = right. Start walking toward Mario.
    this.speed = 50;
    this.turnsAtLedges = true;  // kid-friendly: walkers stay on their platform
    this.facesRight = false;    // true if the source art faces right
    this.awake = false;         // enemies wait off-screen until the camera reaches them
    this.dead = false;
  }

  tick(layer, camera) {
    if (this.dead || !this.body) return;

    // Sleep until just before scrolling into view, so the level plays the
    // same way no matter how long Mario dawdles at the start.
    if (!this.awake) {
      if (this.x > camera.scrollX + camera.width + 64) return;
      this.awake = true;
    }

    // Reverse when walking into a wall or pipe
    if (this.body.blocked.left)  this.dir = 1;
    if (this.body.blocked.right) this.dir = -1;

    // Reverse at a ledge: look at the tile just ahead of our front foot
    if (this.turnsAtLedges && this.body.blocked.down) {
      const aheadX = this.dir > 0 ? this.body.right + 2 : this.body.left - 2;
      const below = layer.getTileAtWorldXY(aheadX, this.body.bottom + 4);
      if (!below || !below.collides) this.dir *= -1;
    }

    this.setVelocityX(this.dir * this.speed);
    this.setFlipX(this.facesRight ? this.dir < 0 : this.dir > 0);

    if (this.y > LEVEL_HEIGHT + 64) this.destroy(); // fell into a pit
  }

  // Called when two walkers bump into each other
  turnAwayFrom(other) {
    this.dir = this.x < other.x ? -1 : 1;
  }
}

// -----------------------------------------------------------------------------
class Goomba extends Enemy {
  constructor(scene, x, y) {
    super(scene, x, y, 'goomba', 0.16);   // 200×245 → ~32×39
    this.body.setSize(170, 225).setOffset(15, 20);
    this.kind = 'goomba';
  }

  // Flatten, then disappear. Body is disabled so it can't hurt Mario mid-squash.
  squash() {
    this.dead = true;
    this.body.enable = false;
    this.setOrigin(0.5, 1).setY(this.y + this.displayHeight / 2); // squash toward the feet
    this.scene.tweens.add({ targets: this, scaleY: 0.04, duration: 100 });
    this.scene.time.delayedCall(400, () => this.destroy());
  }
}

// -----------------------------------------------------------------------------
class Koopa extends Enemy {
  constructor(scene, x, y) {
    super(scene, x, y, 'koopa', 0.17);    // 200×253 → ~34×43
    this.body.setSize(140, 230).setOffset(30, 20);
    this.kind = 'koopa';
    this.facesRight = true;
    this.speed = 40;
  }
}

// -----------------------------------------------------------------------------
// A shell is either resting (idle) or sliding fast. A sliding shell bounces
// off walls and knocks out any enemy it touches, including Mario.
class Shell extends Enemy {
  constructor(scene, x, y) {
    super(scene, x, y, 'shell', 0.15);    // 200×177 → ~30×27
    this.body.setSize(190, 150).setOffset(5, 25);
    this.kind = 'shell';
    this.awake = true;
    this.turnsAtLedges = false;           // sliding shells fly off ledges
    this.speed = 0;
    this.kickedAt = 0;
  }

  get sliding() { return this.speed > 0; }

  kick(dir) {
    this.dir = dir;
    this.speed = 320;
    this.kickedAt = this.scene.time.now;
  }

  stop() {
    this.speed = 0;
  }

  tick(layer, camera) {
    if (this.dead || !this.body) return;
    // Bounce off walls with a clack
    if (this.sliding && (this.body.blocked.left || this.body.blocked.right)) SFX.shell();
    super.tick(layer, camera);
    // Shells far behind the camera are gone for good
    if (this.active && this.x < camera.scrollX - 400) this.destroy();
  }
}
