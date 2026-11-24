// =============================================================================
// GameScene.js — Main gameplay scene
//
// Owns the level, Mario, and everything he interacts with. Shared run state
// (coins, lives, time) lives in this.registry so HudScene can read it and so
// it survives this scene restarting after a death.
// =============================================================================

class GameScene extends Phaser.Scene {
  constructor() {
    super({ key: 'GameScene' });
  }

  // ---------------------------------------------------------------------------
  create() {
    // ---- World bounds ----
    // +100 lets Mario fall a little below the bottom edge before we react
    this.physics.world.setBounds(0, 0, LEVEL_WIDTH, LEVEL_HEIGHT + 100);
    this.cameras.main.setBackgroundColor('#5c94fc');

    // ---- Tilemap from the 2D LEVEL_DATA array ----
    const map = this.make.tilemap({ data: LEVEL_DATA, tileWidth: TILE_SIZE, tileHeight: TILE_SIZE });
    const tileset = map.addTilesetImage('tiles', 'tiles', TILE_SIZE, TILE_SIZE);
    this.layer = map.createLayer(0, tileset, 0, 0);

    // List solid tiles explicitly (rather than "everything except X") so that
    // tiles placed later with putTileAt() also collide.
    this.layer.setCollision([
      T.GROUND_TOP, T.GROUND_FILL, T.BRICK, T.QUESTION,
      T.PIPE_TL, T.PIPE_TR, T.PIPE_BL, T.PIPE_BR, T.DEPLETED,
    ]);

    // ---- Collectibles ----
    this._createCoins();

    // Question block contents, looked up by "tileX,tileY" when one is hit
    this.blockContents = {};
    QUESTION_BLOCKS.forEach(b => { this.blockContents[`${b.tileX},${b.tileY}`] = b.contains; });

    // ---- Player ----
    this.player = this.physics.add.sprite(64, 200, 'mario');
    this.player.setScale(0.178);          // 180×303 source → ~32×54 on screen
    this.player.body.setSize(120, 270);   // hitbox in unscaled source pixels
    this.player.body.setOffset(30, 33);
    this.physics.add.collider(this.player, this.layer);
    this.physics.add.overlap(this.player, this.coins, this._collectCoin, null, this);

    // ---- Camera ----
    this.cameras.main.setBounds(0, 0, LEVEL_WIDTH, LEVEL_HEIGHT);
    this.cameras.main.startFollow(this.player, true, 0.08, 0);
    this.cameras.main.setRoundPixels(true);

    // ---- Keyboard input ----
    this.cursors = this.input.keyboard.createCursorKeys();
    this.wasd = this.input.keyboard.addKeys('W,A,S,D');

    // ---- Tween handles for the pseudo-animation ----
    this.walkTween = null;
    this.idleTween = null;
    this._lastMoveState = null;

    // ---- Countdown clock ----
    this.registry.set('time', LEVEL_TIME);
    this.time.addEvent({ delay: 1000, loop: true, callback: this._tickClock, callbackScope: this });

    this.isDead = false;
    this.scene.launch('HudScene');
  }

  // ---------------------------------------------------------------------------
  update() {
    if (this.isDead) return;

    const { left, right, up, space } = this.cursors;
    const { A, D, W } = this.wasd;
    const goLeft  = left.isDown  || A.isDown;
    const goRight = right.isDown || D.isDown;
    const doJump  = Phaser.Input.Keyboard.JustDown(space)
                 || Phaser.Input.Keyboard.JustDown(up)
                 || Phaser.Input.Keyboard.JustDown(W);

    if (this.player.x < 16) this.player.setX(16);

    // ---- Horizontal movement ----
    if (goLeft) {
      this.player.setVelocityX(-PLAYER_SPEED);
      this.player.setFlipX(true);
    } else if (goRight) {
      this.player.setVelocityX(PLAYER_SPEED);
      this.player.setFlipX(false);
    } else {
      this.player.setVelocityX(0);
    }

    // ---- Jump ----
    const onGround = this.player.body.blocked.down;
    if (doJump && onGround) {
      this.player.setVelocityY(JUMP_VELOCITY);
      SFX.jump();
    }

    // ---- Head bump ----
    // blocked.up is only true on the frame Mario's head hits a solid tile
    if (this.player.body.blocked.up) this._checkHeadBump();

    this._updateAnimation(goLeft || goRight, onGround);

    // ---- Fell into a pit ----
    if (this.player.y > LEVEL_HEIGHT + 64) this._killPlayer();
  }

  // ===========================================================================
  // Coins
  // ===========================================================================

