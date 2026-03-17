import { create } from 'zustand';
import type { Point } from '../lib/calculators/polygon';

interface CanvasState {
  vertices: Point[];
  isClosed: boolean;
  scale: number;          // px per mm
  gridSize: number;       // snap grid in px

  addVertex: (p: Point) => void;
  updateVertex: (index: number, p: Point) => void;
  closeShape: () => void;
  reset: () => void;
  setScale: (scale: number) => void;
  setGridSize: (size: number) => void;
}

export const useCanvasStore = create<CanvasState>((set) => ({
  vertices: [],
  isClosed: false,
  scale: 1,
  gridSize: 20,

  addVertex: (p) =>
    set((s) => ({ vertices: [...s.vertices, p] })),

  updateVertex: (index, p) =>
    set((s) => {
      const updated = [...s.vertices];
      updated[index] = p;
      return { vertices: updated };
    }),

  closeShape: () => set({ isClosed: true }),

  reset: () => set({ vertices: [], isClosed: false }),

  setScale: (scale) => set({ scale }),
  setGridSize: (gridSize) => set({ gridSize }),
}));
