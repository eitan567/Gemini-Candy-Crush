import Phaser from 'phaser';
import { CandyType, LevelConfig } from '../../types';

export class MainScene extends Phaser.Scene {
  // Explicitly declare Phaser properties
  declare add: Phaser.GameObjects.GameObjectFactory;
  declare make: Phaser.GameObjects.GameObjectCreator;
  declare cameras: Phaser.Cameras.Scene2D.CameraManager;
  declare input: Phaser.Input.InputPlugin;
  declare tweens: Phaser.Tweens.TweenManager;
  declare time: Phaser.Time.Clock;
  declare scene: Phaser.Scenes.ScenePlugin;
  declare sound: Phaser.Sound.BaseSoundManager;
  declare scale: Phaser.Scale.ScaleManager;
  declare textures: Phaser.Textures.TextureManager;

  private gridArray: (Phaser.GameObjects.Sprite | null)[][] = [];
  private tileGroup: Phaser.GameObjects.Group | null = null;
  private uiGroup: Phaser.GameObjects.Group | null = null;
  
  private rows = 8;
  private cols = 8;
  private tileSize = 64; // Base size, will scale dynamically
  private gridScale = 1;
  private xOffset = 0;
  private yOffset = 0;

  // Input handling variables
  private selectedTile: { r: number; c: number } | null = null;
  private dragOrigin: Phaser.Math.Vector2 | null = null;
  private isDragging = false;
  private canMove = false;

  private score = 0;
  private movesLeft = 0;
  private targetScore = 0;

  // UI Text Objects
  private scoreText!: Phaser.GameObjects.Text;
  private scoreLabel!: Phaser.GameObjects.Text;
  private movesText!: Phaser.GameObjects.Text;
  private movesLabel!: Phaser.GameObjects.Text;
  private targetText!: Phaser.GameObjects.Text;
  private targetLabel!: Phaser.GameObjects.Text;
  private levelText!: Phaser.GameObjects.Text;

  // Callback to update React state (Only for Game Over / Win events)
  public onStateUpdate?: (score: number, moves: number, target: number, gameOver: boolean, victory: boolean) => void;

  constructor() {
    super('MainScene');
  }

