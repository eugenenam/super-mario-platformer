// =============================================================================
// BootScene.js — Asset preloading + programmatic tileset generation
//
// The tileset is drawn at runtime using Phaser Graphics so there is no
// external tileset image file to manage.  generateTexture() saves the result
// into Phaser's TextureManager under the key 'tiles', making it available to
// every subsequent scene.
//
// Tileset layout (352 × 32 px — 11 tiles, each 32 × 32):
//   col 0  — sky (transparent, never drawn)
//   col 1  — ground top  (green grass + brown dirt)
//   col 2  — ground fill (brown dirt)
//   col 3  — brick block
//   col 4  — question block (gold + "?" detail)
//   col 5  — pipe top-left
//   col 6  — pipe top-right
//   col 7  — pipe body-left
//   col 8  — pipe body-right
//   col 9  — coin (gold circle, transparent bg)
//   col 10 — depleted block (used after question block is hit)
// =============================================================================

class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: 'BootScene' });
  }

  preload() {
    // ---- Loading bar (the music file is several MB) ----
    this.add.text(400, 200, 'LOADING...', { fontFamily: 'monospace', fontSize: '20px', color: '#ffffff' }).setOrigin(0.5);
    this.add.rectangle(400, 240, 404, 24).setStrokeStyle(2, 0xffffff);
    const bar = this.add.rectangle(202, 240, 0, 18, 0xffdd00).setOrigin(0, 0.5);
    this.load.on('progress', p => { bar.width = 396 * p; });

    // Load sprite images used in gameplay
    this.load.image('mario',    'mario.png');
    this.load.image('goomba',   'goomba.png');
    this.load.image('koopa',    'koopa.png');
    this.load.image('shell',    'shell.png');
    this.load.image('mushroom', 'mushroom.png');
    this.load.image('star',     'star.png');
    this.load.image('yoshi',    'yoshi.png');

    this.load.audio('bgm',            'bgm_n64.mp3');
    this.load.audio('starman',        'starman_new.mp3');
    this.load.audio('yahoo',          'yahoo.wav');
    this.load.audio('herewego',       'herewego.wav');
    this.load.audio('yoshi_voice',    'yoshi_voice.wav');
    this.load.audio('mushroom_heart', 'mushroom_heart.wav');
  }

  create() {
    this._generateTileset();
    this._generateFlag();
    this._generatePlatform();
    this._generateBackdrops();
    this._generateDoor();
    this._generateStars();

    // Player preferences: set once, kept across new runs
    this.registry.set('musicOn', true);
    this.registry.set('night', false);
    resetRunState(this.registry);
    this.scene.start('TitleScene');
  }

  // ---------------------------------------------------------------------------
  // Exit door: 32×64 wooden door with an arched top and a gold knob
  // ---------------------------------------------------------------------------
  _generateDoor() {
    const g = this.add.graphics();
    g.fillStyle(0x5a2d0c).fillRoundedRect(0, 0, 32, 64, { tl: 16, tr: 16, bl: 0, br: 0 });  // frame
    g.fillStyle(0xa0522d).fillRoundedRect(3, 3, 26, 61, { tl: 13, tr: 13, bl: 0, br: 0 });  // panel
    g.fillStyle(0x7a3d1a);
    g.fillRect(8, 14, 6, 18).fillRect(18, 14, 6, 18).fillRect(8, 38, 6, 18).fillRect(18, 38, 6, 18); // inset panels
    g.fillStyle(0xffdd00).fillCircle(24, 36, 2.5);  // knob
    g.generateTexture('door', 32, 64);
    g.destroy();
  }

  // ---------------------------------------------------------------------------
  // Night sky: scattered stars plus a crescent moon (tiles horizontally)
  // ---------------------------------------------------------------------------
  _generateStars() {
    const g = this.add.graphics();
    // Fixed pseudo-random positions so the sky looks the same every time
    const rnd = new Phaser.Math.RandomDataGenerator(['night-sky']);
    for (let i = 0; i < 60; i++) {
      g.fillStyle(0xffffff, rnd.realInRange(0.4, 1));
      g.fillCircle(rnd.between(2, 698), rnd.between(2, 230), rnd.pick([1, 1, 1.5, 2]));
    }
    g.fillStyle(0xfff6c8).fillCircle(520, 60, 22);
    g.fillStyle(0x0b1d3a).fillCircle(531, 53, 20);  // bite out of the moon = crescent
    g.generateTexture('nightSky', 700, 240);
    g.destroy();
  }

  // ---------------------------------------------------------------------------
  // Checkpoint flag: 'flag' (grey) before touching, 'flagOn' (green) after.
  // 32×96: a pole with a pennant near the top and a stone base.
  // ---------------------------------------------------------------------------
  _generateFlag() {
    [['flag', 0x999999], ['flagOn', 0x22cc44]].forEach(([key, color]) => {
      const g = this.add.graphics();
      g.fillStyle(0x666666).fillRect(4, 88, 24, 8);     // base
      g.fillStyle(0xdddddd).fillRect(14, 6, 4, 82);     // pole
      g.fillStyle(0xffdd00).fillCircle(16, 6, 5);       // ball on top
      g.fillStyle(color).fillTriangle(18, 12, 18, 36, 32, 24); // pennant
      g.generateTexture(key, 32, 96);
      g.destroy();
    });
  }

  // ---------------------------------------------------------------------------
  // Moving lift: 96×16 orange girder with bolts
  // ---------------------------------------------------------------------------
  _generatePlatform() {
    const g = this.add.graphics();
    g.fillStyle(0xe08a2c).fillRect(0, 0, 96, 16);
    g.fillStyle(0xffb85c).fillRect(0, 0, 96, 3);      // top highlight
    g.fillStyle(0x9a5a1a).fillRect(0, 13, 96, 3);     // bottom shadow
    g.fillStyle(0x5a3510);
    [8, 32, 56, 80].forEach(x => g.fillCircle(x, 8, 2.5)); // bolts
    g.generateTexture('platform', 96, 16);
    g.destroy();
  }

  // ---------------------------------------------------------------------------
  // Parallax backdrops. Each texture tiles seamlessly left-to-right, so
  // shapes are kept inside the texture edges.
  //   farHills: tall pale mountains (scroll slowest)
  //   hills:    rounded green hills with a few bushes
  //   clouds:   puffy white clouds high in the sky
  // ---------------------------------------------------------------------------
  _generateBackdrops() {
    let g = this.add.graphics();
    g.fillStyle(0x8fc9b0);
    [[110, 140, 240], [370, 110, 300], [590, 150, 220]].forEach(([x, h, w]) =>
      g.fillTriangle(x - w / 2, 220, x, 220 - h, x + w / 2, 220));
    g.fillStyle(0xe8f4ff);                                  // snow caps
    [[110, 140, 240], [370, 110, 300], [590, 150, 220]].forEach(([x, h, w]) => {
      const capH = h * 0.22, capW = (w / 2) * 0.22;
      g.fillTriangle(x - capW, 220 - h + capH, x, 220 - h, x + capW, 220 - h + capH);
    });
    g.generateTexture('farHills', 700, 220);
    g.destroy();

    g = this.add.graphics();
    g.fillStyle(0x3fa84a);
    g.fillEllipse(120, 160, 220, 180);
    g.fillEllipse(420, 170, 300, 130);
    g.fillStyle(0x2f8f3a);                                  // darker bushes in front
    [[260, 155, 70], [300, 150, 60], [560, 152, 80], [610, 150, 50]].forEach(([x, y, w]) =>
      g.fillEllipse(x, y, w, 30));
    g.fillStyle(0x1f6f2a);                                  // eyes on the big hill, SMB style
    g.fillEllipse(105, 120, 6, 16);
    g.fillEllipse(135, 120, 6, 16);
    g.generateTexture('hills', 640, 160);
    g.destroy();

    g = this.add.graphics();
    g.fillStyle(0xffffff);
    [[80, 50, 1], [330, 90, 1.3], [560, 40, 0.9]].forEach(([x, y, s]) => {
      g.fillCircle(x, y, 18 * s);
      g.fillCircle(x + 22 * s, y - 10 * s, 22 * s);
      g.fillCircle(x + 46 * s, y, 18 * s);
      g.fillRect(x, y, 46 * s, 18 * s);
    });
    g.generateTexture('clouds', 700, 160);
    g.destroy();
  }

  // ---------------------------------------------------------------------------
  // Draw all 11 tiles into a single 352×32 texture called 'tiles'
  // ---------------------------------------------------------------------------
  _generateTileset() {
    const TW = TILE_SIZE; // 32
    const gfx = this.add.graphics();

    // Shorthand: x-offset for tile at column index i
    const tx = i => i * TW;

    // ---- Tile 0: sky — transparent (draw nothing) ----
    // (default Graphics background is already transparent)

    // ---- Tile 1: ground top ----
    // Green grass on top 8 px, brown dirt below
    gfx.fillStyle(0x5aad28);
    gfx.fillRect(tx(1), 0, TW, 8);
    gfx.fillStyle(0x8b4513);
    gfx.fillRect(tx(1), 8, TW, TW - 8);
    // Grass blade details
    gfx.fillStyle(0x3d8c20);
    gfx.fillRect(tx(1) + 4,  2, 3, 6);
    gfx.fillRect(tx(1) + 11, 1, 3, 7);
    gfx.fillRect(tx(1) + 19, 3, 3, 5);
    gfx.fillRect(tx(1) + 26, 1, 3, 7);
    // Dirt speckling
    gfx.fillStyle(0x7a3a10);
    gfx.fillRect(tx(1) + 6,  12, 3, 3);
    gfx.fillRect(tx(1) + 18, 20, 3, 3);
    gfx.fillRect(tx(1) + 25, 14, 3, 3);

    // ---- Tile 2: ground fill ----
    gfx.fillStyle(0x8b4513);
    gfx.fillRect(tx(2), 0, TW, TW);
    gfx.fillStyle(0x7a3a10);
    gfx.fillRect(tx(2) + 5,  5,  3, 3);
    gfx.fillRect(tx(2) + 17, 13, 3, 3);
    gfx.fillRect(tx(2) + 9,  22, 3, 3);
    gfx.fillRect(tx(2) + 24, 25, 3, 3);
    gfx.fillRect(tx(2) + 2,  27, 3, 3);

    // ---- Tile 3: brick block ----
    gfx.fillStyle(0xc87835);
    gfx.fillRect(tx(3), 0, TW, TW);
    gfx.fillStyle(0x9a5a1a); // mortar lines
    // Horizontal
    gfx.fillRect(tx(3),      0,  TW, 2);
    gfx.fillRect(tx(3),      15, TW, 2);
    gfx.fillRect(tx(3),      30, TW, 2);
    // Vertical — staggered like real bricks
    gfx.fillRect(tx(3),      0,  2, 15);
    gfx.fillRect(tx(3) + 16, 0,  2, 15);
    gfx.fillRect(tx(3) + 30, 0,  2, 15);
    gfx.fillRect(tx(3) + 8,  15, 2, 17);
    gfx.fillRect(tx(3) + 24, 15, 2, 17);
    gfx.fillRect(tx(3) + 30, 15, 2, 17);
    // Highlight (top-left of each brick face)
    gfx.fillStyle(0xd99040);
    gfx.fillRect(tx(3) + 2,  2,  12, 3);
    gfx.fillRect(tx(3) + 18, 2,  10, 3);
    gfx.fillRect(tx(3) + 10, 17, 12, 3);
    gfx.fillRect(tx(3) + 26, 17, 2,  3);

    // ---- Tile 4: question block ----
    gfx.fillStyle(0xffcc00); // gold body
    gfx.fillRect(tx(4), 0, TW, TW);
    // Dark border
    gfx.fillStyle(0x996600);
    gfx.fillRect(tx(4),      0,  TW, 2);
    gfx.fillRect(tx(4),      30, TW, 2);
    gfx.fillRect(tx(4),      0,  2, TW);
    gfx.fillRect(tx(4) + 30, 0,  2, TW);
    // Inner highlight (top-left corner)
    gfx.fillStyle(0xffee44);
    gfx.fillRect(tx(4) + 2, 2, 8, 4);
    gfx.fillRect(tx(4) + 2, 2, 4, 8);
    // "?" — built from rectangles: top curve + vertical stem + dot
    gfx.fillStyle(0x885500);
    gfx.fillRect(tx(4) + 10, 6,  12, 3);  // top bar of ?
    gfx.fillRect(tx(4) + 19, 6,  3,  5);  // right side down
    gfx.fillRect(tx(4) + 13, 11, 6,  3);  // middle bar
    gfx.fillRect(tx(4) + 13, 16, 3,  3);  // stem top
    gfx.fillRect(tx(4) + 13, 21, 3,  3);  // dot (gap at row 19–20)

    // ---- Tile 5: pipe top-left ----
    // Bright green body with a darker cap rim on top
    gfx.fillStyle(0x22bb22);
    gfx.fillRect(tx(5), 0, TW, TW);
    // Cap rim extends to left edge
    gfx.fillStyle(0x1a991a);
    gfx.fillRect(tx(5), 0, TW, 6);      // top cap shading
    gfx.fillRect(tx(5) + 22, 6, 10, TW - 6); // right-side shadow
    // Left border + inner highlight
    gfx.fillStyle(0x0f770f);
    gfx.fillRect(tx(5), 0, 2, TW);
    gfx.fillStyle(0x55ee55);
    gfx.fillRect(tx(5) + 4, 8, 5, TW - 10);

    // ---- Tile 6: pipe top-right (mirror) ----
    gfx.fillStyle(0x22bb22);
    gfx.fillRect(tx(6), 0, TW, TW);
    gfx.fillStyle(0x1a991a);
    gfx.fillRect(tx(6), 0, TW, 6);
    gfx.fillRect(tx(6), 6, 10, TW - 6); // left-side shadow (mirror)
    gfx.fillStyle(0x0f770f);
    gfx.fillRect(tx(6) + 30, 0, 2, TW);
    gfx.fillStyle(0x55ee55);
    gfx.fillRect(tx(6) + 23, 8, 5, TW - 10);

    // ---- Tile 7: pipe body-left ----
    gfx.fillStyle(0x1b9a1b);
    gfx.fillRect(tx(7), 0, TW, TW);
    gfx.fillStyle(0x0d6a10);
    gfx.fillRect(tx(7) + 22, 0, 10, TW);
    gfx.fillStyle(0x0f770f);
    gfx.fillRect(tx(7), 0, 2, TW);
    gfx.fillStyle(0x44cc44);
    gfx.fillRect(tx(7) + 4, 0, 5, TW);

    // ---- Tile 8: pipe body-right (mirror) ----
    gfx.fillStyle(0x1b9a1b);
    gfx.fillRect(tx(8), 0, TW, TW);
    gfx.fillStyle(0x0d6a10);
    gfx.fillRect(tx(8), 0, 10, TW);
    gfx.fillStyle(0x0f770f);
    gfx.fillRect(tx(8) + 30, 0, 2, TW);
    gfx.fillStyle(0x44cc44);
    gfx.fillRect(tx(8) + 23, 0, 5, TW);

    // ---- Tile 9: coin ----
    // Gold circle on transparent background (no fillRect background drawn)
    gfx.fillStyle(0xffdd00);
    gfx.fillCircle(tx(9) + 16, 16, 10);
    gfx.fillStyle(0xcc9900);
    gfx.fillCircle(tx(9) + 18, 14, 8);  // shading offset
    gfx.fillStyle(0xffee66);
    gfx.fillCircle(tx(9) + 13, 12, 4);  // highlight

    // ---- Tile 10: depleted block ----
    gfx.fillStyle(0x9b8562);
    gfx.fillRect(tx(10), 0, TW, TW);
    gfx.fillStyle(0x7a6a4a);
    gfx.fillRect(tx(10),      0,  TW, 2);
    gfx.fillRect(tx(10),      30, TW, 2);
    gfx.fillRect(tx(10),      0,  2, TW);
    gfx.fillRect(tx(10) + 30, 0,  2, TW);
    // Centre "x" to show it's used up
    gfx.fillStyle(0x6a5a3a);
    gfx.fillRect(tx(10) + 10, 10, 12, 3);
    gfx.fillRect(tx(10) + 10, 19, 12, 3);
    gfx.fillRect(tx(10) + 10, 10, 3,  12);
    gfx.fillRect(tx(10) + 19, 10, 3,  12);

    // ---- Bake into a texture and clean up ----
    gfx.generateTexture('tiles', 11 * TW, TW);
    gfx.destroy();

    // Register each 32×32 slice as its own frame (named by tile index), so
    // sprites can reuse tile art: this.add.image(x, y, 'tiles', T.COIN)
    const tex = this.textures.get('tiles');
    for (let i = 0; i < 11; i++) tex.add(i, 0, i * TW, 0, TW, TW);
  }
}
