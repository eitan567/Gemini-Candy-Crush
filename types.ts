export enum CandyType {
  Red = 0,
  Green = 1,
  Blue = 2,
  Yellow = 3,
  Purple = 4,
  Orange = 5,
  Empty = -1, // Used for holes in the grid (AI generated patterns)
}

export interface LevelConfig {
  layout: number[][]; // 8x8 grid of CandyTypes
  targetScore: number;
  moves: number;
  description?: string;
}

export interface GameState {
  score: number;
  movesLeft: number;
  levelTarget: number;
  gameOver: boolean;
  victory: boolean;
}