# Super Mario Pipe

A browser-based Mario fan game built with [Phaser 3](https://phaser.io/). Run, jump, stomp enemies, collect coins, and reach the door at the end of the level.

## Features

- Side-scrolling platformer with a 200-tile-wide level
- Enemies: Goombas and Koopas (stomp or kick shells to defeat them)
- Power-ups: Mushroom (grow), Super Star (temporary invincibility)
- Question blocks, loose coins, brick staircases, and gaps
- Combo system: consecutive stomps within 3 seconds multiply coin rewards
- Day/Night toggle
- Background music toggle (N64-era SM64 theme)
- Easter eggs: Yoshi cameo, Konami code (+30 coins)
- Web Audio API sound effects, no external audio library needed

## How to Run

Requires Node.js (any recent version).

```bash
node serve.js
```

Then open `http://localhost:8081` in your browser.

> The game uses Phaser 3 via CDN, so an internet connection is required on first load (or you can swap in a local copy of `phaser.min.js`).

## Controls

| Key | Action |
|-----|--------|
| Arrow Left / Right | Move |
| Arrow Up or Space | Jump |

Click enemies, power-ups, and question blocks with the mouse to interact with them.

## Project Structure

```
index.html          Entry point; creates the Phaser.Game instance
serve.js            Minimal Node.js static file server (port 8081)
style.css           Page-level styles
custom.js           jQuery-based interactive scene (pipe, enemies, HUD)

js/
  config.js         Constants, level tile data, enemy/block placements
  utils.js          Shared utility functions
  BootScene.js      Asset preload and game boot
  GameScene.js      Main gameplay: physics, player, enemies, collectibles
  HudScene.js       Coin counter and on-screen UI overlay
  WinScene.js       Win screen shown after reaching the door

assets/             Sprite images and audio files
```

## Tech Stack

- [Phaser 3](https://phaser.io/) (v3.60) — game framework, arcade physics
- jQuery — used in `custom.js` for the interactive pipe/enemy overlay
- Web Audio API — synthesized sound effects
- Vanilla Node.js — local dev server (`serve.js`)
