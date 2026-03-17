// All measurements in mm

export interface StairInput {
  totalRise: number;    // mm — floor to floor height
  treadDepth: number;  // mm — horizontal run of each tread
  headroom: number;    // mm — clearance above stairs
}

export interface StairResult {
  riserCount: number;
  riserHeight: number;   // mm
  totalRun: number;      // mm
  stringerLength: number; // mm
  angle: number;          // degrees
  codeCompliant: boolean;
  codeIssues: string[];
}

// IRC code limits (in mm)
const MIN_RISER_MM = 4 * 25.4;       // 101.6mm  (4")
const MAX_RISER_MM = 7.75 * 25.4;    // 196.85mm (7¾")
const MIN_TREAD_MM = 10 * 25.4;      // 254mm    (10")
const MIN_HEADROOM_MM = 80 * 25.4;   // 2032mm   (6'8")

export function calculateStairs(input: StairInput): StairResult {
  const { totalRise, treadDepth, headroom } = input;

  if (totalRise <= 0 || treadDepth <= 0) {
    return {
      riserCount: 0, riserHeight: 0, totalRun: 0,
      stringerLength: 0, angle: 0, codeCompliant: false,
      codeIssues: ['Invalid input'],
    };
  }

  // Number of risers = ceil(totalRise / maxRiserHeight)
  // Optimal: target 7" (177.8mm) riser
  const targetRiser = 177.8;
  let riserCount = Math.round(totalRise / targetRiser);
  if (riserCount < 1) riserCount = 1;

  const riserHeight = totalRise / riserCount;
  const totalRun = (riserCount - 1) * treadDepth;  // one less tread than risers
  const stringerLength = Math.sqrt(totalRun * totalRun + totalRise * totalRise);
  const angle = Math.atan2(totalRise, totalRun) * (180 / Math.PI);

  const codeIssues: string[] = [];
  if (riserHeight < MIN_RISER_MM)
    codeIssues.push(`Riser ${(riserHeight / 25.4).toFixed(2)}" is below 4" minimum`);
  if (riserHeight > MAX_RISER_MM)
    codeIssues.push(`Riser ${(riserHeight / 25.4).toFixed(2)}" exceeds 7¾" maximum`);
  if (treadDepth < MIN_TREAD_MM)
    codeIssues.push(`Tread ${(treadDepth / 25.4).toFixed(2)}" is below 10" minimum`);
  if (headroom > 0 && headroom < MIN_HEADROOM_MM)
    codeIssues.push(`Headroom ${(headroom / 25.4 / 12).toFixed(2)}' is below 6'8" minimum`);

  return {
    riserCount,
    riserHeight,
    totalRun,
    stringerLength,
    angle,
    codeCompliant: codeIssues.length === 0,
    codeIssues,
  };
}
