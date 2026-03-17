export type CalculatorType =
  | 'polygon_area'
  | 'studs'
  | 'stairs'
  | 'rafter'
  | 'roof_pitch'
  | 'roof_area'
  | 'hip_ridge'
  | 'blocking'
  | 'rake_wall';

export interface PolygonShape {
  id: string;
  name: string;
  sides: number;
  inputs: string[];
}

export interface StudSpacingResult {
  studCount: number;
  bays: number;
  firstBay: number;
  typicalBay: number;
  lastBay: number;
  totalLumberLF: number;
  allBayGaps: number[];
  centerToCenterSpacings: number[];
}

export interface StairResult {
  riserCount: number;
  riserHeight: number;
  totalRun: number;
  stringerLength: number;
  angle: number;
  codeCompliant: boolean;
  codeIssues: string[];
}

export interface RafterResult {
  unitLength: number;
  rafterLength: number;
  plumbCutAngle: number;
  seatCutAngle: number;
  overhangLength: number;
}

export interface RoofPitchResult {
  rise: number;
  run: number;
  angle: number;
  pitchRatio: string;
  multiplier: number;
}

export interface RoofAreaResult {
  footprint: number;
  totalArea: number;
  sheetCount: number;
  sheetsWithWaste: number;
}

export interface HipRidgeResult {
  ridgeLength: number;
  hipRafterLength: number;
  hipUnitLength: number;
}

export interface BlockingResult {
  studCount: number;
  blockingRows: number;
  blockingPieces: number;
  topPlateLF: number;
  bottomPlateLF: number;
  totalLumberLF: number;
}

export interface RakeWallResult {
  studHeights: number[];
  studCount: number;
  tallestStud: number;
  shortestStud: number;
}
