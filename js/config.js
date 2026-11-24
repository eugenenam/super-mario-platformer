// =============================================================================
// config.js — Constants, level data, and placement configs
// =============================================================================

// ---- Tile dimensions ----
const TILE_SIZE          = 32;
const LEVEL_WIDTH_TILES  = 200;
const LEVEL_HEIGHT_TILES = 15;
const LEVEL_WIDTH        = LEVEL_WIDTH_TILES  * TILE_SIZE; // 6400
const LEVEL_HEIGHT       = LEVEL_HEIGHT_TILES * TILE_SIZE; // 480

// ---- Physics tuning ----
const GRAVITY      = 600;
const PLAYER_SPEED = 160;
const RUN_SPEED    = 260;   // top speed while holding Shift
const RUN_JUMP_BOOST = -60; // extra jump velocity when running near top speed
const GROUND_ACCEL = 0.2;   // fraction of the gap to target speed closed per frame
const AIR_ACCEL    = 0.08;  // less control in the air
const JUMP_VELOCITY = -450; // enough to reach ~168px high (5+ tiles)

// ---- Mario sizes ----
// Question blocks sit 2 tiles (64px) above the ground, so big Mario's
// hitbox must stay under 64px tall to walk beneath them.
const SMALL_SCALE = 0.16;   // ~48px tall
const BIG_SCALE   = 0.215;  // ~65px tall (hitbox ~58px)
const STAR_TIME   = 8000;   // ms of invincibility from a Super Star
const STAR_COLORS = [0xff5555, 0xffdd33, 0x55ff77, 0x55ccff, 0xdd77ff]; // flash cycle

// ---- Run rules ----
const START_LIVES    = 3;
const LEVEL_TIME     = 300;  // seconds on the countdown clock
const COINS_PER_LIFE = 100;  // collecting this many coins awards a 1-up

// ---- Tile index reference ----
// Matches column positions in the generated tileset texture.
// Tile 0 = transparent sky; tiles 1–10 = actual graphics.
const T = {
  SKY:         0,
  GROUND_TOP:  1,
  GROUND_FILL: 2,
  BRICK:       3,
  QUESTION:    4,
  PIPE_TL:     5,  // pipe top-left
  PIPE_TR:     6,  // pipe top-right
  PIPE_BL:     7,  // pipe body-left
  PIPE_BR:     8,  // pipe body-right
  COIN:        9,
  DEPLETED:    10, // question block after being hit
};

