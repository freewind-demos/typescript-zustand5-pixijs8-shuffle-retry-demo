import { Application, Container, Graphics, Text, TextStyle } from 'pixi.js';
import { useGameStore, CANDY_COLORS, GRID_COLS, GRID_ROWS } from './store';
import gsap from 'gsap';

const CELL_SIZE = 60;
const GRID_OFFSET_X = 40;
const GRID_OFFSET_Y = 80;

let app: Application;
let gridContainer: Container;
let candyGraphics: Map<number, Graphics> = new Map();
let statusText: Text;

export async function initRenderer() {
  app = new Application();
  await app.init({
    width: GRID_COLS * CELL_SIZE + GRID_OFFSET_X * 2,
    height: GRID_ROWS * CELL_SIZE + GRID_OFFSET_Y + 80,
    backgroundColor: 0x1a1a2e,
  });

  document.querySelector<HTMLDivElement>('#app')!.appendChild(app.canvas);

  const title = new Text({
    text: '糖果消消乐 - 重排死局处理',
    style: new TextStyle({
      fontSize: 24,
      fill: 0xffffff,
      fontWeight: 'bold',
    }),
  });
  title.x = GRID_OFFSET_X;
  title.y = 20;
  app.stage.addChild(title);

  statusText = new Text({
    text: '状态: 正常',
    style: new TextStyle({
      fontSize: 16,
      fill: 0xaaaaaa,
    }),
  });
  statusText.x = GRID_OFFSET_X;
  statusText.y = GRID_ROWS * CELL_SIZE + GRID_OFFSET_Y + 10;
  app.stage.addChild(statusText);

  gridContainer = new Container();
  gridContainer.x = GRID_OFFSET_X;
  gridContainer.y = GRID_OFFSET_Y;
  app.stage.addChild(gridContainer);

  const bg = new Graphics();
  bg.rect(0, 0, GRID_COLS * CELL_SIZE, GRID_ROWS * CELL_SIZE);
  bg.fill({ color: 0x16213e, alpha: 0.5 });
  gridContainer.addChild(bg);

  for (let r = 0; r < GRID_ROWS; r++) {
    for (let c = 0; c < GRID_COLS; c++) {
      const cellBg = new Graphics();
      cellBg.rect(c * CELL_SIZE + 2, r * CELL_SIZE + 2, CELL_SIZE - 4, CELL_SIZE - 4);
      cellBg.stroke({ color: 0x0f3460, width: 1, alpha: 0.5 });
      gridContainer.addChild(cellBg);
    }
  }

  const state = useGameStore.getState();
  state.initGrid();
  renderGrid();

  useGameStore.subscribe((state) => {
    renderGrid();
    if (state.isShuffling) {
      statusText.text = '状态: 洗牌中...';
      statusText.style.fill = 0xffd700;
    } else if (state.isDeadLock) {
      statusText.text = '状态: 检测到死局，准备重排...';
      statusText.style.fill = 0xff6b6b;
    } else if (state.shuffleCount > 0) {
      statusText.text = `状态: 已重排 ${state.shuffleCount} 次`;
      statusText.style.fill = 0x4ecdc4;
    } else {
      statusText.text = '状态: 正常';
      statusText.style.fill = 0xaaaaaa;
    }
  });

  app.canvas.addEventListener('click', (e) => {
    const rect = app.canvas.getBoundingClientRect();
    const x = e.clientX - rect.left - GRID_OFFSET_X;
    const y = e.clientY - rect.top - GRID_OFFSET_Y;
    const col = Math.floor(x / CELL_SIZE);
    const row = Math.floor(y / CELL_SIZE);

    if (row >= 0 && row < GRID_ROWS && col >= 0 && col < GRID_COLS) {
      useGameStore.getState().selectCandy(row, col);
    }
  });
}

function renderGrid() {
  const { grid } = useGameStore.getState();

  for (const [id, gfx] of candyGraphics) {
    gridContainer.removeChild(gfx);
    gfx.destroy();
  }
  candyGraphics.clear();

  for (let r = 0; r < GRID_ROWS; r++) {
    for (let c = 0; c < GRID_COLS; c++) {
      const candy = grid[r][c];
      if (candy.type === -1) continue;

      const gfx = new Graphics();
      const color = CANDY_COLORS[candy.type];
      const cx = c * CELL_SIZE + CELL_SIZE / 2;
      const cy = r * CELL_SIZE + CELL_SIZE / 2;
      const radius = CELL_SIZE / 2 - 6;

      gfx.circle(cx, cy, radius);
      gfx.fill(color);

      gfx.circle(cx - 5, cy - 5, 4);
      gfx.fill({ color: 0xffffff, alpha: 0.4 });

      if (candy.isMatching) {
        gfx.circle(cx, cy, radius + 2);
        gfx.stroke({ color: 0xffffff, width: 2, alpha: 0.8 });
      }

      gfx.eventMode = 'static';
      gfx.cursor = 'pointer';
      gfx.hitArea = { contains: (x: number, y: number) => true };

      candyGraphics.set(candy.id, gfx);
      gridContainer.addChild(gfx);
    }
  }
}

export async function animateSwap(r1: number, c1: number, r2: number, c2: number): Promise<void> {
  const { grid } = useGameStore.getState();
  const candy1 = grid[r1][c1];
  const candy2 = grid[r2][c2];
  const gfx1 = candyGraphics.get(candy1.id);
  const gfx2 = candyGraphics.get(candy2.id);

  if (!gfx1 || !gfx2) return;

  const x1 = c1 * CELL_SIZE + CELL_SIZE / 2;
  const y1 = r1 * CELL_SIZE + CELL_SIZE / 2;
  const x2 = c2 * CELL_SIZE + CELL_SIZE / 2;
  const y2 = r2 * CELL_SIZE + CELL_SIZE / 2;

  await Promise.all([
    gsap.to(gfx1, { x: x2 - x1, y: y2 - y1, duration: 0.15, ease: 'power2.out' }),
    gsap.to(gfx2, { x: x1 - x2, y: y1 - y2, duration: 0.15, ease: 'power2.out' }),
  ]);

  gfx1.x = 0;
  gfx1.y = 0;
  gfx2.x = 0;
  gfx2.y = 0;
}

export async function animateShuffle(): Promise<void> {
  const { grid } = useGameStore.getState();

  const allGraphics: { gfx: Graphics; oldX: number; oldY: number }[] = [];
  for (let r = 0; r < GRID_ROWS; r++) {
    for (let c = 0; c < GRID_COLS; c++) {
      const candy = grid[r][c];
      const gfx = candyGraphics.get(candy.id);
      if (gfx) {
        allGraphics.push({ gfx, oldX: gfx.x, oldY: gfx.y });
      }
    }
  }

  const shuffledPositions: { x: number; y: number }[] = allGraphics.map(() => ({
    x: Math.random() * GRID_COLS * CELL_SIZE,
    y: Math.random() * GRID_ROWS * CELL_SIZE,
  }));

  const promises = allGraphics.map(({ gfx }, i) => {
    return gsap.to(gfx, {
      x: shuffledPositions[i].x,
      y: shuffledPositions[i].y,
      duration: 0.4,
      ease: 'power2.inOut',
    });
  });

  await Promise.all(promises);
}
