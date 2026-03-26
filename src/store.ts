import { create } from 'zustand';

export const GRID_COLS = 8;
export const GRID_ROWS = 8;
export const CANDY_TYPES = 5;
export const CANDY_COLORS = [0xff6b6b, 0x4ecdc4, 0xffe66d, 0x95e1d3, 0xf38181];

export interface Candy {
  id: number;
  type: number;
  row: number;
  col: number;
  isMatching: boolean;
}

interface GameState {
  grid: Candy[][];
  selectedCandy: { row: number; col: number } | null;
  isShuffling: boolean;
  shuffleCount: number;
  isDeadLock: boolean;

  initGrid: () => void;
  selectCandy: (row: number, col: number) => void;
  swapCandies: (r1: number, c1: number, r2: number, c2: number) => Promise<boolean>;
  findMatches: () => boolean;
  removeMatches: () => void;
  dropCandies: () => void;
  fillGrid: () => void;
  shuffle: () => Promise<boolean>;
  checkDeadLock: () => boolean;
  hasValidMoves: () => boolean;
}

let candyIdCounter = 0;

function createCandy(type: number, row: number, col: number): Candy {
  return { id: candyIdCounter++, type, row, col, isMatching: false };
}

function createInitialGrid(): Candy[][] {
  const grid: Candy[][] = [];
  for (let r = 0; r < GRID_ROWS; r++) {
    grid[r] = [];
    for (let c = 0; c < GRID_COLS; c++) {
      let type: number;
      do {
        type = Math.floor(Math.random() * CANDY_TYPES);
      } while (
        (c >= 2 && grid[r][c - 1].type === type && grid[r][c - 2].type === type) ||
        (r >= 2 && grid[r - 1][c].type === type && grid[r - 2][c].type === type)
      );
      grid[r][c] = createCandy(type, r, c);
    }
  }
  return grid;
}

function cloneGrid(grid: Candy[][]): Candy[][] {
  return grid.map(row => row.map(c => ({ ...c })));
}

