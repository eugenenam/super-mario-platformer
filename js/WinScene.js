// =============================================================================
// WinScene.js — Course clear screen
//
// Receives this run's stats from GameScene, counts up a score, and keeps a
// best score in localStorage (per browser; wrapped in try/catch because
// storage can be blocked, e.g. in private windows).
//
//   score = coins × 100 + enemies × 200 + seconds left × 10
// =============================================================================

class WinScene extends Phaser.Scene {
  constructor() {
    super({ key: 'WinScene' });
  }

  create(stats) {
    this.cameras.main.setBackgroundColor('#000000');
    const big = { fontFamily: 'monospace', fontSize: '48px', color: '#ffdd00', fontStyle: 'bold' };
    const line = { fontFamily: 'monospace', fontSize: '22px', color: '#ffffff' };

    this.add.text(400, 70, 'COURSE CLEAR!', big).setOrigin(0.5);

    const rows = [
      ['COINS',        stats.coins,    100],
      ['ENEMIES',      stats.stomps,   200],
      ['TIME LEFT',    stats.timeLeft, 10],
    ];
    const score = rows.reduce((sum, [, n, pts]) => sum + n * pts, 0);

    // Reveal one row at a time for a bit of drama
    rows.forEach(([label, n, pts], i) => {
      const t = this.add.text(400, 150 + i * 40,
        `${label.padEnd(10)} ${String(n).padStart(4)} x ${String(pts).padStart(3)} = ${String(n * pts).padStart(6)}`, line)
        .setOrigin(0.5).setAlpha(0);
      this.time.delayedCall(400 + i * 400, () => { t.setAlpha(1); SFX.coin(); });
    });

    // Score counts up from zero
    const scoreText = this.add.text(400, 290, '', { ...line, fontSize: '32px', color: '#ffdd00' }).setOrigin(0.5);
    const counter = { value: 0 };
    this.time.delayedCall(1700, () => {
      this.tweens.add({
        targets: counter, value: score, duration: 1000, ease: 'Quad.easeOut',
        onUpdate: () => scoreText.setText(`SCORE ${Math.round(counter.value)}`),
        onComplete: () => this._showBest(score),
      });
    });
  }

  _showBest(score) {
    let best = 0;
    try { best = Number(localStorage.getItem('smp-best-score')) || 0; } catch (e) {}
    const isNew = score > best;
    if (isNew) {
      try { localStorage.setItem('smp-best-score', String(score)); } catch (e) {}
      SFX.oneUp();
    }
    this.add.text(400, 335, isNew ? 'NEW BEST SCORE!' : `BEST ${best}`, {
      fontFamily: 'monospace', fontSize: '20px', color: isNew ? '#55ff77' : '#aaaaaa',
    }).setOrigin(0.5);

    const prompt = this.add.text(400, 410, 'Press any key to play again', {
      fontFamily: 'monospace', fontSize: '20px', color: '#aaaaaa',
    }).setOrigin(0.5);
    this.tweens.add({ targets: prompt, alpha: 0.3, duration: 600, yoyo: true, repeat: -1 });

    this.input.keyboard.once('keydown', () => this.scene.start('TitleScene'));
  }
}
