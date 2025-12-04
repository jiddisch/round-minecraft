import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  HostListener,
  inject,
  NgZone,
  OnDestroy,
  OnInit,
  viewChild,
  ViewEncapsulation,
} from '@angular/core';
import { BlockType } from '../../../shared/models/game.model';
import { GameStore } from '../game.store';
import { GameUi } from '../ui/game-ui/game-ui';

type WorldBlock = BlockType | 'air';

interface Player {
  x: number;
  y: number;
  vx: number;
  vy: number;
  width: number;
  height: number;
  isGrounded: boolean;
  facingRight: boolean;
}

interface Drop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  type: BlockType;
  collected: boolean;
}

@Component({
  selector: 'app-game-scene',
  templateUrl: './game-scene.html',
  standalone: true,
  imports: [GameUi],
  styles: [
    `
      html,
      body {
        margin: 0;
        padding: 0;
        width: 100%;
        height: 100%;
        overflow: hidden;
        background-color: #7dd3fc;
      }
    `,
  ],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GameScene implements OnInit, OnDestroy {
  readonly canvasRef = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  readonly store = inject(GameStore);

  private readonly TILE_SIZE = 32;
  private readonly WORLD_WIDTH = 200;
  private readonly WORLD_HEIGHT = 64;
  private readonly GRAVITY = 0.6;
  private readonly JUMP_FORCE = -12;

  private ctx!: CanvasRenderingContext2D;
  private animationId: number | null = null;
  private world: WorldBlock[][] = [];
  private drops: Drop[] = [];

  private player: Player = {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    width: 20,
    height: 50,
    isGrounded: false,
    facingRight: true,
  };

  private keys: { [key: string]: boolean } = {};
  private mouseX = 0;
  private mouseY = 0;
  private cameraX = 0;
  private cameraY = 0;

  constructor(private cdr: ChangeDetectorRef, private ngZone: NgZone) {}

  ngOnInit(): void {
    this.initGame();

    this.ngZone.runOutsideAngular(() => {
      this.animate();
    });
  }

  ngOnDestroy(): void {
    if (this.animationId) cancelAnimationFrame(this.animationId);
  }

  // מניעת פתיחת תפריט הדפדפן בלחיצה ימנית כדי לאפשר בנייה/אינטראקציה
  @HostListener('contextmenu', ['$event'])
  onContextMenu(event: MouseEvent) {
    event.preventDefault();
  }

  @HostListener('window:keydown', ['$event'])
  handleKeyDown(event: KeyboardEvent) {
    // החזרתי את מקש E לפעולה
    if (event.code === 'KeyE') {
      this.store.toggleInventory();
      if (this.store.isInventoryOpen()) {
        this.keys = {}; // איפוס תנועה כשהמלאי נפתח
      }
      return;
    }

    if (event.code === 'Escape' && this.store.isInventoryOpen()) {
      this.store.setInventoryOpen(false);
      return;
    }

    if (!this.store.isInventoryOpen()) {
      this.keys[event.code] = true;

      // קיצורי מקלדת לבחירת בלוקים
      if (event.key === '1') this.store.setSelectedBlock(BlockType.DIRT);
      if (event.key === '2') this.store.setSelectedBlock(BlockType.STONE);
      if (event.key === '3') this.store.setSelectedBlock(BlockType.WOOD);
      if (event.key === '4') this.store.setSelectedBlock(BlockType.LEAVES);
      if (event.key === '5') this.store.setSelectedBlock(BlockType.GRASS);
      if (event.key === '6') this.store.setSelectedBlock(BlockType.CRAFTING_TABLE);
    }
  }

  @HostListener('window:keyup', ['$event'])
  handleKeyUp(event: KeyboardEvent) {
    this.keys[event.code] = false;
  }

  // --- MOUSE HANDLERS ---

  onCanvasMouseMove(e: MouseEvent): void {
    this.mouseX = e.clientX;
    this.mouseY = e.clientY;
  }

  onCanvasMouseDown(e: MouseEvent): void {
    if (this.store.isInventoryOpen()) return;

    // כפתור שמאלי (0) לחפירה
    if (e.button === 0) {
      this.handleInteraction('dig');
    }
    // כפתור ימני (2) לאינטראקציה או בנייה
    else if (e.button === 2) {
      this.handleInteraction('interact');
    }
  }

  // --- GAME LOGIC ---

  private handleInteraction(action: 'dig' | 'interact'): void {
    const worldX = this.mouseX + this.cameraX;
    const worldY = this.mouseY + this.cameraY;
    const tileX = Math.floor(worldX / this.TILE_SIZE);
    const tileY = Math.floor(worldY / this.TILE_SIZE);

    if (tileX < 0 || tileX >= this.WORLD_WIDTH || tileY < 0 || tileY >= this.WORLD_HEIGHT) return;

    const dx =
      this.player.x + this.player.width / 2 - (tileX * this.TILE_SIZE + this.TILE_SIZE / 2);
    const dy =
      this.player.y + this.player.height / 2 - (tileY * this.TILE_SIZE + this.TILE_SIZE / 2);
    const dist = Math.sqrt(dx * dx + dy * dy);

    // מרחק אינטראקציה מקסימלי
    if (dist < this.TILE_SIZE * 5) {
      const targetBlock = this.world[tileX][tileY];

      // לוגיקת אינטראקציה (לחיצה ימנית)
      if (action === 'interact') {
        // 1. קודם כל בודקים אם לחצנו על שולחן עבודה קיים
        if (targetBlock === BlockType.CRAFTING_TABLE) {
          this.ngZone.run(() => {
            this.store.setInventoryOpen(true);
          });
          this.keys = {};
          return;
        }

        // 2. אם לא לחצנו על שולחן, מנסים לבנות (אם המשבצת ריקה)
        if (targetBlock === 'air') {
          this.buildBlock(tileX, tileY);
        }
      }

      // לוגיקת חפירה (לחיצה שמאלית)
      else if (action === 'dig') {
        if (targetBlock !== 'air') {
          const dirX = this.player.x > tileX * this.TILE_SIZE ? 1 : -1;
          this.spawnDrop(
            tileX * this.TILE_SIZE + 16,
            tileY * this.TILE_SIZE + 16,
            targetBlock,
            dirX
          );
          this.world[tileX][tileY] = 'air';
        }
      }
    }
  }

  private buildBlock(tileX: number, tileY: number): void {
    const selected = this.store.selectedBlock();
    const blockRect = {
      x: tileX * this.TILE_SIZE,
      y: tileY * this.TILE_SIZE,
      w: this.TILE_SIZE,
      h: this.TILE_SIZE,
    };

    // בדיקה שהשחקן לא בונה בתוך עצמו
    if (
      !this.checkRectCollision(
        this.player.x,
        this.player.y,
        this.player.width,
        this.player.height,
        blockRect.x,
        blockRect.y,
        blockRect.w,
        blockRect.h
      )
    ) {
      // ניסיון להשתמש בבלוק מהמלאי
      if (this.store.useItem(selected)) {
        this.world[tileX][tileY] = selected;
      }
    }
  }

  // --- שאר הקוד נשאר זהה ---

  private getGroundHeight(x: number): number {
    return Math.floor(this.WORLD_HEIGHT / 2 + Math.sin(x / 12) * 6 + Math.sin(x / 30) * 6);
  }

  private initGame(): void {
    const canvas = this.canvasRef().nativeElement;
    this.ctx = canvas.getContext('2d', { alpha: false })!;
    this.resize();
    window.addEventListener('resize', () => this.resize());

    // Generate Terrain
    for (let x = 0; x < this.WORLD_WIDTH; x++) {
      this.world[x] = [];
      const groundHeight = this.getGroundHeight(x);
      for (let y = 0; y < this.WORLD_HEIGHT; y++) {
        if (y < groundHeight) this.world[x][y] = 'air';
        else if (y === groundHeight) this.world[x][y] = BlockType.GRASS;
        else if (y > groundHeight && y < groundHeight + 6) this.world[x][y] = BlockType.DIRT;
        else this.world[x][y] = BlockType.STONE;
      }
    }

    // Generate Trees
    for (let x = 5; x < this.WORLD_WIDTH - 5; x++) {
      const groundHeight = this.getGroundHeight(x);
      if (this.world[x][groundHeight] === BlockType.GRASS && Math.random() < 0.08) {
        this.createTree(x, groundHeight);
      }
    }

    // Spawn Player
    const spawnX = Math.floor(this.WORLD_WIDTH / 2);
    let spawnY = 0;
    while (spawnY < this.WORLD_HEIGHT && this.world[spawnX][spawnY] === 'air') spawnY++;
    this.player.x = spawnX * this.TILE_SIZE;
    this.player.y = (spawnY - 2) * this.TILE_SIZE;
  }

  private createTree(x: number, groundY: number): void {
    const height = 4 + Math.floor(Math.random() * 3);
    for (let i = 1; i <= height; i++) {
      if (groundY - i >= 0) this.world[x][groundY - i] = BlockType.WOOD;
    }
    for (let lx = x - 2; lx <= x + 2; lx++) {
      for (let ly = groundY - height - 2; ly <= groundY - height; ly++) {
        if (lx >= 0 && lx < this.WORLD_WIDTH && ly >= 0 && ly < this.WORLD_HEIGHT) {
          if (this.world[lx][ly] === 'air') this.world[lx][ly] = BlockType.LEAVES;
        }
      }
    }
  }

  private resize(): void {
    const canvas = this.canvasRef().nativeElement;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }

  private spawnDrop(x: number, y: number, type: BlockType, dirX: number): void {
    this.drops.push({
      x,
      y,
      vx: dirX * 2 + (Math.random() - 0.5) * 2,
      vy: -5,
      type,
      collected: false,
    });
  }

  private updateDrops(): void {
    if (this.store.isInventoryOpen()) return;

    for (let i = this.drops.length - 1; i >= 0; i--) {
      const drop = this.drops[i];
      drop.vy += this.GRAVITY;
      drop.x += drop.vx;
      drop.y += drop.vy;

      const tileX = Math.floor(drop.x / this.TILE_SIZE);
      const tileY = Math.floor(drop.y / this.TILE_SIZE);

      if (tileX >= 0 && tileX < this.WORLD_WIDTH && tileY >= 0 && tileY < this.WORLD_HEIGHT) {
        const block = this.world[tileX][tileY];
        if (block !== 'air' && block !== BlockType.LEAVES) {
          drop.y = tileY * this.TILE_SIZE - 8;
          drop.vy = 0;
          drop.vx *= 0.8;
        }
      }

      const dx = this.player.x + this.player.width / 2 - drop.x;
      const dy = this.player.y + this.player.height / 2 - drop.y;
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (dist < 100) {
        drop.x += dx * 0.08;
        drop.y += dy * 0.08;
      }

      if (dist < 20) {
        this.store.collectItem(drop.type);
        this.drops.splice(i, 1);
      }
    }
  }

  private checkRectCollision(
    x1: number,
    y1: number,
    w1: number,
    h1: number,
    x2: number,
    y2: number,
    w2: number,
    h2: number
  ): boolean {
    return x1 < x2 + w2 && x1 + w1 > x2 && y1 < y2 + h2 && y1 + h1 > y2;
  }

  private updatePhysics(): void {
    if (this.store.isInventoryOpen()) return;

    if (this.keys['KeyA'] || this.keys['ArrowLeft']) {
      this.player.vx = -6;
      this.player.facingRight = false;
    } else if (this.keys['KeyD'] || this.keys['ArrowRight']) {
      this.player.vx = 6;
      this.player.facingRight = true;
    } else {
      this.player.vx *= 0.8;
    }

    if ((this.keys['Space'] || this.keys['ArrowUp']) && this.player.isGrounded) {
      this.player.vy = this.JUMP_FORCE;
      this.player.isGrounded = false;
    }

    this.player.vy += this.GRAVITY;

    this.player.x += this.player.vx;
    this.checkCollision(true);

    this.player.y += this.player.vy;
    this.player.isGrounded = false;
    this.checkCollision(false);

    if (this.player.y > this.WORLD_HEIGHT * this.TILE_SIZE) {
      this.player.y = 0;
      this.player.vy = 0;
    }

    this.updateDrops();
  }

  private checkCollision(checkX: boolean): void {
    const startX = Math.floor(this.player.x / this.TILE_SIZE);
    const endX = Math.floor((this.player.x + this.player.width) / this.TILE_SIZE);
    const startY = Math.floor(this.player.y / this.TILE_SIZE);
    const endY = Math.floor((this.player.y + this.player.height) / this.TILE_SIZE);

    for (let y = startY; y <= endY; y++) {
      for (let x = startX; x <= endX; x++) {
        if (x >= 0 && x < this.WORLD_WIDTH && y >= 0 && y < this.WORLD_HEIGHT) {
          if (this.world[x][y] !== 'air') {
            if (checkX) {
              if (this.player.vx > 0) {
                this.player.x = x * this.TILE_SIZE - this.player.width - 0.1;
              } else if (this.player.vx < 0) {
                this.player.x = (x + 1) * this.TILE_SIZE + 0.1;
              }
              this.player.vx = 0;
            } else {
              if (this.player.vy > 0) {
                this.player.y = y * this.TILE_SIZE - this.player.height - 0.1;
                this.player.isGrounded = true;
              } else if (this.player.vy < 0) {
                this.player.y = (y + 1) * this.TILE_SIZE + 0.1;
              }
              this.player.vy = 0;
            }
            return;
          }
        }
      }
    }
  }

  public getBlockColor(type: WorldBlock): string {
    switch (type) {
      case BlockType.GRASS:
        return '#4ade80';
      case BlockType.DIRT:
        return '#854d0e';
      case BlockType.STONE:
        return '#64748b';
      case BlockType.WOOD:
        return '#451a03';
      case BlockType.LEAVES:
        return '#166534';
      case BlockType.PLANKS:
        return '#fdba74';
      case BlockType.CRAFTING_TABLE:
        return '#8d6e63';
      default:
        return 'transparent';
    }
  }

  private render(): void {
    const canvas = this.canvasRef().nativeElement;

    let targetCamX = this.player.x - canvas.width / 2 + this.player.width / 2;
    let targetCamY = this.player.y - canvas.height / 2;

    this.cameraX += (targetCamX - this.cameraX) * 0.1;
    this.cameraY += (targetCamY - this.cameraY) * 0.1;

    this.cameraX = Math.max(
      0,
      Math.min(this.cameraX, this.WORLD_WIDTH * this.TILE_SIZE - canvas.width)
    );
    this.cameraY = Math.max(
      0,
      Math.min(this.cameraY, this.WORLD_HEIGHT * this.TILE_SIZE - canvas.height)
    );

    this.ctx.fillStyle = '#7dd3fc';
    this.ctx.fillRect(0, 0, canvas.width, canvas.height);

    this.ctx.save();
    this.ctx.translate(-Math.floor(this.cameraX), -Math.floor(this.cameraY));

    const startCol = Math.floor(this.cameraX / this.TILE_SIZE);
    const endCol = startCol + canvas.width / this.TILE_SIZE + 1;
    const startRow = Math.floor(this.cameraY / this.TILE_SIZE);
    const endRow = startRow + canvas.height / this.TILE_SIZE + 1;

    for (let x = startCol; x <= endCol; x++) {
      for (let y = startRow; y <= endRow; y++) {
        if (x >= 0 && x < this.WORLD_WIDTH && y >= 0 && y < this.WORLD_HEIGHT) {
          const block = this.world[x][y];
          if (block !== 'air') {
            this.ctx.fillStyle = this.getBlockColor(block);
            this.ctx.fillRect(
              x * this.TILE_SIZE,
              y * this.TILE_SIZE,
              this.TILE_SIZE,
              this.TILE_SIZE
            );

            // Texture effect
            this.ctx.fillStyle = 'rgba(255,255,255,0.1)';
            this.ctx.fillRect(x * this.TILE_SIZE, y * this.TILE_SIZE, this.TILE_SIZE, 4);
            this.ctx.fillStyle = 'rgba(0,0,0,0.1)';
            this.ctx.fillRect(
              x * this.TILE_SIZE,
              y * this.TILE_SIZE + this.TILE_SIZE - 4,
              this.TILE_SIZE,
              4
            );

            // עיצוב מיוחד לשולחן העבודה
            if (block === BlockType.CRAFTING_TABLE) {
              this.ctx.fillStyle = '#5d4037';
              this.ctx.fillRect(
                x * this.TILE_SIZE + 4,
                y * this.TILE_SIZE + 4,
                this.TILE_SIZE - 8,
                this.TILE_SIZE - 8
              );
            }
          }
        }
      }
    }

    for (const drop of this.drops) {
      this.ctx.fillStyle = this.getBlockColor(drop.type);
      this.ctx.fillRect(drop.x - 4, drop.y - 4, 8, 8);
      this.ctx.strokeStyle = 'black';
      this.ctx.lineWidth = 1;
      this.ctx.strokeRect(drop.x - 4, drop.y - 4, 8, 8);
    }

    const px = Math.floor(this.player.x);
    const py = Math.floor(this.player.y);

    this.ctx.fillStyle = '#fcd34d';
    this.ctx.fillRect(px + 2, py, 16, 14);

    this.ctx.fillStyle = '#3b82f6';
    this.ctx.fillRect(px, py + 14, 20, 20);

    this.ctx.fillStyle = '#fcd34d';
    if (this.player.facingRight) this.ctx.fillRect(px + 14, py + 14, 6, 16);
    else this.ctx.fillRect(px, py + 14, 6, 16);

    this.ctx.fillStyle = '#1e3a8a';
    this.ctx.fillRect(px + 2, py + 34, 6, 16);
    this.ctx.fillRect(px + 12, py + 34, 6, 16);

    const worldMouseX = this.mouseX + this.cameraX;
    const worldMouseY = this.mouseY + this.cameraY;
    const tileX = Math.floor(worldMouseX / this.TILE_SIZE);
    const tileY = Math.floor(worldMouseY / this.TILE_SIZE);

    if (tileX >= 0 && tileX < this.WORLD_WIDTH && tileY >= 0 && tileY < this.WORLD_HEIGHT) {
      this.ctx.strokeStyle = 'white';
      this.ctx.lineWidth = 2;
      this.ctx.strokeRect(
        tileX * this.TILE_SIZE,
        tileY * this.TILE_SIZE,
        this.TILE_SIZE,
        this.TILE_SIZE
      );
    }

    this.ctx.restore();
  }

  private animate(): void {
    this.updatePhysics();
    this.render();
    this.animationId = requestAnimationFrame(() => this.animate());
  }
}