export const useGameStore = create<GameState>((set, get) => ({
  grid: [],
  selectedCandy: null,
  isShuffling: false,
  shuffleCount: 0,
  isDeadLock: false,

  initGrid: () => {
    candyIdCounter = 0;
    const grid = createInitialGrid();
    set({ grid, selectedCandy: null, shuffleCount: 0, isDeadLock: false });
  },

  selectCandy: (row: number, col: number) => {
    const { selectedCandy, grid } = get();
    if (selectedCandy === null) {
      set({ selectedCandy: { row, col } });
    } else {
      const dr = Math.abs(selectedCandy.row - row);
      const dc = Math.abs(selectedCandy.col - col);
      if ((dr === 1 && dc === 0) || (dr === 0 && dc === 1)) {
        get().swapCandies(selectedCandy.row, selectedCandy.col, row, col);
      }
      set({ selectedCandy: null });
    }
  },

  swapCandies: async (r1: number, c1: number, r2: number, c2: number): Promise<boolean> => {
    const { grid, findMatches, removeMatches, dropCandies, fillGrid, shuffle } = get();
    const newGrid = cloneGrid(grid);
    const temp = newGrid[r1][c1];
    newGrid[r1][c1] = newGrid[r2][c2];
    newGrid[r2][c2] = temp;
    newGrid[r1][c1].row = r1;
    newGrid[r1][c1].col = c1;
    newGrid[r2][c2].row = r2;
    newGrid[r2][c2].col = c2;
    set({ grid: newGrid });

    await new Promise(resolve => setTimeout(resolve, 200));

    if (!findMatches()) {
      const revertGrid = cloneGrid(newGrid);
      const temp2 = revertGrid[r1][c1];
      revertGrid[r1][c1] = revertGrid[r2][c2];
      revertGrid[r2][c2] = temp2;
      revertGrid[r1][c1].row = r1;
      revertGrid[r1][c1].col = c1;
      revertGrid[r2][c2].row = r2;
      revertGrid[r2][c2].col = c2;
      set({ grid: revertGrid });
      return false;
    }

    removeMatches();
    dropCandies();
    fillGrid();

    await new Promise(resolve => setTimeout(resolve, 400));

    if (get().checkDeadLock()) {
      console.log('检测到死局，开始重排...');
      await shuffle();
    }

    return true;
  },

  findMatches: (): boolean => {
    const { grid } = get();
    const newGrid = cloneGrid(grid);
    let hasMatch = false;

    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS - 2; c++) {
        if (newGrid[r][c].type === newGrid[r][c + 1].type &&
            newGrid[r][c].type === newGrid[r][c + 2].type) {
          newGrid[r][c].isMatching = true;
          newGrid[r][c + 1].isMatching = true;
          newGrid[r][c + 2].isMatching = true;
          hasMatch = true;
        }
      }
    }

    for (let r = 0; r < GRID_ROWS - 2; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        if (newGrid[r][c].type === newGrid[r + 1][c].type &&
            newGrid[r][c].type === newGrid[r + 2][c].type) {
          newGrid[r][c].isMatching = true;
          newGrid[r + 1][c].isMatching = true;
          newGrid[r + 2][c].isMatching = true;
          hasMatch = true;
        }
      }
    }

    set({ grid: newGrid });
    return hasMatch;
  },

  removeMatches: () => {
    const { grid } = get();
    const newGrid = cloneGrid(grid);
    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        if (newGrid[r][c].isMatching) {
          newGrid[r][c].type = -1;
          newGrid[r][c].isMatching = false;
        }
      }
    }
    set({ grid: newGrid });
  },

  dropCandies: () => {
    const { grid } = get();
    const newGrid = cloneGrid(grid);
    for (let c = 0; c < GRID_COLS; c++) {
      let writeRow = GRID_ROWS - 1;
      for (let r = GRID_ROWS - 1; r >= 0; r--) {
        if (newGrid[r][c].type !== -1) {
          newGrid[writeRow][c] = { ...newGrid[r][c], row: writeRow };
          writeRow--;
        }
      }
      for (let r = writeRow; r >= 0; r--) {
        newGrid[r][c] = createCandy(-1, r, c);
      }
    }
    set({ grid: newGrid });
  },

  fillGrid: () => {
    const { grid } = get();
    const newGrid = cloneGrid(grid);
    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        if (newGrid[r][c].type === -1) {
          let type: number;
          do {
            type = Math.floor(Math.random() * CANDY_TYPES);
          } while (
            (c >= 2 && newGrid[r][c - 1].type === type && newGrid[r][c - 2].type === type) ||
            (r >= 2 && newGrid[r - 1][c].type === type && newGrid[r - 2][c].type === type)
          );
          newGrid[r][c] = createCandy(type, r, c);
        }
      }
    }
    set({ grid: newGrid });
  },

  shuffle: async (): Promise<boolean> => {
    const { grid, shuffleCount, initGrid } = get();
    set({ isShuffling: true });

    await new Promise(resolve => setTimeout(resolve, 500));

    if (shuffleCount > 10) {
      console.log('重排次数过多，重新开始');
      initGrid();
      set({ isShuffling: false, shuffleCount: 0 });
      return true;
    }

    let newGrid: Candy[][];
    let attempts = 0;
    const maxAttempts = 100;

    do {
      newGrid = cloneGrid(grid);
      for (let r = 0; r < GRID_ROWS; r++) {
        for (let c = 0; c < GRID_COLS; c++) {
          const r2 = Math.floor(Math.random() * GRID_ROWS);
          const c2 = Math.floor(Math.random() * GRID_COLS);
          const temp = newGrid[r][c];
          newGrid[r][c] = newGrid[r2][c2];
          newGrid[r][c].row = r;
          newGrid[r][c].col = c;
          newGrid[r2][c2] = temp;
          newGrid[r2][c2].row = r2;
          newGrid[r2][c2].col = c2;
        }
      }
      attempts++;
    } while (!get().hasValidMoves() && attempts < maxAttempts);

    if (attempts >= maxAttempts) {
      console.log('无法找到有效移动，重建网格');
      initGrid();
      set({ isShuffling: false, shuffleCount: 0, isDeadLock: false });
      return true;
    }

    set({ grid: newGrid, shuffleCount: shuffleCount + 1, isShuffling: false });

    await new Promise(resolve => setTimeout(resolve, 300));

    if (!get().hasValidMoves()) {
      console.log('重排后仍然死局，继续重排...');
      return get().shuffle();
    }

    console.log(`重排完成，重排次数: ${shuffleCount + 1}`);
    set({ isDeadLock: false });
    return true;
  },

  checkDeadLock: (): boolean => {
    const isDead = !get().hasValidMoves();
    set({ isDeadLock: isDead });
    return isDead;
  },

  hasValidMoves: (): boolean => {
    const { grid } = get();
    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        if (c < GRID_COLS - 1) {
          const newGrid = cloneGrid(grid);
          const temp = newGrid[r][c];
          newGrid[r][c] = newGrid[r][c + 1];
          newGrid[r][c].row = r;
          newGrid[r][c].col = c;
          newGrid[r][c + 1] = temp;
          newGrid[r][c + 1].row = r;
          newGrid[r][c + 1].col = c + 1;

          if (hasMatchAt(newGrid, r, c) || hasMatchAt(newGrid, r, c + 1)) {
            return true;
          }
        }

        if (r < GRID_ROWS - 1) {
          const newGrid = cloneGrid(grid);
          const temp = newGrid[r][c];
          newGrid[r][c] = newGrid[r + 1][c];
          newGrid[r][c].row = r;
          newGrid[r][c].col = c;
          newGrid[r + 1][c] = temp;
          newGrid[r + 1][c].row = r + 1;
          newGrid[r + 1][c].col = c;

          if (hasMatchAt(newGrid, r, c) || hasMatchAt(newGrid, r + 1, c)) {
            return true;
          }
        }
      }
    }
    return false;
  },
}));

function hasMatchAt(grid: Candy[][], row: number, col: number): boolean {
  const type = grid[row][col].type;
  if (type === -1) return false;

  let countH = 1;
  for (let c = col - 1; c >= 0 && grid[row][c].type === type; c--) countH++;
  for (let c = col + 1; c < GRID_COLS && grid[row][c].type === type; c++) countH++;
  if (countH >= 3) return true;

  let countV = 1;
  for (let r = row - 1; r >= 0 && grid[r][col].type === type; r--) countV++;
  for (let r = row + 1; r < GRID_ROWS && grid[r][col].type === type; r++) countV++;
  if (countV >= 3) return true;

  return false;
}
