# Super Mario Pipe (v2.1)

A browser-based Mario fan game built with [Phaser 3](https://phaser.io/). Run, jump, stomp enemies, grab power-ups, and reach the door at the end of the level.

## Features

- Side-scrolling level, 200 tiles wide, with a mid-level checkpoint flag
- **Movement:** momentum-based walking, Shift to run, higher running jumps, and short hops when you let go of jump early
- **Enemies:** Goombas and Koopas patrol and turn at ledges. Stomp a Koopa, then kick its shell to knock out other enemies.
- **Combos:** stomps within 3 seconds of each other are worth 1, 2, 3... coins
- **Power-ups:** the Mushroom makes Mario big (he can break bricks and survive one hit). The Super Star gives 8 seconds of invincibility with Starman music.
- **Blocks:** question blocks hold coins or power-ups; bumping a block knocks out any enemy standing on it
- **Moving lifts:** a ferry across the wide gap, and an elevator up to a secret coin ledge
- **Lives and clock:** 3 lives, a 300-second countdown, and a 1-up for every 100 coins
- **Parallax backdrop:** clouds, mountains, and hills scroll at different speeds
- **Win screen** with a score and a best score saved in the browser
- **Extras:** Day/Night mode, a Yoshi cameo, pause, and the Konami code (+30 coins)

## How to Run

Requires Node.js (any recent version).

```bash
node serve.js
```

Then open `http://localhost:8081` in your browser.

Phaser 3 loads from a CDN, so the first load needs an internet connection.

## Controls

| Key | Action |
|-----|--------|
| Arrow Left / Right, or A / D | Move |
| Space, Arrow Up, or W | Jump (hold for a higher jump) |
| Shift | Run |
| M | Music on/off |
| N | Day/Night |
| P | Pause |

## Scoring

Score = coins × 100 + enemies defeated × 200 + seconds left × 10

## Project Structure

```
index.html              Entry point; loads scripts and creates the Phaser.Game
serve.js                Minimal Node.js static file server (port 8081)

js/
  config.js             Tuning constants, level layout, and placement lists
  utils.js              Run-state reset, music owner, synthesized sound effects
  BootScene.js          Loading bar, asset loading, and all drawn-in-code art
  TitleScene.js         Start screen
  GameScene.js          Gameplay: Mario, physics, blocks, damage, win/death
  HudScene.js           Lives, coins, clock, combo callout, pause
  WinScene.js           Course clear screen and score
  GameOverScene.js      Shown after the last life is lost
  entities/
    Enemies.js          Goomba, Koopa, Shell
    Items.js            Mushroom and Super Star
    MovingPlatform.js   Lifts

*.png, *.mp3, *.wav     Sprites, music, and voice clips (in the project root)
custom.js, style.css    The v2.0 jQuery version, kept for reference (not loaded)
```

## How It Works (a few notes for learning)

- **Shared state:** coins, lives, and the clock live in Phaser's `registry`, a store shared by all scenes. That's how lives survive the level restarting after a death, and how the HUD reads them.
- **Art drawn in code:** tiles, lifts, the door, the flag, and the backdrops are drawn with Phaser Graphics and saved as textures in `BootScene`, so there are no tileset images to manage.
- **Riding lifts:** Arcade physics stops Mario falling through a lift but doesn't move him with it. `GameScene.update()` moves him by the lift's movement each frame and snaps his feet to its surface.
- **Audio unlock:** browsers block sound until the player interacts with the page. The title screen's "press any key" is that interaction.

## Tech Stack

- [Phaser 3](https://phaser.io/) (v3.60), game framework with Arcade physics
- Web Audio API for synthesized sound effects
- Vanilla Node.js for the local dev server