// =============================================================================
// buildLevelData()  — returns a 15-row × 200-col 2D array of tile indices
// =============================================================================
function buildLevelData() {
  // Start with all sky
  const data = Array.from({ length: LEVEL_HEIGHT_TILES }, () =>
    new Array(LEVEL_WIDTH_TILES).fill(T.SKY)
  );

  // Bounds-safe single-tile setter
  function set(row, col, tile) {
    if (row >= 0 && row < LEVEL_HEIGHT_TILES && col >= 0 && col < LEVEL_WIDTH_TILES) {
      data[row][col] = tile;
    }
  }

  // Fill a rectangle of tiles (inclusive on all sides)
  function fillRect(r1, c1, r2, c2, tile) {
    for (let r = r1; r <= r2; r++)
      for (let c = c1; c <= c2; c++)
        set(r, c, tile);
  }

  // Helper: place a 3-tile-tall pipe at two adjacent columns, sitting on ground
  // pipeTopRow is the row of the pipe's top (collar)
  function pipe(pipeTopRow, colLeft) {
    set(pipeTopRow,     colLeft,     T.PIPE_TL);
    set(pipeTopRow,     colLeft + 1, T.PIPE_TR);
    set(pipeTopRow + 1, colLeft,     T.PIPE_BL);
    set(pipeTopRow + 1, colLeft + 1, T.PIPE_BR);
    set(pipeTopRow + 2, colLeft,     T.PIPE_BL);
    set(pipeTopRow + 2, colLeft + 1, T.PIPE_BR);
  }

  // =========================================================================
  // GROUND (rows 12–14) — almost everywhere
  // =========================================================================
  for (let c = 0; c < LEVEL_WIDTH_TILES; c++) {
    set(12, c, T.GROUND_TOP);
    set(13, c, T.GROUND_FILL);
    set(14, c, T.GROUND_FILL);
  }

  // Gap 1: cols 62–70 (section 3). 9 tiles is too far to walk-jump, so a
  // moving lift carries Mario across (or a good running jump clears it).
  for (let c = 62; c <= 70; c++) {
    set(12, c, T.SKY);
    set(13, c, T.SKY);
    set(14, c, T.SKY);
  }

  // Gap 2: cols 125–127 (section 5 — elevated run area)
  for (let c = 125; c <= 127; c++) {
    set(12, c, T.SKY);
    set(13, c, T.SKY);
    set(14, c, T.SKY);
  }

  // =========================================================================
  // PIPES (section 4 and section 6 decoration)
  // pipe() places a 3-tall pipe; top row sits 3 rows above ground (row 9)
  // =========================================================================
  pipe(9,  95);  // pipe A, section 4
  pipe(9, 110);  // pipe B, section 4
  pipe(9, 168);  // pipe C, section 6 (decorative)

  // =========================================================================
  // ELEVATED PLATFORMS
  // =========================================================================
  // Section 2: first reachable platform, 4 tiles above ground (row 8 surface)
  fillRect(8, 38, 8, 41, T.GROUND_TOP);
  fillRect(9, 38, 9, 41, T.GROUND_FILL);

  // Section 4: platform near star question block (row 8 surface)
  fillRect(8, 102, 8, 106, T.GROUND_TOP);
  fillRect(9, 102, 9, 106, T.GROUND_FILL);

  // Section 5: floating platforms at varying heights
  fillRect(8, 121, 8, 125, T.GROUND_TOP);   // platform A
  fillRect(9, 121, 9, 125, T.GROUND_FILL);

  fillRect(7, 132, 7, 136, T.GROUND_TOP);   // platform B (higher)
  fillRect(8, 132, 8, 136, T.GROUND_FILL);

  fillRect(8, 141, 8, 145, T.GROUND_TOP);   // platform C
  fillRect(9, 141, 9, 145, T.GROUND_FILL);

  // =========================================================================
  // BRICK STAIRCASE (section 3, brick steps at cols 85–87)
  // =========================================================================
  set(9,  85, T.BRICK); set(9,  86, T.BRICK); set(9,  87, T.BRICK);
  set(8,  85, T.BRICK); set(8,  86, T.BRICK);
  set(7,  85, T.BRICK);

  // =========================================================================
  // QUESTION BLOCKS (contents listed in QUESTION_BLOCKS below)
  // =========================================================================
  set(9,  20,  T.QUESTION);  // section 1  — contains coin
  set(7,  45,  T.QUESTION);  // section 2  — contains mushroom (above platform)
  set(6, 105,  T.QUESTION);  // section 4  — contains star (above section-4 platform)
  set(9, 160,  T.QUESTION);  // section 6  — contains coin
  set(9, 162,  T.QUESTION);  // section 6  — contains coin
  set(9, 164,  T.QUESTION);  // section 6  — contains coin

  // =========================================================================
  // LOOSE COINS (tile 9 has no collision — set in GameScene)
  // =========================================================================
  // Section 1: low row of coins to teach collection
  [10, 11, 12].forEach(c => set(9, c, T.COIN));

  // Section 2: coins above the elevated platform
  [39, 40].forEach(c => set(6, c, T.COIN));

  // Section 3: coin arc over the lift gap, rewarding a running jump
  [64, 65, 66, 67, 68].forEach(c => set(9, c, T.COIN));

  // Section 4½: secret ledge at the top of the vertical lift
  fillRect(3, 118, 3, 122, T.BRICK);
  [118, 119, 120, 121, 122].forEach(c => set(2, c, T.COIN));

  // Section 4: arc of coins bridging the two pipes
  for (let c = 97; c <= 109; c++) set(8, c, T.COIN);

  // Section 6: coins near Yoshi area
  [155, 156, 157].forEach(c => set(9, c, T.COIN));

  // =========================================================================
  // FINAL STAIRCASE (section 7, brick steps ascending toward door)
  // Steps sit ON TOP of existing ground (rows 12–14 remain below)
  // =========================================================================
  // Step 1: +1 row above ground (row 11), cols 176–177
  fillRect(11, 176, 11, 177, T.BRICK);
  // Step 2: +2 rows (rows 10–11), cols 178–179
  fillRect(10, 178, 11, 179, T.BRICK);
  // Step 3: +3 rows (rows 9–11), cols 180–181
  fillRect(9,  180, 11, 181, T.BRICK);
  // Step 4: +4 rows (rows 8–11), cols 182–183
  fillRect(8,  182, 11, 183, T.BRICK);
  // Flat top at row 8, cols 184–196 (door sits here at col 192)
  fillRect(8,  184, 11, 196, T.BRICK);

  return data;
}

