// =============================================================================
// MovingPlatform.js — Lifts that travel back and forth along one axis
//
// The platform is an immovable physics body driven by velocity (not a tween).
// That matters: Arcade physics only knows a body is moving if it has
// velocity, and only then does it carry a rider along (via body.friction).
// A tweened platform would slide out from under Mario's feet.
//
// Usage (from GameScene):
//   const lift = new MovingPlatform(scene, MOVING_PLATFORMS[0]);
//   scene.platforms.add(lift);
//   lift.setup();             // after add(): the group resets body settings
//   lift.tick();              // every frame
// =============================================================================

class MovingPlatform extends Phaser.Physics.Arcade.Image {
  constructor(scene, cfg) {
    const x = cfg.tileX * TILE_SIZE + 48;  // texture is 96px wide (3 tiles)
    const y = cfg.tileY * TILE_SIZE + 8;   // 16px thick, top edge on the tile line
    super(scene, x, y, 'platform');
    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.axis = cfg.axis;
    this.speed = cfg.speed;
    const start = cfg.axis === 'x' ? x : y;
    const end = start + cfg.distance * TILE_SIZE;
    this.min = Math.min(start, end);
    this.max = Math.max(start, end);
    this.dir = Math.sign(cfg.distance);
  }

  setup() {
    this.body.setAllowGravity(false);
    this.body.setImmovable(true);
    // One-way platform: only the top surface is solid, so Mario can jump
    // up through it from below and land on top.
    this.body.checkCollision.down = false;
    this.body.checkCollision.left = false;
    this.body.checkCollision.right = false;
  }

  tick() {
    const pos = this.axis === 'x' ? this.x : this.y;
    if (pos >= this.max) this.dir = -1;
    else if (pos <= this.min) this.dir = 1;

    if (this.axis === 'x') this.setVelocity(this.dir * this.speed, 0);
    else this.setVelocity(0, this.dir * this.speed);
  }
}
