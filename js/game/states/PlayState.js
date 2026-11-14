import {
  CANVAS_WIDTH, CANVAS_HEIGHT, TILE,
  RESPAWN_Y_THRESHOLD, PLAYER_MAX_LIVES, UI_WHITE, UI_GOLD, GEM_BLUE,
  formatTime
} from '../data/constants.js';
import Player from '../entities/Player.js';
import Gem from '../entities/Gem.js';
import Platform from '../entities/Platform.js';
import Camera from '../systems/Camera.js';
import ParticleSystem from '../rendering/particles.js';
import { buildCollisionRects } from '../systems/Physics.js';
import { drawSprite } from '../rendering/PixelSprites.js';

export default class PlayState {
  constructor(game, levelIndex) {
    this.game = game;
    this.levelIndex = levelIndex;
    this.levelData = game.getLevelData(levelIndex);

    // Build world
    this.collisionRects = buildCollisionRects(this.levelData.tiles);
    this.platformTiles = Platform.buildTiles(this.levelData.tiles);
    this.levelWidth = this.levelData.tiles[0].length;
    this.levelHeight = this.levelData.tiles.length;

    // Create player
    const sp = this.levelData.playerStart;
    this.player = new Player(sp.x, sp.y);

    // Create gems
    this.gems = this.levelData.gems.map(g => new Gem(g.x, g.y));
    this.gemsCollected = 0;
    this.totalGems = this.gems.length;

    // Lives
    this.lives = PLAYER_MAX_LIVES;

    // Camera
    this.camera = new Camera();

    // Particles
    this.particles = new ParticleSystem();

    // Timer
    this.startTime = performance.now();
    this.elapsedTime = 0;
  }

  update(input) {
    // Escape to menu
    if (input.escape) {
      this.game.goToMenu();
      return;
    }

    // Update timer
    this.elapsedTime = (performance.now() - this.startTime) / 1000;

    // Update player
    this.player.update(input, this.collisionRects);

    // Double jump particles
    if (this.player.didDoubleJump) {
      const sx = this.player.x + this.player.w / 2 - this.camera.x;
      const sy = this.player.y + this.player.h - this.camera.y;
      this.particles.emit(sx, sy, 8, ['#aaaaaa', '#888888', '#cccccc']);
    }

    // Check gem collection
    for (const gem of this.gems) {
      gem.update();
      if (gem.checkCollect(this.player)) {
        this.gemsCollected++;
        // Emit particles at gem screen position
        const sx = gem.baseX - this.camera.x + 5;
        const sy = gem.baseY - this.camera.y + 5;
        this.particles.emit(sx, sy, 15);

        // Check level complete
        if (this.gemsCollected >= this.totalGems) {
          this.game.completeLevel(this.levelIndex, this.elapsedTime);
          return;
        }
      }
    }

    // Update particles
    this.particles.update();

    // Camera follow
    this.camera.follow(this.player, this.levelWidth, this.levelHeight);

    // Fall off screen respawn
    if (this.player.y > this.levelHeight * TILE + RESPAWN_Y_THRESHOLD) {
      this.lives--;

      // Reset all gems
      for (const gem of this.gems) {
        gem.collected = false;
      }
      this.gemsCollected = 0;

      // Game over if out of lives
      if (this.lives <= 0) {
        this.game.gameOver(this.levelIndex);
        return;
      }

      this.player.respawn();
      this.camera.reset();
    }
  }

  render(renderer) {
    const ctx = renderer.ctx;

    renderer.clear();

    // Draw platforms
    Platform.render(ctx, this.platformTiles, this.camera);

    // Draw gems
    for (const gem of this.gems) {
      gem.render(ctx, this.camera);
    }

    // Draw player
    this.player.render(ctx, this.camera);

    // Draw particles (screen space)
    this.particles.render(ctx);

    // HUD
    this._renderHUD(renderer);
  }

  _renderHUD(renderer) {
    // Gem counter - top left
    const hudY = 6;
    drawSprite(renderer.ctx, 'gem', 6, hudY);
    renderer.drawTextWithShadow(
      `${this.gemsCollected} / ${this.totalGems}`,
      20, hudY + 1, UI_WHITE, 8
    );

    // Level name - top center
    renderer.drawTextWithShadow(
      this.levelData.name,
      CANVAS_WIDTH / 2, hudY + 1, UI_GOLD, 8, 'center'
    );

    // Timer - below level name
    renderer.drawTextWithShadow(
      formatTime(this.elapsedTime),
      CANVAS_WIDTH / 2, hudY + 12, UI_WHITE, 8, 'center'
    );

    // Hearts - top right
    const heartSpacing = 10;
    const heartStartX = CANVAS_WIDTH - 6 - (PLAYER_MAX_LIVES * heartSpacing);
    for (let i = 0; i < PLAYER_MAX_LIVES; i++) {
      const spriteName = i < this.lives ? 'heart' : 'heartEmpty';
      drawSprite(renderer.ctx, spriteName, heartStartX + i * heartSpacing, hudY);
    }
  }
}