const LEVEL_DATA = buildLevelData();

// =============================================================================
// Enemy placements
// Each enemy spawns on the highest solid surface in column tileX.
// tileY is a note of where that surface is; spawning does not read it.
// =============================================================================
const ENEMY_PLACEMENTS = [
  { type: 'goomba', tileX: 35,  tileY: 12 },
  { type: 'goomba', tileX: 50,  tileY: 12 },
  { type: 'koopa',  tileX: 75,  tileY: 12 },
  { type: 'goomba', tileX: 100, tileY: 12 },
  { type: 'goomba', tileX: 130, tileY:  9 },
  { type: 'koopa',  tileX: 135, tileY:  9 },
  { type: 'goomba', tileX: 141, tileY:  8 },
  { type: 'goomba', tileX: 155, tileY: 12 },
  { type: 'goomba', tileX: 165, tileY: 12 },
  { type: 'koopa',  tileX: 170, tileY: 12 },
  { type: 'koopa',  tileX: 188, tileY:  8 },
];

// =============================================================================
// Question block contents: coin, mushroom, or star
// =============================================================================
const QUESTION_BLOCKS = [
  { tileX: 20,  tileY:  9, contains: 'coin' },
  { tileX: 45,  tileY:  7, contains: 'mushroom' },
  { tileX: 105, tileY:  6, contains: 'star' },
  { tileX: 160, tileY:  9, contains: 'coin' },
  { tileX: 162, tileY:  9, contains: 'coin' },
  { tileX: 164, tileY:  9, contains: 'coin' },
];

// Yoshi NPC position
const YOSHI_POSITION = { tileX: 158, tileY: 11 };

// =============================================================================
// Moving platforms (lifts). Each is 3 tiles wide and 16px thick.
//   tileX, tileY: starting tile of its left edge / top surface
//   axis:         'x' moves sideways, 'y' moves up and down
//   distance:     how many tiles it travels (negative = left/up)
//   speed:        pixels per second
// =============================================================================
const MOVING_PLATFORMS = [
  // Ferries Mario across gap 1 at ground level, so he can walk on
  { tileX: 62,  tileY: 12, axis: 'x', distance: 6,  speed: 70 },
  // Elevator next to pipe B, up to the secret coin ledge
  { tileX: 113, tileY: 11, axis: 'y', distance: -7, speed: 60 },
];

// Mid-level checkpoint flag. After touching it, a death restarts here
// instead of at the beginning (just past the first brick staircase).
const CHECKPOINT = { tileX: 90 };

// Exit door: touching it clears the course
const DOOR_POSITION = { tileX: 192, tileY: 7 };
