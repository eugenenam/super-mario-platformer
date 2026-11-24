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

    // ---- Parallax backdrops ----
    // Each layer is a screen-sized TileSprite pinned to the camera
    // (scrollFactor 0). In update() we slide its texture by a fraction of the
    // camera's scroll: smaller fraction = farther away.
    this.backdrops = [
      { key: 'nightSky', y: 0,   h: 240, factor: 0.05, drift: 0 },    // only visible at night
      { key: 'clouds',   y: 20,  h: 160, factor: 0.1,  drift: 0.15 },
      { key: 'farHills', y: 164, h: 220, factor: 0.2,  drift: 0 },
      { key: 'hills',    y: 224, h: 160, factor: 0.45, drift: 0 },
    ].map((b, i) => {
      const sprite = this.add.tileSprite(0, b.y, 800, b.h, b.key)
        .setOrigin(0, 0).setScrollFactor(0).setDepth(-10 + i);
      return { ...b, sprite, offset: 0 };
    });
    this._applyNight();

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

    // ---- Checkpoint flag ----
    const flagX = CHECKPOINT.tileX * TILE_SIZE + TILE_SIZE / 2;
    const flagY = this._surfaceRow(CHECKPOINT.tileX) * TILE_SIZE;
    const reached = this.registry.get('checkpoint');
    this.flag = this.add.image(flagX, flagY, reached ? 'flagOn' : 'flag').setOrigin(0.5, 1);

    // ---- Player ----
    // Start at the checkpoint if Mario already touched it this run
    const startX = reached ? flagX : 64;
    this.player = this.physics.add.sprite(startX, 200, 'mario');
    this.player.setScale(SMALL_SCALE);
    this.player.body.setSize(120, 270);   // hitbox in unscaled source pixels (scales with the sprite)
    this.player.body.setOffset(30, 33);
    this.physics.add.collider(this.player, this.layer);
    this.physics.add.overlap(this.player, this.coins, this._collectCoin, null, this);

    // ---- Enemies ----
    this._createEnemies(startX);

    // ---- Power-ups (spawned later from question blocks) ----
    this.items = this.physics.add.group();
    this.physics.add.collider(this.items, this.layer);
    this.physics.add.overlap(this.player, this.items, this._collectItem, null, this);

    // ---- Moving platforms ----
    this.platforms = this.physics.add.group();
    MOVING_PLATFORMS.forEach(cfg => {
      const lift = new MovingPlatform(this, cfg);
      this.platforms.add(lift);
      lift.setup();
    });
    // Arcade physics stops Mario falling through a lift but doesn't move him
    // with it. So remember which lift he's standing on, and update() adds the
    // lift's movement for this frame to Mario's position.
    this.ridingLift = null;
    this.physics.add.collider(this.player, this.platforms, (player, lift) => {
      if (player.body.touching.down) this.ridingLift = lift;
    });

    // ---- Yoshi (friendly cameo) and the exit door ----
    // Static bodies don't follow scale/origin changes until refreshBody()
    const yoshiX = YOSHI_POSITION.tileX * TILE_SIZE + TILE_SIZE / 2;
    this.yoshi = this.physics.add.staticImage(yoshiX, this._surfaceRow(YOSHI_POSITION.tileX) * TILE_SIZE, 'yoshi')
      .setScale(0.16).setOrigin(0.5, 1).refreshBody();
    this.tweens.add({ targets: this.yoshi, scaleY: 0.15, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.physics.add.overlap(this.player, this.yoshi, this._meetYoshi, null, this);

    const doorX = DOOR_POSITION.tileX * TILE_SIZE + TILE_SIZE / 2;
    this.door = this.physics.add.staticImage(doorX, this._surfaceRow(DOOR_POSITION.tileX) * TILE_SIZE, 'door')
      .setOrigin(0.5, 1).refreshBody();
    this.door.body.setSize(12, 60);  // narrow: Mario has to actually walk into it
    this.physics.add.overlap(this.player, this.door, this._win, null, this);

    // ---- Camera ----
    this.cameras.main.setBounds(0, 0, LEVEL_WIDTH, LEVEL_HEIGHT);
    this.cameras.main.startFollow(this.player, true, 0.08, 0);
    this.cameras.main.setRoundPixels(true);

    // ---- Keyboard input ----
    this.cursors = this.input.keyboard.createCursorKeys();
    this.wasd = this.input.keyboard.addKeys('W,A,S,D');
    this.runKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SHIFT);

    // ---- Toggles and easter egg ----
    this.input.keyboard.on('keydown-M', () => Music.toggle(this));
    this.input.keyboard.on('keydown-N', () => {
      this.registry.set('night', !this.registry.get('night'));
      this._applyNight();
    });
    // Konami code: ↑ ↑ ↓ ↓ ← → ← → B A  (Phaser has key-combo detection built in)
    this.input.keyboard.createCombo([38, 38, 40, 40, 37, 39, 37, 39, 66, 65], { resetOnMatch: true });
    this.input.keyboard.on('keycombomatch', () => {
      if (this.registry.get('konami') || this.isDead) return;
      this.registry.set('konami', true);
      this._addCoins(30);
      SFX.oneUp();
      this._floatText(this.player.x, this.player.y - 60, '+30 COINS!');
    });

    Music.play(this, 'bgm');

    // ---- Tween handles for the pseudo-animation ----
    this.walkTween = null;
    this.idleTween = null;
    this._lastMoveState = null;

    // ---- Countdown clock ----
    this.registry.set('time', LEVEL_TIME);
    this.time.addEvent({ delay: 1000, loop: true, callback: this._tickClock, callbackScope: this });

    this.isDead = false;
    this.won = false;
    this.invulnerable = false;   // brief blink after taking a hit
    this.isBig = false;
    this.starUntil = 0;          // scene time when star power runs out
    this.lastStompAt = -Infinity;
    this.registry.set('combo', 0);
    this.scene.launch('HudScene');
  }

  // ---------------------------------------------------------------------------
  update() {
    if (this.isDead || this.won) return;

    const { left, right, up, space } = this.cursors;
    const { A, D, W } = this.wasd;
    const goLeft  = left.isDown  || A.isDown;
    const goRight = right.isDown || D.isDown;
    const doJump  = Phaser.Input.Keyboard.JustDown(space)
                 || Phaser.Input.Keyboard.JustDown(up)
                 || Phaser.Input.Keyboard.JustDown(W);

    if (this.player.x < 16) this.player.setX(16);

    // Ride along with a lift. While Mario's feet are on (or within a few
    // pixels of) its top, move him by however far it moved this frame and
    // snap his feet to its surface. The snap matters when the lift turns
    // from rising to falling: without it Mario floats off for a moment.
    if (this.ridingLift) {
      const lift = this.ridingLift.body;
      const pb = this.player.body;
      const overX = pb.right > lift.left && pb.left < lift.right;
      const nearTop = Math.abs(pb.bottom - lift.top) < 6;
      if (overX && nearTop) {
        this.player.x += lift.deltaX();
        this.player.y += lift.top - pb.bottom;
        this.player.setVelocityY(lift.velocity.y);
      } else {
        this.ridingLift = null;  // jumped or walked off
      }
    }

    const body = this.player.body;
    // touching.down / ridingLift cover standing on a lift (a body, not a tile)
    const onGround = body.blocked.down || body.touching.down || !!this.ridingLift;

    // ---- Horizontal movement with momentum ----
    // Instead of snapping to full speed, close a fraction of the gap to the
    // target speed each frame. Smaller fraction in the air = less air control.
    const topSpeed = this.runKey.isDown ? RUN_SPEED : PLAYER_SPEED;
    const target = goLeft ? -topSpeed : goRight ? topSpeed : 0;
    let vx = body.velocity.x + (target - body.velocity.x) * (onGround ? GROUND_ACCEL : AIR_ACCEL);
    if (target === 0 && Math.abs(vx) < 5) vx = 0;  // settle instead of creeping forever
    this.player.setVelocityX(vx);
    if (goLeft) this.player.setFlipX(true);
    if (goRight) this.player.setFlipX(false);

    // ---- Jump ----
    if (doJump && onGround) {
      // A running start (above walking speed) earns a higher jump
      const boost = Math.abs(vx) > PLAYER_SPEED + 20 ? RUN_JUMP_BOOST : 0;
      this.player.setVelocityY(JUMP_VELOCITY + boost);
      this.jumping = true;
      this.ridingLift = null;
      SFX.jump();
    } else if (onGround) {
      this.jumping = false;
    }

    // Variable jump height: letting go of jump while rising cuts the jump
    // short. Only for jumps the player started, not stomp bounces.
    const jumpHeld = space.isDown || up.isDown || W.isDown;
    if (this.jumping && !jumpHeld && body.velocity.y < -150) this.player.setVelocityY(-150);

    // ---- Head bump ----
    // blocked.up is only true on the frame Mario's head hits a solid tile
    if (this.player.body.blocked.up) this._checkHeadBump();

    this._updateAnimation(goLeft || goRight, onGround);

    // ---- Enemies ----
    // Copy the list first: an enemy may destroy itself during its tick
    const cam = this.cameras.main;
    this.enemies.getChildren().slice().forEach(e => e.tick(this.layer, cam));
    this.items.getChildren().slice().forEach(i => i.tick());
    this.platforms.getChildren().forEach(p => p.tick());

    // ---- Parallax ----
    this.backdrops.forEach(b => {
      b.offset += b.drift;  // clouds also drift slowly on their own
      b.sprite.tilePositionX = cam.scrollX * b.factor + b.offset;
    });

    // ---- Star power: rainbow flash, slowing down in the last 2 seconds ----
    if (this.hasStar) {
      const left = this.starUntil - this.time.now;
      const speed = left < 2000 ? 8 : 3;          // frames per color
      this.player.setTint(STAR_COLORS[Math.floor(this.game.loop.frame / speed) % STAR_COLORS.length]);
    }

    // ---- Checkpoint ----
    if (!this.registry.get('checkpoint') && this.player.x >= this.flag.x) {
      this.registry.set('checkpoint', true);
      this.flag.setTexture('flagOn');
      SFX.checkpoint();
      this._floatText(this.flag.x, this.flag.y - 110, 'CHECKPOINT!');
    }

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
    this.registry.inc('totalCoins', n);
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
      if (this.isBig) {
        this._breakBrick(tile);
      } else {
        this._bumpTile(tile);
        SFX.bump();
      }
    } else {
      return; // ground, pipes, used blocks: nothing happens
    }

    // Classic trick: an enemy standing on a block you hit gets knocked out
    this.enemies.getChildren().slice().forEach(e => {
      if (e.dead || !e.body) return;
      const onTop = Math.abs(e.body.bottom - tile.pixelY) < 6;
      const above = e.body.right > tile.pixelX && e.body.left < tile.pixelX + TILE_SIZE;
      if (onTop && above) this._knockOut(e, tile.getCenterX());
    });
  }

  // Big Mario smashes bricks into four spinning chunks
  _breakBrick(tile) {
    const cx = tile.getCenterX();
    const cy = tile.getCenterY();
    this.layer.removeTileAt(tile.x, tile.y);
    SFX.breakBrick();
    [[-1, -1], [1, -1], [-1, 0], [1, 0]].forEach(([dx, dy]) => {
      const chunk = this.physics.add.image(cx + dx * 8, cy + dy * 8, 'tiles', T.BRICK).setScale(0.4);
      chunk.setVelocity(dx * 120, -350 + dy * -100).setAngularVelocity(dx * 400);
      this.time.delayedCall(1200, () => chunk.destroy());
    });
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

  // What comes out of a question block
  _spawnFromBlock(contents, tile) {
    if (contents === 'coin') {
      this._popCoin(tile.getCenterX(), tile.pixelY);
      return;
    }
    const item = new PowerUp(this, tile.getCenterX(), tile.getCenterY(), contents);
    this.items.add(item);   // add before emerge(): the group resets body settings
    item.emerge(tile.pixelY);
    SFX.sprout();
  }

  _collectItem(player, item) {
    if (!item.ready) return;
    item.destroy();
    if (item.kind === 'star') this._startStar();
    else this._grow();
  }

  // ===========================================================================
  // Mario's size and star power
  // ===========================================================================

  get hasStar() { return this.time.now < this.starUntil; }

  // Change scale while keeping Mario's feet planted (origin is his center,
  // so scaling alone would push his feet into the floor).
  _setMarioScale(scale) {
    const feet = this.player.y + this.player.displayHeight / 2;
    this.player.setScale(scale);
    this.player.y = feet - this.player.displayHeight / 2;
  }

  // Flicker between two sizes a few times, ending on the target size
  _flickerSize(from, to) {
    [to, from, to, from, to].forEach((s, i) => this.time.delayedCall(i * 80, () => this._setMarioScale(s)));
  }

  _grow() {
    playVoice(this, 'mushroom_heart', 0.5);
    if (this.isBig) { this._addCoins(5); this._floatText(this.player.x, this.player.y - 50, '+5'); return; }
    this.isBig = true;
    this._flickerSize(SMALL_SCALE, BIG_SCALE);
  }

  // Getting hit while big: shrink and blink for 2 seconds of safety
  _shrink() {
    this.isBig = false;
    SFX.powerDown();
    this._flickerSize(BIG_SCALE, SMALL_SCALE);
    this.invulnerable = true;
    const blink = this.tweens.add({ targets: this.player, alpha: 0.3, duration: 100, yoyo: true, repeat: -1 });
    this.time.delayedCall(2000, () => { blink.stop(); this.player.setAlpha(1); this.invulnerable = false; });
  }

  _startStar() {
    SFX.star();
    Music.play(this, 'starman');
    this.starUntil = this.time.now + STAR_TIME;
    if (this.starTimer) this.starTimer.remove();
    this.starTimer = this.time.delayedCall(STAR_TIME, () => {
      this.player.clearTint();
      SFX.invincEnd();
      Music.play(this, 'bgm');
    });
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
  // Enemies
  // ===========================================================================

  // Row index of the highest solid tile in a column (where things stand)
  _surfaceRow(col) {
    for (let r = 0; r < LEVEL_HEIGHT_TILES; r++) {
      const t = this.layer.getTileAt(col, r);
      if (t && t.collides) return r;
    }
    return LEVEL_HEIGHT_TILES;
  }

  _createEnemies(startX) {
    this.enemies = this.physics.add.group();

    ENEMY_PLACEMENTS.forEach(p => {
      const x = p.tileX * TILE_SIZE + TILE_SIZE / 2;
      if (x < startX + 160) return; // don't spawn on top of a respawning Mario
      // Drop each enemy onto the highest surface in its column
      const y = this._surfaceRow(p.tileX) * TILE_SIZE - 24;
      this.enemies.add(p.type === 'koopa' ? new Koopa(this, x, y) : new Goomba(this, x, y));
    });

    this.physics.add.collider(this.enemies, this.layer);

    // Walkers bump into each other and turn around...
    this.physics.add.collider(this.enemies, this.enemies,
      (a, b) => { a.turnAwayFrom(b); b.turnAwayFrom(a); },
      (a, b) => !a.dead && !b.dead && !a.sliding && !b.sliding, this);

    // ...but a sliding shell plows through them instead
    this.physics.add.overlap(this.enemies, this.enemies,
      (a, b) => {
        const victim = a.sliding ? b : a;
        const shell = victim === a ? b : a;
        this._knockOut(victim, shell.x);
        if (victim.sliding) this._knockOut(shell, victim.x); // two shells: both go
      },
      (a, b) => !a.dead && !b.dead && (a.sliding || b.sliding), this);

    this.physics.add.overlap(this.player, this.enemies, this._onPlayerEnemy, null, this);
  }

  _onPlayerEnemy(player, enemy) {
    if (this.isDead || enemy.dead) return;

    // Star power: anything Mario touches is knocked out
    if (this.hasStar) { this._knockOut(enemy, player.x); return; }

    // A stomp: Mario is falling and his feet are near the enemy's top
    const pb = player.body;
    const stomping = pb.velocity.y > 0 && pb.bottom <= enemy.body.top + 14;

    if (enemy.kind === 'shell') {
      if (!enemy.sliding) {
        // Touching a resting shell kicks it away from Mario
        enemy.kick(player.x < enemy.x ? 1 : -1);
        SFX.shell();
        if (stomping) this._bounce();
      } else if (stomping) {
        enemy.stop();
        SFX.stomp();
        this._bounce();
      } else if (this.time.now - enemy.kickedAt > 300) {
        // Grace period so the shell Mario just kicked can't hit him
        this._hurtPlayer();
      }
      return;
    }

    if (stomping) this._stomp(enemy);
    else this._hurtPlayer();
  }

  _stomp(enemy) {
    this._bounce();
    this.registry.inc('stomps', 1);

    // Combo: each stomp within 3s of the last one is worth one more coin
    const combo = this.time.now - this.lastStompAt < 3000 ? this.registry.get('combo') + 1 : 1;
    this.lastStompAt = this.time.now;
    this.registry.set('combo', combo);
    if (this.comboTimer) this.comboTimer.remove();
    this.comboTimer = this.time.delayedCall(3000, () => this.registry.set('combo', 0));
    this._addCoins(combo);
    this._floatText(enemy.x, enemy.y - 30, `+${combo}`);

    if (enemy.kind === 'koopa') {
      // The Koopa hides in its shell: swap the sprite for a resting Shell
      SFX.koopa();
      const shell = new Shell(this, enemy.x, enemy.body.bottom - 14);
      enemy.destroy();
      this.enemies.add(shell);
    } else {
      SFX.stomp();
      enemy.squash();
    }
  }

  // Bounce off an enemy; holding jump bounces higher
  _bounce() {
    const holding = this.cursors.space.isDown || this.cursors.up.isDown || this.wasd.W.isDown;
    this.player.setVelocityY(holding ? JUMP_VELOCITY : -300);
    this.jumping = false;
  }

  // Knocked out by a shell (or star power): flip upside down and fall off screen
  _knockOut(enemy, fromX) {
    if (enemy.dead) return;
    enemy.dead = true;
    enemy.body.enable = false;
    enemy.setFlipY(true);
    SFX.autoSquish();
    this.registry.inc('stomps', 1);
    this._addCoins(1);
    this._floatText(enemy.x, enemy.y - 30, '+1');
    const away = enemy.x < fromX ? -40 : 40;
    this.tweens.add({ targets: enemy, x: enemy.x + away, y: enemy.y - 40, duration: 150, ease: 'Quad.easeOut',
      onComplete: () => this.tweens.add({ targets: enemy, x: enemy.x + away, y: LEVEL_HEIGHT + 100,
        duration: 700, ease: 'Quad.easeIn', onComplete: () => enemy.destroy() }) });
  }

  // Small text that floats up and fades (score popups, checkpoint)
  _floatText(x, y, msg) {
    const t = this.add.text(x, y, msg, {
      fontFamily: 'monospace', fontSize: '16px', color: '#ffffff', stroke: '#000000', strokeThickness: 3,
    }).setOrigin(0.5);
    this.tweens.add({ targets: t, y: y - 40, alpha: 0, duration: 900, onComplete: () => t.destroy() });
  }

  // ===========================================================================
  // Damage, clock, and death
  // ===========================================================================

  _hurtPlayer() {
    if (this.invulnerable || this.isDead || this.hasStar) return;
    if (this.isBig) this._shrink();
    else this._killPlayer();
  }

  _tickClock() {
    if (this.isDead || this.won) return;
    const t = this.registry.get('time') - 1;
    this.registry.set('time', t);
    if (t <= 0) this._killPlayer();
  }

  // Classic death: freeze the world, Mario hops up and falls off screen,
  // then either restart the level (lives left) or show Game Over.
  _killPlayer() {
    if (this.isDead || this.won) return;
    this.isDead = true;
    this.physics.pause();
    Music.stop();
    this.tweens.killTweensOf(this.player);
    this.starUntil = 0;
    if (this.starTimer) this.starTimer.remove();
    this.player.setRotation(0).setFlipY(true).clearTint().setAlpha(1);
    SFX.die();

    this.tweens.add({
      targets: this.player, y: this.player.y - 80, duration: 400, delay: 300, ease: 'Quad.easeOut',
      onComplete: () => this.tweens.add({ targets: this.player, y: LEVEL_HEIGHT + 100, duration: 900, ease: 'Quad.easeIn' }),
    });

    this.registry.inc('lives', -1);
    this.time.delayedCall(2500, () => {
      if (this.registry.get('lives') > 0) {
        this.scene.restart();
      } else {
        this.scene.stop('HudScene');
        this.scene.start('GameOverScene');
      }
    });
  }

  // ===========================================================================
  // Yoshi, the door, and day/night
  // ===========================================================================

  // Once per run: Yoshi says hi, hops, and gives Mario 10 coins
  _meetYoshi() {
    if (this.registry.get('yoshiMet')) return;
    this.registry.set('yoshiMet', true);
    playVoice(this, 'yoshi_voice', 0.7);
    this._addCoins(10);
    this._floatText(this.yoshi.x, this.yoshi.y - 70, 'YOSHI! +10');
    this.tweens.add({ targets: this.yoshi, y: this.yoshi.y - 30, duration: 200, yoyo: true, repeat: 1, ease: 'Quad.easeOut' });
  }

  // Reaching the door: freeze, Mario walks in and fades, then the win screen
  _win() {
    if (this.isDead || this.won) return;
    this.won = true;
    this.physics.pause();
    Music.stop();
    playVoice(this, 'yahoo', 0.8);
    this.tweens.killTweensOf(this.player);
    this.player.setRotation(0).clearTint();
    this.tweens.add({ targets: this.player, x: this.door.x, alpha: 0, duration: 700, delay: 200 });

    const stats = {
      coins: this.registry.get('totalCoins'),
      stomps: this.registry.get('stomps'),
      timeLeft: Math.max(0, this.registry.get('time')),
    };
    this.time.delayedCall(1800, () => {
      this.scene.stop('HudScene');
      this.scene.start('WinScene', stats);
    });
  }

  _applyNight() {
    const night = this.registry.get('night');
    this.cameras.main.setBackgroundColor(night ? '#0b1d3a' : '#5c94fc');
    this.backdrops.forEach(b => {
      if (b.key === 'nightSky') b.sprite.setVisible(night);
      else if (night) b.sprite.setTint(b.key === 'clouds' ? 0x7788aa : 0x3a4a6a);
      else b.sprite.clearTint();
    });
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