  preload() {
    // Check if textures are already loaded to prevent "Texture key already in use" errors and WebGL crashes on scene restart
    if (this.textures.exists('candy_0')) {
        return;
    }

    // --- HIGH QUALITY CANDY GENERATION (Canvas API) ---
    // Instead of flat Phaser graphics, we use raw Canvas to draw glossy, 3D-looking jellies.
    
    const colors = [
      '#ff2a2a', // 0: Red (Jelly Bean)
      '#2aff2a', // 1: Green (Square)
      '#2a2aff', // 2: Blue (Diamond)
      '#ffcc00', // 3: Yellow (Triangle)
      '#aa2aff', // 4: Purple (Hexagon)
      '#ffaa00'  // 5: Orange (Star)
    ];

    colors.forEach((colorStr, index) => {
      const canvas = document.createElement('canvas');
      canvas.width = 64;
      canvas.height = 64;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const cx = 32;
      const cy = 32;
      const size = 26; // Radius or half-width

      // Draw Shadow
      ctx.shadowColor = 'rgba(0,0,0,0.3)';
      ctx.shadowBlur = 6;
      ctx.shadowOffsetY = 4;

      // Draw Shape Base
      ctx.beginPath();
      
      switch (index) {
        case 0: // Red Circle / Sphere
          ctx.arc(cx, cy, size, 0, Math.PI * 2);
          break;
        case 1: // Green Rounded Square
          this.drawRoundedRect(ctx, cx - size, cy - size, size * 2, size * 2, 10);
          break;
        case 2: // Blue Diamond / Lozenge
          ctx.moveTo(cx, cy - size - 2);
          ctx.lineTo(cx + size, cy);
          ctx.lineTo(cx, cy + size + 2);
          ctx.lineTo(cx - size, cy);
          ctx.closePath();
          break;
        case 3: // Yellow Triangle
          ctx.moveTo(cx, cy - size);
          ctx.lineTo(cx + size, cy + size);
          ctx.lineTo(cx - size, cy + size);
          ctx.closePath();
          break;
        case 4: // Purple Hexagon
          for (let i = 0; i < 6; i++) {
            const angle = (Math.PI / 3) * i;
            const px = cx + size * Math.cos(angle);
            const py = cy + size * Math.sin(angle);
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          break;
        case 5: // Orange Star
          this.drawStar(ctx, cx, cy, 5, size, size / 2);
          break;
      }

      // Fill with Gradient (3D Effect)
      const grad = ctx.createRadialGradient(cx - 10, cy - 10, 2, cx, cy, size);
      grad.addColorStop(0, this.lightenColor(colorStr, 40)); // Highlight
      grad.addColorStop(0.3, colorStr); // Main color
      grad.addColorStop(1, this.darkenColor(colorStr, 30)); // Shadow
      ctx.fillStyle = grad;
      ctx.fill();

      // Reset Shadow for overlay details
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      // Inner Stroke/Bevel (Rim Light)
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(255,255,255,0.3)';
      ctx.stroke();

      // Specular Highlight (The "Glossy" look) - A white oval at top left
      ctx.beginPath();
      ctx.ellipse(cx - 8, cy - 10, 8, 5, -Math.PI / 4, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.fill();

      // Second smaller highlight
      ctx.beginPath();
      ctx.arc(cx - 12, cy - 12, 2, 0, Math.PI*2);
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.fill();

      // Add to Phaser Textures
      this.textures.addCanvas(`candy_${index}`, canvas);
    });

    // Block texture
    const blockCanvas = document.createElement('canvas');
    blockCanvas.width = 64;
    blockCanvas.height = 64;
    const bCtx = blockCanvas.getContext('2d');
    if (bCtx) {
        bCtx.fillStyle = '#2d2d44';
        bCtx.fillRect(0,0,64,64);
        bCtx.strokeStyle = '#3d3d5c';
        bCtx.lineWidth = 4;
        bCtx.strokeRect(2,2,60,60);
        this.textures.addCanvas('block', blockCanvas);
    }
  }

  // --- Canvas Helper Methods ---

  drawRoundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
    if (w < 2 * r) r = w / 2;
    if (h < 2 * r) r = h / 2;
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  drawStar(ctx: CanvasRenderingContext2D, cx: number, cy: number, spikes: number, outerRadius: number, innerRadius: number) {
      let rot = Math.PI / 2 * 3;
      let x = cx;
      let y = cy;
      const step = Math.PI / spikes;

      ctx.moveTo(cx, cy - outerRadius);
      for (let i = 0; i < spikes; i++) {
          x = cx + Math.cos(rot) * outerRadius;
          y = cy + Math.sin(rot) * outerRadius;
          ctx.lineTo(x, y);
          rot += step;

          x = cx + Math.cos(rot) * innerRadius;
          y = cy + Math.sin(rot) * innerRadius;
          ctx.lineTo(x, y);
          rot += step;
      }
      ctx.lineTo(cx, cy - outerRadius);
      ctx.closePath();
  }

  lightenColor(hex: string, percent: number) {
      const num = parseInt(hex.replace('#', ''), 16);
      const amt = Math.round(2.55 * percent);
      const R = (num >> 16) + amt;
      const G = (num >> 8 & 0x00FF) + amt;
      const B = (num & 0x0000FF) + amt;
      return '#' + (0x1000000 + (R < 255 ? R < 1 ? 0 : R : 255) * 0x10000 + (G < 255 ? G < 1 ? 0 : G : 255) * 0x100 + (B < 255 ? B < 1 ? 0 : B : 255)).toString(16).slice(1);
  }

  darkenColor(hex: string, percent: number) {
      const num = parseInt(hex.replace('#', ''), 16);
      const amt = Math.round(2.55 * percent);
      const R = (num >> 16) - amt;
      const G = (num >> 8 & 0x00FF) - amt;
      const B = (num & 0x0000FF) - amt;
      return '#' + (0x1000000 + (R > 0 ? R : 0) * 0x10000 + (G > 0 ? G : 0) * 0x100 + (B > 0 ? B : 0)).toString(16).slice(1);
  }

  create(data: { levelConfig?: LevelConfig } | undefined) {
    this.cameras.main.setBackgroundColor('#16213e');
    
    this.tileGroup = this.add.group();
    this.uiGroup = this.add.group();

    this.createHUD();
    
    // Handle screen resizing
    this.scale.on('resize', this.resize, this);
    this.resize({ width: this.scale.width, height: this.scale.height });

    // Input handling
    this.input.on('pointerdown', this.onPointerDown, this);
    this.input.on('pointermove', this.onPointerMove, this);
    this.input.on('pointerup', this.onPointerUp, this);

    // Initial Level Start
    if (data && data.levelConfig) {
      this.startLevel(data.levelConfig);
    } else {
      // Safety check if levelConfig is missing
      console.warn("No level config provided to create, waiting for restart");
    }
  }

  resize(gameSize: { width: number, height: number }) {
      const width = gameSize.width;
      const height = gameSize.height;

      this.cameras.main.setViewport(0, 0, width, height);

      // Determine Grid Scale to fit screen
      // Reserve space for HUD (top 160px, bottom 50px)
      const topPadding = 180; // slightly more for the hud
      const availableHeight = height - (topPadding + 50); 
      const availableWidth = width - 40; // 20px padding

      const gridPixelSize = this.cols * 64; // Unscaled size
      
      const scaleX = availableWidth / gridPixelSize;
      const scaleY = availableHeight / gridPixelSize;
      
      this.gridScale = Math.min(scaleX, scaleY, 1); // Max scale 1 (don't pixelate up)
      this.tileSize = 64 * this.gridScale;

      this.xOffset = (width - (this.cols * this.tileSize)) / 2;
      this.yOffset = topPadding + ((availableHeight - (this.rows * this.tileSize)) / 2); // Start below HUD

      // Reposition all existing tiles
      if (this.gridArray.length > 0) {
          for(let r=0; r<this.rows; r++) {
              for(let c=0; c<this.cols; c++) {
                  const tile = this.gridArray[r][c];
                  if (tile) {
                      tile.setPosition(
                          c * this.tileSize + this.tileSize / 2 + this.xOffset,
                          r * this.tileSize + this.tileSize / 2 + this.yOffset
                      );
                      tile.setScale(this.gridScale);
                  }
              }
          }
      }
      
      // Reposition HUD elements
      this.repositionHUD(width);
  }

  createHUD() {
      const style = { font: '24px Fredoka', fill: '#ffffff', stroke: '#000000', strokeThickness: 4 };
      const labelStyle = { font: '16px Fredoka', fill: '#aaaaaa' };
      const bigStyle = { font: '42px Fredoka', fill: '#ffd700', stroke: '#000000', strokeThickness: 6 };

      // Top Bar Background
      const bg = this.add.graphics();
      bg.fillStyle(0x000000, 0.5); // Darker background for better contrast
      bg.fillRect(0, 0, 4000, 160); // Increased height to accommodate lower text
      this.uiGroup?.add(bg);

      // Level Text (Top Center above everything)
      this.levelText = this.add.text(0, 30, "Level 1", { font: '20px Fredoka', fill: '#ff66b2', stroke: '#000000', strokeThickness: 3 });
      this.levelText.setOrigin(0.5, 0);

      // Score Group (Left) - Moved down y=75/100
      this.scoreLabel = this.add.text(0, 75, "SCORE", labelStyle).setOrigin(0.5, 0);
      this.scoreText = this.add.text(0, 100, "0", style).setOrigin(0.5, 0);

      // Moves Group (Center) - Moved down y=70/95
      this.movesLabel = this.add.text(0, 70, "MOVES", { font: '18px Fredoka', fill: '#ffffff' }).setOrigin(0.5, 0);
      this.movesText = this.add.text(0, 95, "20", bigStyle).setOrigin(0.5, 0);

      // Target Group (Right) - Moved down y=75/100
      this.targetLabel = this.add.text(0, 75, "TARGET", labelStyle).setOrigin(0.5, 0);
      this.targetText = this.add.text(0, 100, "2000", style).setOrigin(0.5, 0);

      // Add to Group
      this.uiGroup?.add(this.levelText);
      this.uiGroup?.add(this.scoreLabel);
      this.uiGroup?.add(this.scoreText);
      this.uiGroup?.add(this.movesLabel);
      this.uiGroup?.add(this.movesText);
      this.uiGroup?.add(this.targetLabel);
      this.uiGroup?.add(this.targetText);
  }

  repositionHUD(width: number) {
      const center = width / 2;
      // Pull columns in slightly to avoid corner buttons (20% and 80% instead of 15/85)
      const colLeft = width * 0.20;
      const colRight = width * 0.80;

      // Level Text
      this.levelText.x = center;

      // Left Column (Score)
      this.scoreLabel.x = colLeft;
      this.scoreText.x = colLeft;

      // Center Column (Moves)
      this.movesLabel.x = center;
      this.movesText.x = center;

      // Right Column (Target)
      this.targetLabel.x = colRight;
      this.targetText.x = colRight;
  }

  updateHUD() {
      this.scoreText.setText(this.score.toString());
      this.movesText.setText(this.movesLeft.toString());
      this.targetText.setText(this.targetScore.toString());

      // Colors
      if (this.movesLeft <= 5) this.movesText.setColor('#ff4d4d');
      else this.movesText.setColor('#ffd700');

      if (this.score >= this.targetScore) this.scoreText.setColor('#4dff4d');
      else this.scoreText.setColor('#ffffff');
  }

  // --- Sound Generation Helpers (Web Audio API) ---
  
  private playTone(freq: number, duration: number, type: 'sine' | 'square' | 'triangle' | 'sawtooth' = 'sine', volume: number = 0.1) {
    const ctx = this.sound.context as AudioContext;
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  }

  private playSwapSound() { this.playTone(300, 0.15, 'sine', 0.05); }
  private playInvalidSound() { this.playTone(150, 0.3, 'sawtooth', 0.05); }
  private playMatchSound() { this.playTone(523.25, 0.1, 'sine', 0.05); setTimeout(() => this.playTone(659.25, 0.1, 'sine', 0.05), 50); }
  private playWinSound() {
    const notes = [523.25, 659.25, 783.99, 1046.50];
    notes.forEach((note, i) => setTimeout(() => this.playTone(note, 0.3, 'triangle', 0.1), i * 150));
  }
  private playLoseSound() {
    const notes = [392.00, 369.99, 349.23, 329.63];
    notes.forEach((note, i) => setTimeout(() => this.playTone(note, 0.4, 'sawtooth', 0.05), i * 200));
  }

  // --- Game Logic ---

  startLevel(config: LevelConfig) {
    if (!config) return;

    this.score = 0;
    this.movesLeft = config.moves;
    this.targetScore = config.targetScore;
    this.levelText.setText(config.description || "Custom Level");
    this.updateHUD();

    this.gridArray = [];
    this.tileGroup?.clear(true, true);

    // Build Grid
    for (let r = 0; r < this.rows; r++) {
      this.gridArray[r] = [];
      for (let c = 0; c < this.cols; c++) {
        const type = config.layout[r][c];
        
        if (type === -1) {
          // Wall
          const x = c * this.tileSize + this.tileSize / 2 + this.xOffset;
          const y = r * this.tileSize + this.tileSize / 2 + this.yOffset;
          const block = this.add.sprite(x, y, 'block');
          block.setAlpha(0.5);
          block.setScale(this.gridScale);
          this.tileGroup?.add(block);
          this.gridArray[r][c] = null;
        } else {
          const tile = this.createTileSprite(r, c, type);
          tile.setScale(0);
          this.tweens.add({
             targets: tile,
             scale: this.gridScale,
             duration: 400,
             delay: r * 50 + c * 50,
             ease: 'Back.easeOut'
          });
          this.gridArray[r][c] = tile;
        }
      }
    }

    this.canMove = true;
  }

  createTileSprite(r: number, c: number, type: number): Phaser.GameObjects.Sprite {
    const x = c * this.tileSize + this.tileSize / 2 + this.xOffset;
    const y = r * this.tileSize + this.tileSize / 2 + this.yOffset;
    if (type < 0 || type > 5) type = Math.floor(Math.random() * 6);
    
    const tile = this.add.sprite(x, y, `candy_${type}`);
    tile.setData('type', type);
    tile.setData('r', r);
    tile.setData('c', c);
    tile.setInteractive();
    tile.setScale(this.gridScale); // Apply scale
    
    this.tileGroup?.add(tile);
    return tile;
  }

  addTile(r: number, c: number, type: number): Phaser.GameObjects.Sprite {
    const x = c * this.tileSize + this.tileSize / 2 + this.xOffset;
    const targetY = r * this.tileSize + this.tileSize / 2 + this.yOffset;
    const startY = -150;

    if (type < 0 || type > 5) type = Math.floor(Math.random() * 6);

    const tile = this.add.sprite(x, startY, `candy_${type}`);
    tile.setData('type', type);
    tile.setData('r', r);
    tile.setData('c', c);
    tile.setInteractive();
    
    tile.setScale(0.2);

    this.tweens.add({
      targets: tile,
      y: targetY,
      duration: 600,
      ease: 'Bounce.easeOut'
    });

    this.tweens.add({
      targets: tile,
      scale: this.gridScale, // Grow to grid scale
      duration: 300,
      ease: 'Back.easeOut'
    });

    this.tileGroup?.add(tile);
    this.gridArray[r][c] = tile;
    return tile;
  }

  // --- Input Handling ---

  onPointerDown(pointer: Phaser.Input.Pointer) {
    if (!this.canMove || this.movesLeft <= 0) return;

    // Hit test needs to account for scale and offset
    const c = Math.floor((pointer.x - this.xOffset) / this.tileSize);
    const r = Math.floor((pointer.y - this.yOffset) / this.tileSize);

    if (r >= 0 && r < this.rows && c >= 0 && c < this.cols) {
       const tile = this.gridArray[r][c];
       if (tile) {
           this.selectedTile = { r, c };
           this.dragOrigin = new Phaser.Math.Vector2(tile.x, tile.y);
           this.isDragging = true;

           tile.setDepth(100);
           tile.setScale(this.gridScale * 1.2); // Pop a bit bigger than grid
           this.playTone(400, 0.05, 'sine', 0.05);
       }
    }
  }

  onPointerMove(pointer: Phaser.Input.Pointer) {
    if (!this.isDragging || !this.selectedTile || !this.canMove) return;

    const tile = this.gridArray[this.selectedTile.r][this.selectedTile.c];
    if (tile) {
        tile.x = pointer.x;
        tile.y = pointer.y;
    }
  }

  onPointerUp(pointer: Phaser.Input.Pointer) {
    if (!this.isDragging || !this.selectedTile || !this.dragOrigin) return;

    const draggedTile = this.gridArray[this.selectedTile.r][this.selectedTile.c];
    if (!draggedTile) {
        this.resetDragState();
        return;
    }

    const dropC = Math.floor((pointer.x - this.xOffset) / this.tileSize);
    const dropR = Math.floor((pointer.y - this.yOffset) / this.tileSize);

    let validDrop = false;
    let targetTile: Phaser.GameObjects.Sprite | null = null;

    if (dropR >= 0 && dropR < this.rows && dropC >= 0 && dropC < this.cols) {
        const diffR = Math.abs(dropR - this.selectedTile.r);
        const diffC = Math.abs(dropC - this.selectedTile.c);
        
        if (diffR + diffC === 1) { 
            targetTile = this.gridArray[dropR][dropC];
            if (targetTile) { 
                validDrop = true;
            }
        }
    }

    if (validDrop && targetTile) {
        this.attemptSwap(this.selectedTile, { r: dropR, c: dropC }, draggedTile, targetTile);
    } else {
        this.tweens.add({
            targets: draggedTile,
            x: this.dragOrigin.x,
            y: this.dragOrigin.y,
            scale: this.gridScale,
            duration: 200,
            ease: 'Back.easeOut',
            onComplete: () => { draggedTile.setDepth(0); }
        });
    }

    this.resetDragState();
  }

  resetDragState() {
      this.selectedTile = null;
      this.dragOrigin = null;
      this.isDragging = false;
  }

  attemptSwap(pos1: { r: number, c: number }, pos2: { r: number, c: number }, tile1: Phaser.GameObjects.Sprite, tile2: Phaser.GameObjects.Sprite) {
    this.canMove = false;
    this.playSwapSound();

    const t1TargetX = pos2.c * this.tileSize + this.tileSize / 2 + this.xOffset;
    const t1TargetY = pos2.r * this.tileSize + this.tileSize / 2 + this.yOffset;
    const t2TargetX = this.dragOrigin!.x;
    const t2TargetY = this.dragOrigin!.y;

    this.gridArray[pos1.r][pos1.c] = tile2;
    this.gridArray[pos2.r][pos2.c] = tile1;

    tile1.setData('r', pos2.r); tile1.setData('c', pos2.c);
    tile2.setData('r', pos1.r); tile2.setData('c', pos1.c);

    tile1.setScale(this.gridScale);
    tile1.setDepth(0);

    this.tweens.add({ targets: tile1, x: t1TargetX, y: t1TargetY, duration: 200, ease: 'Power2' });
    this.tweens.add({
        targets: tile2, x: t2TargetX, y: t2TargetY, duration: 200, ease: 'Power2',
        onComplete: () => {
            if (this.matchCheck()) {
                this.movesLeft--;
                this.updateHUD(); // Update In-Game HUD
                this.processMatches();
            } else {
                this.swapTilesReverse(pos1, pos2);
            }
        }
    });
  }

  swapTilesReverse(pos1: { r: number, c: number }, pos2: { r: number, c: number }) {
    this.playInvalidSound();
    const tile1 = this.gridArray[pos2.r][pos2.c]!; 
    const tile2 = this.gridArray[pos1.r][pos1.c]!; 

    this.gridArray[pos1.r][pos1.c] = tile1;
    this.gridArray[pos2.r][pos2.c] = tile2;

    tile1.setData('r', pos1.r); tile1.setData('c', pos1.c);
    tile2.setData('r', pos2.r); tile2.setData('c', pos2.c);

    this.tweens.add({ targets: tile1, x: pos1.c * this.tileSize + this.tileSize / 2 + this.xOffset, y: pos1.r * this.tileSize + this.tileSize / 2 + this.yOffset, duration: 300, ease: 'Power2' });
    this.tweens.add({ targets: tile2, x: pos2.c * this.tileSize + this.tileSize / 2 + this.xOffset, y: pos2.r * this.tileSize + this.tileSize / 2 + this.yOffset, duration: 300, ease: 'Power2', onComplete: () => { this.canMove = true; } });
  }

  matchCheck(): boolean {
    const matches = new Set<Phaser.GameObjects.Sprite>();

    // Horizontal
    for (let r = 0; r < this.rows; r++) {
      let currentType = -1;
      let count = 0;
      for (let c = 0; c < this.cols; c++) {
        const tile = this.gridArray[r][c];
        if (!tile) { currentType = -1; count = 0; continue; }
        const type = tile.getData('type');
        if (type === currentType) { count++; } else { if (count >= 3) { for (let i = 1; i <= count; i++) matches.add(this.gridArray[r][c - i]!); } currentType = type; count = 1; }
      }
      if (count >= 3) { for (let i = 1; i <= count; i++) matches.add(this.gridArray[r][this.cols - i]!); }
    }
    // Vertical
    for (let c = 0; c < this.cols; c++) {
      let currentType = -1;
      let count = 0;
      for (let r = 0; r < this.rows; r++) {
        const tile = this.gridArray[r][c];
        if (!tile) { currentType = -1; count = 0; continue; }
        const type = tile.getData('type');
        if (type === currentType) { count++; } else { if (count >= 3) { for (let i = 1; i <= count; i++) matches.add(this.gridArray[r - i][c]!); } currentType = type; count = 1; }
      }
      if (count >= 3) { for (let i = 1; i <= count; i++) matches.add(this.gridArray[this.rows - i][c]!); }
    }
    return matches.size > 0;
  }

  processMatches() {
    // Basic match collection logic same as matchCheck but safer
    const matches = new Set<Phaser.GameObjects.Sprite>();
    
    for (let r = 0; r < this.rows; r++) {
        for (let c = 0; c < this.cols - 2; c++) {
            const t1 = this.gridArray[r][c], t2 = this.gridArray[r][c+1], t3 = this.gridArray[r][c+2];
            if (t1 && t2 && t3 && t1.getData('type') === t2.getData('type') && t1.getData('type') === t3.getData('type')) {
                matches.add(t1); matches.add(t2); matches.add(t3);
            }
        }
    }
    for (let c = 0; c < this.cols; c++) {
        for (let r = 0; r < this.rows - 2; r++) {
            const t1 = this.gridArray[r][c], t2 = this.gridArray[r+1][c], t3 = this.gridArray[r+2][c];
            if (t1 && t2 && t3 && t1.getData('type') === t2.getData('type') && t1.getData('type') === t3.getData('type')) {
                matches.add(t1); matches.add(t2); matches.add(t3);
            }
        }
    }

    if (matches.size === 0) { this.canMove = true; return; }

    this.playMatchSound();
    this.score += matches.size * 10;
    this.updateHUD();

    const tilesToRemove = Array.from(matches);
    let removedCount = 0;

    tilesToRemove.forEach(tile => {
        const r = tile.getData('r');
        const c = tile.getData('c');
        this.gridArray[r][c] = null; 
        
        const emitter = this.add.particles(tile.x, tile.y, 'candy_' + tile.getData('type'), {
            speed: { min: 50, max: 150 }, scale: { start: 0.5, end: 0 }, alpha: { start: 1, end: 0 }, lifespan: 400, quantity: 5, blendMode: 'ADD'
        });
        this.time.delayedCall(400, () => emitter.destroy());
        
        this.tweens.add({
            targets: tile, scaleX: 0, scaleY: 0, alpha: 0, angle: 180, duration: 250, ease: 'Back.easeIn',
            onComplete: () => {
                tile.destroy();
                removedCount++;
                if (removedCount === tilesToRemove.length) {
                    this.time.delayedCall(50, () => this.applyGravity());
                }
            }
        });
    });
  }

  applyGravity() {
    let moves = 0;
    const maxDropDuration = 500;
    
    for (let c = 0; c < this.cols; c++) {
        let emptySlots = 0;
        for (let r = this.rows - 1; r >= 0; r--) {
            if (this.gridArray[r][c] === null) {
                emptySlots++;
            } else if (emptySlots > 0) {
                const tile = this.gridArray[r][c]!;
                const targetRow = r + emptySlots;
                this.gridArray[targetRow][c] = tile;
                this.gridArray[r][c] = null;
                tile.setData('r', targetRow);
                const targetY = targetRow * this.tileSize + this.tileSize / 2 + this.yOffset;
                const distance = targetY - tile.y;
                const duration = Math.min(distance * 1.5, 600); 

                this.tweens.add({ targets: tile, y: targetY, duration: duration, ease: 'Bounce.easeOut' });
                moves++;
            }
        }
    }

    let maxSpawnDelay = 0;
    for (let c = 0; c < this.cols; c++) {
        for (let r = 0; r < this.rows; r++) {
             if (this.gridArray[r][c] === null) {
                 const type = Math.floor(Math.random() * 6);
                 const targetY = r * this.tileSize + this.tileSize / 2 + this.yOffset;
                 const startY = -this.tileSize * 2; 
                 
                 const newTile = this.add.sprite(c * this.tileSize + this.tileSize / 2 + this.xOffset, startY, `candy_${type}`);
                 newTile.setData('type', type); newTile.setData('r', r); newTile.setData('c', c); newTile.setInteractive();
                 newTile.setScale(0); 
                 this.gridArray[r][c] = newTile;
                 this.tileGroup?.add(newTile);

                 const duration = 500 + (r * 50);
                 this.tweens.add({ targets: newTile, y: targetY, duration: duration, ease: 'Bounce.easeOut', delay: c * 50 });
                 this.tweens.add({ targets: newTile, scale: this.gridScale, duration: 300, ease: 'Back.easeOut', delay: c * 50 });
                 if (duration > maxSpawnDelay) maxSpawnDelay = duration;
             }
        }
    }

    this.time.delayedCall(maxSpawnDelay + 200, () => {
        if (this.matchCheck()) {
            this.processMatches();
        } else {
            this.canMove = true;
            if (this.movesLeft === 0 && this.score < this.targetScore) {
                this.playLoseSound();
                this.triggerGameOver(false);
            } else if (this.score >= this.targetScore) {
                this.playWinSound();
                this.triggerGameOver(true);
            }
        }
    });
  }

  triggerGameOver(victory: boolean) {
      if (this.onStateUpdate) {
          this.onStateUpdate(this.score, this.movesLeft, this.targetScore, true, victory);
      }
  }
}