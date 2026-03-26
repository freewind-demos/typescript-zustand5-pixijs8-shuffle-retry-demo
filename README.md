# 糖果消消乐 - 重排死局处理

## 简介

这是一个糖果消消乐游戏 Demo，演示如何使用 Zustand 5 管理游戏状态，Pixi.js 8 进行渲染，GSAP 3 做动画。核心功能是处理"重排仍死局"的场景：当下一次重排后仍然没有有效匹配时，继续重排直到找到有效布局。

## 快速开始

### 环境要求

- Node.js 18+
- npm

### 运行

```bash
npm install
npm run dev
```

然后在浏览器中打开 http://localhost:5173

### 操作

点击两个相邻的糖果进行交换，尝试产生 3 个或以上相同颜色的连线来消除。

## 概念讲解

### 第一部分：Zustand 5 状态管理

Zustand 是一个轻量级的状态管理库，版本 5 带来了更好的 TypeScript 支持。

```typescript
import { create } from 'zustand';

interface GameState {
  grid: Candy[][];
  selectedCandy: { row: number; col: number } | null;
  isShuffling: boolean;
  shuffleCount: number;
  isDeadLock: boolean;

  initGrid: () => void;
  selectCandy: (row: number, col: number) => void;
  shuffle: () => Promise<boolean>;
  checkDeadLock: () => boolean;
  hasValidMoves: () => boolean;
}

export const useGameStore = create<GameState>((set, get) => ({
  // 状态初始值
  grid: [],
  selectedCandy: null,
  isShuffling: false,
  shuffleCount: 0,
  isDeadLock: false,

  // 实现各个方法...
}));
```

在组件中使用：

```typescript
const { grid, selectCandy } = useGameStore();
```

### 第二部分：Pixi.js 8 渲染

Pixi.js 是一个高性能的 2D 渲染引擎，版本 8 使用了新的 API 设计。

```typescript
import { Application, Graphics } from 'pixi.js';

const app = new Application();
await app.init({
  width: 600,
  height: 600,
  backgroundColor: 0x1a1a2e,
});

document.querySelector<HTMLDivElement>('#app')!.appendChild(app.canvas);

// 创建糖果图形
const candy = new Graphics();
candy.circle(30, 30, 24);
candy.fill(0xff6b6b);
app.stage.addChild(candy);
```

### 第三部分：GSAP 3 动画

GSAP (GreenSock Animation Platform) 是一个强大的动画库。

```typescript
import gsap from 'gsap';

// 平移动画
await gsap.to(sprite, {
  x: 100,
  y: 100,
  duration: 0.3,
  ease: 'power2.out',
});

// 并行动画
await Promise.all([
  gsap.to(obj1, { x: 50, duration: 0.2 }),
  gsap.to(obj2, { y: 100, duration: 0.2 }),
]);
```

### 第四部分：死局检测逻辑

核心算法：检查所有可能的交换是否产生匹配。

```typescript
hasValidMoves(): boolean {
  for (let r = 0; r < GRID_ROWS; r++) {
    for (let c = 0; c < GRID_COLS; c++) {
      // 检查向右交换
      if (c < GRID_COLS - 1) {
        const wouldMatch = this.checkSwapMatch(r, c, r, c + 1);
        if (wouldMatch) return true;
      }
      // 检查向下交换
      if (r < GRID_ROWS - 1) {
        const wouldMatch = this.checkSwapMatch(r, c, r + 1, c);
        if (wouldMatch) return true;
      }
    }
  }
  return false;
}
```

### 第五部分：重排仍死局的递归处理

当重排后发现仍然没有有效匹配时，递归继续重排。

```typescript
shuffle(): boolean {
  // 执行重排逻辑...

  set({ grid: newGrid, shuffleCount: shuffleCount + 1 });

  // 重排后检查是否还有有效移动
  if (!this.hasValidMoves()) {
    console.log('重排后仍然死局，继续重排...');
    return this.shuffle(); // 递归重排
  }

  return true;
}
```

## 完整示例

完整代码结构：

```
src/
├── main.ts      # 入口文件
├── store.ts     # Zustand 状态管理（游戏逻辑）
├── renderer.ts # Pixi.js 渲染逻辑
└── style.css   # 样式
```

核心流程：

1. 用户点击糖果 -> selectCandy 记录选中状态
2. 点击相邻糖果 -> swapCandies 交换并检查匹配
3. 有匹配 -> removeMatches 消除 -> dropCandies 下落 -> fillGrid 填充
4. 所有操作后检查死局 -> checkDeadLock
5. 如果死局 -> shuffle 重排
6. 重排后仍死局 -> 递归调用 shuffle 继续重排

## 完整讲解

这个 Demo 演示了糖果消消乐游戏中一个重要场景：重排仍死局处理。

### 什么是死局？

死局指的是棋盘上没有任何有效移动可以产生匹配的情况。也就是说，无论你怎么交换相邻糖果，都无法形成 3 个或以上相同颜色连线。

### 死局检测

游戏通过 `hasValidMoves()` 方法检测死局。对于棋盘上的每个糖果，尝试与相邻糖果交换，然后检查交换后是否产生匹配。如果有任何交换能产生匹配，就不是死局。

### 重排仍死局的处理

这是 Demo 的核心验证点。当检测到死局后，会进行重排（随机打乱糖果位置）。但重排后可能仍然是死局，此时需要继续重排。

处理逻辑在 `shuffle()` 方法中：

1. 执行重排
2. 检查重排后是否有有效移动
3. 如果没有，递归调用 `shuffle()` 继续重排
4. 设置最大重排次数（这里是 10 次）防止无限循环
5. 超过最大次数后，重新创建整个棋盘

### 状态管理

使用 Zustand 5 管理游戏状态：
- `grid`: 8x8 的糖果网格
- `selectedCandy`: 当前选中的糖果
- `isShuffling`: 是否正在重排
- `shuffleCount`: 重排次数计数器
- `isDeadLock`: 是否处于死局状态

### 渲染与动画

使用 Pixi.js 8 渲染糖果，GSAP 3 处理交换动画。这种分离设计使得渲染逻辑和游戏逻辑可以独立开发和测试。

## 注意事项

- 糖果颜色只有 5 种，网格是 8x8
- 重排最多 10 次，超过后重建棋盘
- 初始生成棋盘时会避免产生匹配
