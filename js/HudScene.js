// =============================================================================
// HudScene.js — On-screen HUD overlay (stub for Phase 1)
//
// Runs as a parallel scene on top of GameScene.
// Phase 4 will add:
//   - Coin icon + counter (top-right)
//   - Combo multiplier display (center, appears on stomp streaks)
//
// Cross-scene communication (Phase 4 pattern):
//   GameScene emits:  this.events.emit('coinCollected', count)
//   HudScene listens: this.scene.get('GameScene').events.on('coinCollected', ...)
// =============================================================================

class HudScene extends Phaser.Scene {
  constructor() {
    super({ key: 'HudScene' });
  }

  create() {
    // Phase 4: build HUD elements here
  }

  update() {
    // Phase 4: update coin text, animate combo display
  }
}
