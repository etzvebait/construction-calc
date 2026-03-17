// All measurements in mm

export interface RakeWallInput {
  startHeight: number;   // mm — height of shortest stud
  pitchRise: number;     // rise per 12" run (e.g. 6 for 6:12)
  studCount: number;
  ocSpacing: number;     // mm — OC spacing between studs
  studThickness: number; // mm
}

export interface RakeWallResult {
  studHeights: number[];   // mm, one per stud
  tallestStud: number;     // mm
  shortestStud: number;    // mm
  totalLumberLF: number;   // mm
}

export function calculateRakeWall(input: RakeWallInput): RakeWallResult {
  const { startHeight, pitchRise, studCount, ocSpacing, studThickness } = input;

  if (studCount <= 0 || ocSpacing <= 0) {
    return { studHeights: [], tallestStud: 0, shortestStud: 0, totalLumberLF: 0 };
  }

  // Rise per mm of run: (pitchRise inches) per (12 * 25.4 mm)
  const risePerMm = pitchRise / (12 * 25.4);

  const studHeights: number[] = [];
  for (let i = 0; i < studCount; i++) {
    const horizontalDistance = i * ocSpacing;
    const height = startHeight + horizontalDistance * risePerMm;
    studHeights.push(height);
  }

  const tallestStud = studHeights[studHeights.length - 1] ?? 0;
  const shortestStud = studHeights[0] ?? 0;
  const totalLumberLF = studHeights.reduce((sum, h) => sum + h, 0);

  return { studHeights, tallestStud, shortestStud, totalLumberLF };
}