  // Replace every coin tile with a spinning sprite in a static physics group.
  // Sprites are easier to animate and overlap-test than tiles.
  _createCoins() {
    this.coins = this.physics.add.staticGroup();
    this.layer.forEachTile(tile => {
      if (tile.index !== T.COIN) return;
      const coin = this.coins.create(tile.getCenterX(), tile.getCenterY(), 'tiles', T.COIN);
      coin.body.setSize(20, 20); // the coin art is a ~20px circle inside a 32px tile
      this.layer.removeTileAt(tile.x, tile.y);
    });

    // Fake a 3D spin by squashing the sprites horizontally (visual only)
    this.tweens.add({
      targets: this.coins.getChildren(),
      scaleX: 0.3, duration: 400, ease: 'Sine.easeInOut', yoyo: true, repeat: -1,
    });
  }

  _collectCoin(player, coin) {
    coin.destroy();
    SFX.coin();
    this._addCoins(1);
  }

  // Every COINS_PER_LIFE coins converts into an extra life
  _addCoins(n) {
    let coins = this.registry.get('coins') + n;
    while (coins >= COINS_PER_LIFE) {
      coins -= COINS_PER_LIFE;
      this.registry.inc('lives', 1);
      SFX.oneUp();
    }
    this.registry.set('coins', coins);
  }

  // ===========================================================================
  // Blocks
  // ===========================================================================

  // Find the tile directly above Mario's head. Check the center first, then
  // each edge, so a block hit with the side of the head still counts.
  _checkHeadBump() {
    const body = this.player.body;
    const y = body.top - 4;
    const tile = [this.player.x, body.left + 3, body.right - 3]
      .map(x => this.layer.getTileAtWorldXY(x, y))
      .find(t => t && t.collides);
    if (tile) this._hitBlock(tile);
  }

  _hitBlock(tile) {
    if (tile.index === T.QUESTION) {
      const key = `${tile.x},${tile.y}`;
      const contents = this.blockContents[key] || 'coin';
      tile.index = T.DEPLETED;   // changing the index keeps its collision flags
      this._bumpTile(tile);
      SFX.question();
      this._spawnFromBlock(contents, tile);
    } else if (tile.index === T.BRICK) {
      this._bumpTile(tile);
      SFX.bump();
    }
  }

  // Tiles can't be tweened, so hide the tile and tween a look-alike sprite
  // up and back down, then show the real tile again.
  _bumpTile(tile) {
    tile.setVisible(false);
    const fake = this.add.image(tile.getCenterX(), tile.getCenterY(), 'tiles', tile.index);
    this.tweens.add({
      targets: fake, y: fake.y - 10, duration: 80, yoyo: true,
      onComplete: () => { fake.destroy(); tile.setVisible(true); },
    });
  }

  // What comes out of a question block. Mushroom and star arrive in a later phase.
  _spawnFromBlock(contents, tile) {
    this._popCoin(tile.getCenterX(), tile.pixelY);
  }

  // A coin that jumps out of a block and vanishes (collected immediately)
  _popCoin(x, y) {
    SFX.coin();
    this._addCoins(1);
    const coin = this.add.image(x, y - 16, 'tiles', T.COIN);
    this.tweens.add({
      targets: coin, y: y - 72, duration: 250, ease: 'Quad.easeOut', yoyo: true,
      onComplete: () => coin.destroy(),
    });
  }

  // ===========================================================================
  // Clock and death
  // ===========================================================================

  _tickClock() {
    if (this.isDead) return;
    const t = this.registry.get('time') - 1;
    this.registry.set('time', t);
    if (t <= 0) this._killPlayer();
  }

  // Placeholder: lives and the death animation arrive with enemies.
  _killPlayer() {
    this.player.setVelocity(0, 0);
    this.player.setPosition(64, 200);
  }

  // ===========================================================================
  // Pseudo-animation (tweens instead of sprite-sheet frames)
  // Only changes when the movement state changes, so tweens don't stack.
  // ===========================================================================
  _updateAnimation(moving, onGround) {
    const state = onGround ? (moving ? 'walk' : 'idle') : 'air';
    if (state === this._lastMoveState) return;
    this._lastMoveState = state;

    if (this.walkTween) { this.walkTween.stop(); this.walkTween = null; }
    if (this.idleTween) { this.idleTween.stop(); this.idleTween = null; }
    this.player.setRotation(0);

    if (state === 'walk') {
      this.walkTween = this.tweens.add({
        targets: this.player, rotation: 0.12, duration: 120,
        ease: 'Sine.easeInOut', yoyo: true, repeat: -1,
      });
    } else if (state === 'idle') {
      this.idleTween = this.tweens.add({
        targets: this.player, rotation: 0.04, duration: 800,
        ease: 'Sine.easeInOut', yoyo: true, repeat: -1,
      });
    } else {
      this.player.setRotation(0.15); // lean forward in the air
    }
  }
}
